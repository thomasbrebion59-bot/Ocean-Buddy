'use strict';
// « Mes décisions » et « Mes signalements » : modèle pur (suivi-model.js), d'après server/ob-api/RETOURS-CONTRAT.md § 12,
// et le motif « Contenu illégal » du modèle des apports (apports-model.js). Les textes ci-dessous n'existent que dans ce test.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const S=require('../suivi-model.js');
const A=require('../apports-model.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const code=f=>read(f).replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');

const M1='m_'+'0123456789abcdef',M2='m_'+'fedcba9876543210',S1='s_'+'0123456789abcdef01234567';
const EXPOSE={version:1,decision:{code:'refus',cible:'apport',texte:'Ton apport à la fiche n’est pas publié.',portee:'Seul ce texte est concerné ; ton compte ne change pas.'},
  faits:'Thomas a relu ce contenu et l’a jugé contraire à la règle citée ci-dessous.',automatisation:{code:'aucune',texte:'Aucun outil automatique n’a pris ni préparé cette décision : Thomas l’a prise lui-même.'},
  regle:{code:'danger',motif:'danger',source:'regles',texte:'Ce qui est interdit : les conseils dangereux.',lien:'https://oceanbuddy.app/community-rules.html#interdit'},
  recours:{texte:'Tu peux contester…',contact:'oceanbuddy.contact@gmail.com',delaiMois:6,juge:true,lien:'https://oceanbuddy.app/community-rules.html#recours'}};
const DEC={id:M1,cible:{type:'apport',id:'c_0123456789abcdef',spot:'hossegor'},decision:'refus',motif:'danger',automatique:'aucune',expose:EXPOSE,creeLe:'2026-12-14T09:12:33.000Z',lu:false};

test('lire GET /decisions : champ par champ, jamais une liste vide inventée, lien de règle gardé sur le site',()=>{
  for(const d of [null,{},{decisions:'x'},[],'{"decisions":[]}'])assert.deepEqual(S.lireDecisions(d),{ok:false});
  const l=S.lireDecisions({decisions:[DEC,{...DEC},{...DEC,id:'m_x'},{...DEC,id:M2,lu:true,decision:'inconnue',cible:{type:'??',spot:'../x'},
    expose:{...EXPOSE,regle:{...EXPOSE.regle,lien:'https://evil.example/#interdit'}}}],nonLues:1});
  assert.equal(l.ok,true);assert.equal(l.nonLues,1);
  assert.deepEqual(l.decisions.map(x=>x.id),[M1,M2],'doublon et identifiant invalide écartés');
  assert.deepEqual([l.decisions[0].type,l.decisions[0].spot,l.decisions[0].decision,l.decisions[0].jour,l.decisions[0].lu],['apport','hossegor','refus','2026-12-14',false]);
  assert.deepEqual([l.decisions[1].type,l.decisions[1].spot,l.decisions[1].decision,l.decisions[1].expose.ancre],[null,null,null,null]);
  assert.equal(l.decisions[0].expose.ancre,'interdit');
  /* nonLues absent : compté dans la liste, jamais inventé. */
  assert.equal(S.lireDecisions({decisions:[DEC]}).nonLues,1);
  assert.equal(S.nonLues({decisions:[],nonLues:250}),99);assert.equal(S.nonLues(null),0);assert.equal(S.nonLues({decisions:[],nonLues:-1}),0);
});

test('marquer comme lues : les seules décisions non lues affichées, par paquets de 50 au plus',()=>{
  const ids=Array.from({length:120},(_,i)=>'m_'+String(i).padStart(16,'0'));
  const l=S.lireDecisions({decisions:ids.map((id,i)=>({...DEC,id,lu:i%2===0})),nonLues:60});
  const c=S.corpsLues(l);
  assert.deepEqual(c.map(x=>x.ids.length),[50,10]);
  assert.ok(c.flatMap(x=>x.ids).every(id=>Number(id.slice(2))%2===1));
  assert.deepEqual(S.corpsLues({ok:false}),[]);assert.deepEqual(S.corpsLues(S.lireDecisions({decisions:[{...DEC,lu:true}]})),[]);
});

