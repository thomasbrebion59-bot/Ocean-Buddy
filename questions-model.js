/* Ocean Buddy : « Questions à ceux qui y étaient », modèle PUR (aucun accès au DOM ni au réseau).
   Contrat du serveur : server/ob-api/TRIBU-CONTRAT.md, partie A (routes /api/v1/questions…). Socle : community-model.js.
   Conception : Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md, sections 5 et 7.
   Règles tenues ici, vérifiées par tests/questions-model.test.js :
   - FERMÉ par défaut : toute réponse qui ne dit pas exactement ouvert:true donne { ouvert:false } (rien ne s'affiche) ;
     un serveur injoignable (null) aussi. Jamais une liste vide présentée comme réelle ;
   - seul ce que le serveur renvoie s'affiche, champ par champ, après contrôle (aucun exemple, aucun faux membre ici) ;
   - une réponse porte seulement « Y était » : ni date du retour, ni lien vers lui ;
   - réponses classées par « Merci », puis de la plus récente à la plus ancienne ; 20 au plus par question ;
   - une question sans réponse n'affiche jamais « 0 » : l'invitation à demander la remplace. */
(function(root,factory){
  const C=typeof module==='object'&&module.exports?require('./community-model.js'):root.OceanCommunityModel;
  const api=factory(C);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanQuestionsModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(C)=>{
  'use strict';
  const {isObj,entier}=C;
  const QUESTION_MAX=140,REPONSE_MAX=280,TEXTE_MIN=3,REPONSES_MAX=20,PAGE=10,PAGE_MAX=20,PRECISION_MAX=300;
  const ETATS=['attente','visible','masque','refuse'];
  const MOTIFS=['danger','faux','insulte','perso','pub','autre'];
  const SUITE=/^[A-Za-z0-9._:-]{1,100}$/;

  /* ---------- textes (le français est la clé de window.obT) ---------- */
  const L={
    titre:'Questions à ceux qui y étaient',
    yEtait:'Y était',
    membre:'Un membre',
    merci:'Merci',
    close:'Question close',
    poser:'Poser une question',
    repondre:'Répondre',
    videTitre:'Une question sur ce spot ?',
    videTexte:'Ceux qui y sont allés te répondent.',
    sansReponse:'Pas encore de réponse.',
    placeholderQuestion:'Ta question, en une phrase',
    placeholderReponse:'Ce que tu as vu sur place',
    relecture:'Une personne relit chaque texte avant publication.',
    'etat.attente':'En relecture',
    'etat.visible':'Publiée',
    'etat.masque':'Masquée',
    'etat.refuse':'Refusée',
    'motif.delai':'Pas relue à temps. Tu peux la reposer.',
    'motif.refuse':'Refusée à la relecture.',
    'signal.danger':'Conseil dangereux','signal.faux':'Faux ou trompeur','signal.insulte':'Insulte ou harcèlement',
    'signal.perso':'Donnée personnelle','signal.pub':'Pub ou spam','signal.autre':'Autre'
  };
  const MESSAGES={
    pas_de_retour:'Seuls ceux qui y sont allés peuvent répondre. Raconte ta session d’abord.',
    propre_question:'Tu ne peux pas répondre à ta propre question.',
    propre_reponse:'Tu ne peux pas te remercier toi-même.',
    question_ouverte:'Tu as déjà une question ouverte sur ce spot.',
    question_close:'Cette question est close.',
    deja_repondu:'Tu as déjà répondu à cette question.',
    reponses_completes:'Cette question a reçu toutes ses réponses.',
    spot_ferme:'Les questions sont fermées sur ce spot.',
    spot_inconnu:'Ce spot n’est pas dans le catalogue.',
    pseudo_requis:'Pour signer, choisis d’abord un pseudo.',
    introuvable:'Cette question n’est plus disponible.'
  };
  const FERMES=['questions_fermees'],PLEINS=['questions_pleines','reponses_pleines'];

  /* ---------- lecture des réponses du serveur ---------- */
  /* GET /questions/etat : {ouvert, relecture, ageMin, questionMax, reponseMax, reponsesParQuestion}. Les bornes ne
     dépassent jamais celles du contrat ; l'âge ne descend jamais sous 15 ans ; la relecture est supposée active. */
  function lireEtat(d){
    if(!isObj(d)||d.ouvert!==true)return {ouvert:false};
    const borne=(v,max)=>entier(v,1,max)||max;
    return {ouvert:true,relecture:d.relecture!==false,ageMin:Math.max(C.AGE_MIN,entier(d.ageMin,0,99)||0),
      questionMax:borne(d.questionMax,QUESTION_MAX),reponseMax:borne(d.reponseMax,REPONSE_MAX),reponsesParQuestion:borne(d.reponsesParQuestion,REPONSES_MAX)};
  }
  function reponsePublique(r){
    if(!isObj(r)||!C.idValide('a',r.id))return null;
    const texte=C.texteRecu(r.texte,TEXTE_MIN,REPONSE_MAX),auteur=C.auteurPublic(r.auteur),date=C.jourDe(r.date);
    if(!texte||!auteur||!date)return null;
    /* Ne répond que celui qui y était : la marque est rendue telle que le serveur la donne, sans date ni retour. */
    auteur.yEtait=isObj(r.auteur)&&r.auteur.yEtait===true;
    return {id:r.id,texte,auteur,date,mercis:entier(r.mercis)||0,monMerci:r.monMerci===true,mienne:r.mienne===true};
  }
  /* Par « Merci », puis la plus récente d'abord (dates égales : l'ordre reçu). */
  function trierReponses(l){
    return (Array.isArray(l)?l:[]).map((r,i)=>[r,i]).sort((x,y)=>(y[0].mercis-x[0].mercis)||(x[0].date<y[0].date?1:x[0].date>y[0].date?-1:0)||(x[1]-y[1])).map(x=>x[0]);
  }
  function questionPublique(q){
    if(!isObj(q)||!C.idValide('q',q.id))return null;
    const texte=C.texteRecu(q.texte,TEXTE_MIN,QUESTION_MAX),auteur=C.auteurPublic(q.auteur),date=C.jourDe(q.date);
    if(!texte||!auteur||!date)return null;
    const vues=new Set(),reponses=[];
    for(const r of Array.isArray(q.reponses)?q.reponses:[]){const x=reponsePublique(r);if(x&&!vues.has(x.id)){vues.add(x.id);reponses.push(x);}}
    return {id:q.id,texte,auteur,date,close:q.close===true,mienne:q.mienne===true,reponses:trierReponses(reponses).slice(0,REPONSES_MAX)};
  }
  /* GET /questions?spot= : {ouvert:false} si fermé, injoignable ou pour un autre spot. */
  function lireListe(data,spot){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    if(spot!==undefined&&data.spot!==spot)return {ouvert:false};
    if(data.ferme===true)return {ouvert:true,ferme:true,questions:[],suite:null};
    const vues=new Set(),questions=[];
    for(const q of Array.isArray(data.questions)?data.questions:[]){const x=questionPublique(q);if(x&&!vues.has(x.id)){vues.add(x.id);questions.push(x);}}
    return {ouvert:true,ferme:false,questions,suite:typeof data.suite==='string'&&SUITE.test(data.suite)?data.suite:null};
  }
  /* Page suivante : ajoute sans doubler. */
  function ajouterPage(avant,page){
    if(!avant||!avant.ouvert||!page||!page.ouvert)return avant||{ouvert:false};
    const vus=new Set(avant.questions.map(q=>q.id));
    return {...avant,questions:[...avant.questions,...page.questions.filter(q=>!vus.has(q.id))],suite:page.suite};
  }
  /* GET /questions/miennes : les miennes, avec l'état et le motif (DSA, article 17). */
  function lireMiennes(data){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    const motif=m=>typeof m==='string'&&/^[a-z_]{1,40}$/.test(m)?m:null;
    const questions=(Array.isArray(data.questions)?data.questions:[]).filter(q=>isObj(q)&&C.idValide('q',q.id)&&C.spotValide(q.spot)).map(q=>({
      id:q.id,spot:q.spot,texte:C.texteRecu(q.texte,1,QUESTION_MAX)||'',signe:q.signe===true,etat:ETATS.includes(q.etat)?q.etat:'attente',
      motif:motif(q.motif),close:q.close===true,nReponses:entier(q.nReponses,0,REPONSES_MAX)||0,nouvelles:entier(q.nouvelles,0,REPONSES_MAX)||0,creeLe:C.jourDe(q.creeLe)}));
    const reponses=(Array.isArray(data.reponses)?data.reponses:[]).filter(r=>isObj(r)&&C.idValide('a',r.id)&&C.idValide('q',r.question)&&C.spotValide(r.spot)).map(r=>({
      id:r.id,question:r.question,spot:r.spot,texte:C.texteRecu(r.texte,1,REPONSE_MAX)||'',signe:r.signe===true,etat:ETATS.includes(r.etat)?r.etat:'attente',
      motif:motif(r.motif),mercis:entier(r.mercis)||0,creeLe:C.jourDe(r.creeLe)}));
    return {ouvert:true,questions,reponses};
  }
  /* État lisible d'une de mes questions ou réponses : « En relecture », « Publiée », « Masquée », « Refusée » (+ motif). */
  function etatAffiche(x,o){
    const tr=C.traducteur(o),etat=x&&ETATS.includes(x.etat)?x.etat:'attente';
    const detail=etat==='attente'?tr(L.relecture):etat==='refuse'?tr(x.motif==='delai'?L['motif.delai']:L['motif.refuse']):null;
    return {etat,libelle:tr(L['etat.'+etat]),detail};
  }

  /* ---------- corps des envois ---------- */
  /* aPseudo : false si la personne n'a pas de pseudo (signer est alors refusé avant l'envoi). */
  function corpsQuestion({id,spot,texte,signe,aPseudo}={}){
    if(!C.idValide('q',id))return {ok:false,erreur:'champ_invalide'};
    if(!C.spotValide(spot))return {ok:false,erreur:'spot_inconnu'};
    const t=C.verifierTexte(texte,{min:TEXTE_MIN,max:QUESTION_MAX});if(!t.ok)return {ok:false,erreur:'texte_refuse',raison:t.raison};
    if(signe===true&&aPseudo===false)return {ok:false,erreur:'pseudo_requis'};
    return {ok:true,corps:{id,spot,texte:t.texte,signe:signe===true}};
  }
  function corpsReponse({id,question,texte,signe,aPseudo}={}){
    if(!C.idValide('a',id)||!C.idValide('q',question))return {ok:false,erreur:'champ_invalide'};
    const t=C.verifierTexte(texte,{min:TEXTE_MIN,max:REPONSE_MAX});if(!t.ok)return {ok:false,erreur:'texte_refuse',raison:t.raison};
    if(signe===true&&aPseudo===false)return {ok:false,erreur:'pseudo_requis'};
    return {ok:true,corps:{id,question,texte:t.texte,signe:signe===true}};
  }
  const corpsId=(p,id)=>C.idValide(p,id)?{ok:true,corps:{id}}:{ok:false,erreur:'champ_invalide'};
  const corpsClore=id=>corpsId('q',id),corpsRetirer=id=>corpsId('q',id),corpsRetirerReponse=id=>corpsId('a',id);
  function corpsMerci(reponse,merci){return C.idValide('a',reponse)?{ok:true,corps:{reponse,merci:merci===true}}:{ok:false,erreur:'champ_invalide'};}
  function corpsSignalement(cible,motif,precision){
    if(!C.idValide('q',cible)&&!C.idValide('a',cible))return {ok:false,erreur:'champ_invalide'};
    if(!MOTIFS.includes(motif))return {ok:false,erreur:'champ_invalide'};
    const p=C.nettoyer(precision).slice(0,PRECISION_MAX);
    return {ok:true,corps:p?{cible,motif,precision:p}:{cible,motif}};
  }
  /* Réponse de POST /questions et /questions/repondre : {id, etat}. */
  function lireEnvoi(d,prefixe){
    if(!isObj(d)||!C.idValide(prefixe,d.id)||!['attente','visible'].includes(d.etat))return null;
    return {id:d.id,etat:d.etat};
  }
  /* Réponse de POST /questions/merci : {ok, merci, mercis} appliquée à la lecture (copie), réponses reclassées. */
  function appliquerMerci(lect,reponseId,d){
    if(!lect||!lect.ouvert||!Array.isArray(lect.questions)||!isObj(d)||d.ok!==true)return lect;
    const n=entier(d.mercis);if(n===null)return lect;
    const questions=lect.questions.map(q=>q.reponses.some(r=>r.id===reponseId)
      ?{...q,reponses:trierReponses(q.reponses.map(r=>r.id===reponseId?{...r,mercis:n,monMerci:d.merci===true}:r))}:q);
    return {...lect,questions};
  }
  /* Masquer cet auteur : ses questions et ses réponses disparaissent pour la personne qui l'a masqué. */
  function sansMasques(questions,masques){
    return C.sansMasques(questions,masques).map(q=>({...q,reponses:C.sansMasques(q.reponses,masques)}));
  }
  function issue(status,body,o={}){return C.issue(status,body,{...o,messages:MESSAGES,fermes:FERMES,pleins:PLEINS});}

  /* ---------- la section telle qu'elle s'affiche ----------
     etat : « ferme » (rien), « spot_ferme » (une ligne), « vide » (invitation, jamais « 0 »), « plein ». */
  function vue(lect,o={}){
    const tr=C.traducteur(o);
    if(!lect||lect.ouvert!==true)return {etat:'ferme'};
    if(lect.ferme)return {etat:'spot_ferme',message:tr(MESSAGES.spot_ferme)};
    const questions=sansMasques(lect.questions,o.masques).map(q=>({...q,
      auteurNom:q.auteur.pseudo||tr(L.membre),
      reponses:q.reponses.map(r=>({...r,auteurNom:r.auteur.pseudo||tr(L.membre),marque:r.auteur.yEtait?tr(L.yEtait):null})),
      sansReponse:q.reponses.length?null:tr(L.sansReponse),fermee:q.close?tr(L.close):null}));
    if(!questions.length)return {etat:'vide',titre:tr(L.titre),invitation:{titre:tr(L.videTitre),texte:tr(L.videTexte),bouton:tr(L.poser)}};
    return {etat:'plein',titre:tr(L.titre),questions,suite:lect.suite||null,bouton:tr(L.poser)};
  }
  const libelle=(cle,o)=>Object.hasOwn(L,cle)?C.traducteur(o)(L[cle]):cle;
  const textes=()=>[...new Set([...Object.values(L),...Object.values(MESSAGES)])];

  return {QUESTION_MAX,REPONSE_MAX,TEXTE_MIN,REPONSES_MAX,PAGE,PAGE_MAX,ETATS,MOTIFS,MESSAGES,TEXTES:L,
    nouvelId:rb=>C.nouvelId('q',rb),nouvelIdReponse:rb=>C.nouvelId('a',rb),
    lireEtat,lireListe,ajouterPage,lireMiennes,reponsePublique,questionPublique,trierReponses,etatAffiche,
    corpsQuestion,corpsReponse,corpsClore,corpsRetirer,corpsRetirerReponse,corpsMerci,corpsSignalement,lireEnvoi,appliquerMerci,
    sansMasques,issue,vue,libelle,textes};
});