test('vue « Mes décisions » : les éléments de l’exposé, la date, le motif, la référence ; contester une seule fois, par la voie du contrat',()=>{
  const l=S.lireDecisions({decisions:[DEC],nonLues:1});
  const v=S.vueDecisions(l,{nomSpot:id=>id==='hossegor'?'Hossegor':'',jour:x=>x});
  assert.equal(v.etat,'plein');assert.equal(v.items.length,1);
  const x=v.items[0];
  assert.deepEqual([x.chip.code,x.chip.libelle,x.nouveau,x.date],['refus','Refusé','Nouveau','Le 2026-12-14']);
  assert.equal(x.contenu,'Contenu visé : Ton ajout à une fiche · Hossegor');
  assert.equal(x.texte,EXPOSE.decision.texte);assert.equal(x.portee,EXPOSE.decision.portee);
  assert.equal(x.faits.texte,EXPOSE.faits);
  assert.deepEqual([x.regle.texte,x.regle.motif,x.regle.lien.href],[EXPOSE.regle.texte,'Motif : Conseil dangereux','community-rules.html#interdit']);
  assert.equal(x.qui.texte,EXPOSE.automatisation.texte,'ce que dit le serveur');
  assert.equal(x.reference,'Référence : '+M1);
  assert.match(v.contester.texte,/dans les 6 mois : écris à oceanbuddy\.contact@gmail\.com/);
  assert.match(v.contester.texte,/saisir le juge/);
  assert.equal(v.contester.mailto,'mailto:oceanbuddy.contact@gmail.com?subject='+encodeURIComponent('Contester une décision'));
  /* Une autre adresse envoyée par le serveur n'est jamais reprise. */
  const autre=S.vueDecisions(S.lireDecisions({decisions:[{...DEC,expose:{...EXPOSE,recours:{...EXPOSE.recours,contact:'pirate@example.com'}}}]}));
  assert.ok(!JSON.stringify(autre).includes('pirate@example.com'));
  /* Sans exposé lisible : le code suffit à dire quoi et qui ; jamais de champ vide affiché comme un fait. */
  const nu=S.vueDecisions(S.lireDecisions({decisions:[{...DEC,expose:null,automatique:'decision',decision:'mise_en_retrait',motif:'signalements'}]})).items[0];
  assert.deepEqual([nu.chip.libelle,nu.texte,nu.faits,nu.regle.motif],['Mis en retrait',null,null,'Motif : Plusieurs signalements']);
  assert.match(nu.qui.texte,/règle automatique/);
  assert.equal(S.vueDecisions({ok:true,decisions:[]}).etat,'vide');
  assert.equal(S.vueDecisions({ok:false}).etat,'erreur');
});

test('vue « Mes signalements » : reçu, en cours, retiré, maintenu, plus en ligne ; l’exposé quand il existe',()=>{
  const base={id:S1,cible:{type:'apport',id:'c_0123456789abcdef'},motif:'illegal',recuLe:'2026-12-10T08:00:00.000Z',etat:'en_examen',
    texte:'Nous avons bien reçu ton signalement de ce contenu (apport à une fiche).',decision:null,decideLe:null,expose:null};
  const ex={...EXPOSE,decision:{code:'retire',cible:'apport',texte:'Thomas a examiné ton signalement : le contenu signalé n’est plus visible.',portee:'La décision porte seulement sur ce contenu.'}};
  const l=S.lireSignalements({signalements:[base,{...base,id:'s_'+'1'.repeat(24),decision:'retire',etat:'decide',decideLe:'2026-12-12T08:00:00.000Z',expose:ex},
    {...base,id:'s_'+'2'.repeat(24),decision:'maintenu',expose:{...ex,regle:{texte:'Comment on modère.'}}},{...base,id:'s_'+'3'.repeat(24),decision:'contenu_retire'},{...base,id:'pas-un-id'}]});
  assert.equal(l.signalements.length,4);
  const v=S.vueSignalements(l,{jour:x=>x});
  assert.deepEqual(v.items.map(x=>x.chip.libelle),['Reçu, en cours d’examen','Contenu retiré','Contenu maintenu','Plus en ligne']);
  assert.deepEqual([v.items[0].contenu,v.items[0].motif,v.items[0].recu,v.items[0].texte],['Un ajout à une fiche','Contenu illégal','Reçu le 2026-12-10',base.texte]);
  assert.deepEqual([v.items[1].texte,v.items[1].decide,v.items[1].regle.texte],[ex.decision.texte,'Décidé le 2026-12-12',EXPOSE.regle.texte]);
  assert.equal(v.items[2].regle,null,'la règle n’est citée que pour un contenu retiré');
  assert.match(v.sansCompte,/sans compte/);
  assert.equal(S.vueSignalements(S.lireSignalements({signalements:[]})).etat,'vide');
  assert.deepEqual(S.lireSignalements({signalements:'x'}),{ok:false});
});

test('lignes de « Parle-nous » : pastille seulement s’il y a des décisions non lues',()=>{
  assert.deepEqual(S.lignes(0).decisions,{titre:'Mes décisions',aide:'Ce que l’équipe a décidé sur tes ajouts, et pourquoi.',pastille:null});
  assert.deepEqual(S.lignes(1).decisions,{titre:'Mes décisions',aide:'1 nouvelle décision',pastille:'1'});
  assert.equal(S.lignes(3).decisions.aide,'3 nouvelles décisions');
  assert.equal(S.lignes(120).decisions.pastille,'99');
  assert.equal(S.lignes(-2).decisions.pastille,null);
  assert.equal(S.lignes(0).section,'Tes contributions');
});

test('signaler « Contenu illégal » (apports-model.js) : explication de 10 à 1 000 caractères et bonne foi, avant l’envoi',()=>{
  const ID='c_'+'0123456789abcdef';
  assert.ok(A.MOTIFS.includes('illegal'));
  assert.equal(A.libelle('signal.illegal'),'Contenu illégal');
  assert.deepEqual(A.corpsSignalement(ID,'illegal','',{explication:'court',bonneFoi:false}),{ok:false,erreur:'illegal',erreurs:{explication:'explication_requise',bonneFoi:'bonne_foi_requise'}});
  assert.deepEqual(A.corpsSignalement(ID,'illegal','',{explication:'x'.repeat(1001),bonneFoi:true}).erreurs,{explication:'explication_trop_longue'});
  assert.deepEqual(A.corpsSignalement(ID,'illegal','',{explication:'é'.repeat(1000),bonneFoi:'oui'}).erreurs,{bonneFoi:'bonne_foi_requise'});
  assert.deepEqual(A.corpsSignalement(ID,'illegal','précision ignorée',{explication:'  Ce texte donne\n un code privé.  ',bonneFoi:true}),
    {ok:true,corps:{apport:ID,motif:'illegal',explication:'Ce texte donne\n un code privé.',bonneFoi:true}});
  /* Un autre motif n'envoie jamais d'explication ni de bonne foi. */
  assert.deepEqual(A.corpsSignalement(ID,'faux','',{explication:'Ce texte est faux.',bonneFoi:true}).corps,{apport:ID,motif:'faux'});
  for(const [c,m] of [['explication_requise','Explique en 10 caractères au moins.'],['explication_trop_longue','1 000 caractères au plus.'],['bonne_foi_requise','Coche cette case pour envoyer.']])
    assert.equal(A.issue(400,{error:c}).message,m);
  assert.match(A.issue(403,{error:'compte_restreint'}).message,/« Mes décisions »/);
  assert.deepEqual(A.lireAccuse({ok:true,accuse:{id:'s_'+'a'.repeat(24),etat:'en_examen'}}),{id:'s_'+'a'.repeat(24),etat:'en_examen'});
  for(const d of [{ok:true},{ok:true,accuse:{id:'x',etat:'en_examen'}},null])assert.equal(A.lireAccuse(d),null);
});

test('modèle pur : ni DOM, ni réseau, ni stockage, ni mot « IA », une seule adresse e-mail (celle du contrat)',()=>{
  const js=code('suivi-model.js');
  for(const mot of ['document','window.','fetch(','localStorage','sessionStorage','XMLHttpRequest'])assert.ok(!js.includes(mot),mot);
  assert.ok(!/\bIA\b|intelligence artificielle/.test(read('suivi-model.js')));
  assert.deepEqual([...new Set(read('suivi-model.js').match(/[\w.+-]+@[\w-]+\.[\w.]+/g))],['oceanbuddy.contact@gmail.com']);
  /* Même voie de recours que le serveur (src/motifs.js). */
  const srv=read('server/ob-api/src/motifs.js');
  assert.ok(srv.includes(`export const CONTACT = "${S.CONTACT}";`)&&srv.includes(`export const RECOURS_MOIS = ${S.RECOURS_MOIS};`));
  /* Les codes du contrat. */
  for(const d of S.DECISIONS)assert.ok(read('server/ob-api/RETOURS-CONTRAT.md').includes(d),d);
});
