/* Ocean Buddy : « Mes décisions » et « Mes signalements », modèle PUR (aucun accès au DOM ni au réseau).
   Règlement européen sur les services numériques (DSA) : art. 17 (exposé des motifs de chaque décision qui touche un membre)
   et art. 16 (suite donnée à un signalement fait avec un compte). Contrat : server/ob-api/RETOURS-CONTRAT.md § 12
   (GET /decisions, POST /decisions/lues, GET /signalements). Socle : community-model.js.
   Règles tenues ici, vérifiées par tests/suivi-model.test.js :
   - seul ce que le serveur renvoie s'affiche, champ par champ, après contrôle ; une réponse illisible n'est jamais lue
     comme une liste vide (etat « erreur ») ;
   - les textes du serveur (exposé) restent du texte : longueur bornée, jamais interprétés ; l'écran les échappe ;
   - le lien vers la règle ne sort jamais du site : seule l'ancre de community-rules.html est reprise ;
   - contester : une seule voie, celle du contrat (écrire à oceanbuddy.contact@gmail.com, dans les 6 mois, droit au juge) ;
     une autre adresse envoyée par le serveur est ignorée. */
(function(root,factory){
  const C=typeof module==='object'&&module.exports?require('./community-model.js'):root.OceanCommunityModel;
  const api=factory(C);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanSuiviModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(C)=>{
  'use strict';
  const {isObj,entier}=C;
  const CONTACT='oceanbuddy.contact@gmail.com',RECOURS_MOIS=6,LUES_MAX=50;
  const CIBLES=['apport','retour','conseil','photo','question','reponse','pepite','compte','gardien','tribu'];
  const DECISIONS=['refus','masquage','mise_en_retrait','discret','restriction','perte_gardien','retablissement','levee_restriction','tribu_fermee'];
  const AUTOMATIQUE=['aucune','detection','decision'];
  const ISSUES=['retire','maintenu','contenu_retire'];
  const MOTIFS=['danger','faux','insulte','perso','pub','illegal','autre','hors_sujet','photo_personne','photo_qualite','delai','signalements','local','zone_sensible','restriction'];
  const ID_DECISION=/^m_[a-z0-9]{16,32}$/,ID_SIGNALEMENT=/^s_[0-9a-f]{16,40}$/,ANCRE=/community-rules\.html#([a-z][a-z0-9_-]{0,30})$/;

  /* ---------- textes (le français est la clé de window.obT) ---------- */
  const L={
    /* Parle-nous */
    section:'Tes contributions',
    decisions:'Mes décisions',
    decisionsAide:'Ce que l’équipe a décidé sur tes ajouts, et pourquoi.',
    nonLue:'1 nouvelle décision',
    nonLues:'{0} nouvelles décisions',
    signalements:'Mes signalements',
    signalementsAide:'La suite donnée à ce que tu as signalé.',
    /* Mes décisions */
    decisionsIntro:'Chaque fois que l’équipe refuse, masque ou retire une de tes contributions, tu trouves ici ce qui a été décidé et pourquoi.',
    decisionsVide:'Aucune décision ne te concerne. Tout va bien.',
    nouveau:'Nouveau',
    leJour:'Le {0}',
    contenu:'Contenu visé : {0}',
    faits:'Les faits',
    regle:'La règle en cause',
    motif:'Motif : {0}',
    qui:'Qui a décidé',
    lireRegle:'Lire la règle',
    reference:'Référence : {0}',
    'decision.refus':'Refusé','decision.masquage':'Masqué','decision.mise_en_retrait':'Mis en retrait','decision.discret':'Gardé discret',
    'decision.restriction':'Compte restreint','decision.perte_gardien':'Titre retiré','decision.retablissement':'Rétabli',
    'decision.levee_restriction':'Restriction levée','decision.tribu_fermee':'Tribu fermée','decision.autre':'Décision',
    'cible.apport':'Ton ajout à une fiche','cible.retour':'Ton récit','cible.conseil':'Le conseil de ton récit','cible.photo':'Ta photo',
    'cible.question':'Ta question','cible.reponse':'Ta réponse','cible.pepite':'Ta pépite','cible.compte':'Ton compte',
    'cible.gardien':'Ton titre de gardien','cible.tribu':'Une tribu dont tu étais membre','cible.autre':'Ta contribution',
    'auto.aucune':'Une personne de l’équipe, sans outil automatique.',
    'auto.detection':'Un outil l’a repéré, une personne de l’équipe a décidé.',
    'auto.decision':'Une règle automatique. Tu peux demander qu’une personne la réexamine.',
    /* Mes signalements */
    signalementsIntro:'Les contenus que tu as signalés avec ton compte, et ce que l’équipe a décidé.',
    signalementsVide:'Tu n’as rien signalé avec ton compte pour l’instant.',
    signalementsSansCompte:'Les signalements faits sans compte ne sont pas suivis ici.',
    recuLe:'Reçu le {0}',
    decideLe:'Décidé le {0}',
    'etat.en_examen':'Reçu, en cours d’examen',
    'issue.retire':'Contenu retiré','issue.maintenu':'Contenu maintenu','issue.contenu_retire':'Plus en ligne',
    'signale.apport':'Un ajout à une fiche','signale.retour':'Un récit','signale.question':'Une question','signale.reponse':'Une réponse',
    'signale.pepite':'Une pépite','signale.tribu':'Une tribu','signale.autre':'Un contenu',
    /* Motifs (les mêmes mots que la feuille « Signaler ») */
    'motif.danger':'Conseil dangereux','motif.faux':'Faux ou trompeur','motif.insulte':'Insulte ou harcèlement','motif.perso':'Donnée personnelle',
    'motif.pub':'Pub ou spam','motif.illegal':'Contenu illégal','motif.autre':'Autre','motif.hors_sujet':'Hors sujet',
    'motif.photo_personne':'Personne reconnaissable','motif.photo_qualite':'Photo inutilisable','motif.delai':'Pas relu à temps',
    'motif.signalements':'Plusieurs signalements','motif.local':'Demande d’un membre du coin','motif.zone_sensible':'Lieu protégé ou interdit',
    'motif.restriction':'Manquement aux règles',
    /* Contester : une seule fois, en bas de la feuille */
    contesterTitre:'Tu n’es pas d’accord ?',
    contesterTexte:'Tu peux contester une décision dans les {0} mois : écris à {1} avec le spot concerné, la référence de la décision et tes raisons. Thomas la réexamine lui-même et te répond en expliquant son choix. Tu gardes aussi le droit de saisir le juge.',
    contesterBouton:'Écrire à l’équipe',
    contesterSujet:'Contester une décision',
    fermer:'Fermer',
    connecter:'Connecter mon compte'
  };

  /* ---------- lecture des réponses du serveur ---------- */
  const parmi=(v,l)=>typeof v==='string'&&l.includes(v)?v:null;
  const motifDe=m=>typeof m==='string'&&/^[a-z_]{1,40}$/.test(m)?m:null;
  /* Texte du serveur : texte brut, espaces serrés, borné (jamais de HTML interprété : l'écran l'échappe). */
  const texte=(t,max)=>C.texteRecu(t,1,max);
  /* Jour (AAAA-MM-JJ) d'une date ISO du serveur ; jamais l'heure. */
  function jourIso(v){
    if(typeof v!=='string'||v.length>40)return null;
    const ms=Date.parse(v);
    return Number.isFinite(ms)&&ms>0?new Date(ms).toISOString().slice(0,10):C.jourDe(v);
  }
  /* L'exposé des motifs (version 1) : les cinq éléments, chacun contrôlé. null si rien d'utilisable. */
  function lireExpose(e){
    if(!isObj(e))return null;
    const d=isObj(e.decision)?e.decision:{},r=isObj(e.regle)?e.regle:{},a=isObj(e.automatisation)?e.automatisation:{};
    const lien=typeof r.lien==='string'?(r.lien.match(ANCRE)||[])[1]||null:null;
    const out={decision:texte(d.texte,600),portee:texte(d.portee,600),faits:texte(e.faits,1200),
      regle:texte(r.texte,600),ancre:lien,loi:r.source==='loi',automatisation:texte(a.texte,400)};
    return Object.values(out).some(v=>typeof v==='string')?out:null;
  }
  /* GET /decisions → {ok:true, decisions, nonLues} ; {ok:false} si la réponse est illisible. */
  function lireDecisions(d){
    if(!isObj(d)||!Array.isArray(d.decisions))return {ok:false};
    const vus=new Set(),decisions=[];
    for(const x of d.decisions){
      if(!isObj(x)||typeof x.id!=='string'||!ID_DECISION.test(x.id)||vus.has(x.id))continue;
      vus.add(x.id);
      const c=isObj(x.cible)?x.cible:{};
      decisions.push({id:x.id,type:parmi(c.type,CIBLES),spot:C.spotValide(c.spot)?c.spot:null,decision:parmi(x.decision,DECISIONS),
        motif:motifDe(x.motif),automatique:parmi(x.automatique,AUTOMATIQUE),expose:lireExpose(x.expose),jour:jourIso(x.creeLe),lu:x.lu===true});
    }
    const n=entier(d.nonLues);
    return {ok:true,decisions,nonLues:n===null?decisions.filter(x=>!x.lu).length:n};
  }
  /* Le nombre à montrer sur la pastille : un entier positif, ou 0 (rien). */
  function nonLues(d){const l=lireDecisions(d);return l.ok?Math.min(l.nonLues,99):0;}
  /* POST /decisions/lues : les identifiants des décisions non lues affichées, par paquets de 50 au plus. */
  function corpsLues(lect){
    if(!lect||!lect.ok)return [];
    const ids=[...new Set(lect.decisions.filter(x=>!x.lu).map(x=>x.id))],out=[];
    for(let i=0;i<ids.length;i+=LUES_MAX)out.push({ids:ids.slice(i,i+LUES_MAX)});
    return out;
  }
  /* GET /signalements → {ok:true, signalements} ; {ok:false} si illisible. */
  function lireSignalements(d){
    if(!isObj(d)||!Array.isArray(d.signalements))return {ok:false};
    const vus=new Set(),signalements=[];
    for(const x of d.signalements){
      if(!isObj(x)||typeof x.id!=='string'||!ID_SIGNALEMENT.test(x.id)||vus.has(x.id))continue;
      vus.add(x.id);
      const c=isObj(x.cible)?x.cible:{};
      const decision=parmi(x.decision,ISSUES);
      signalements.push({id:x.id,type:parmi(c.type,CIBLES),motif:motifDe(x.motif),recu:jourIso(x.recuLe),decision,
        decide:decision?jourIso(x.decideLe):null,texte:texte(x.texte,600),expose:decision?lireExpose(x.expose):null});
    }
    return {ok:true,signalements};
  }

  /* ---------- ce qui s'affiche ----------
     o.nomSpot(id) : le nom du spot pour l'écran (catalogue) ; o.jour(« AAAA-MM-JJ », lang) : la date écrite. */
  function jourEcrit(v,o){
    if(!v)return null;
    if(isObj(o)&&typeof o.jour==='function'){try{const s=o.jour(v,o.lang);if(typeof s==='string'&&s.trim())return s;}catch(_){/* défaut */}}
    try{return new Intl.DateTimeFormat(isObj(o)&&typeof o.lang==='string'?o.lang:'fr',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z'));}
    catch(_){return v;}
  }
  function nomSpot(id,o){
    if(!id)return null;
    if(isObj(o)&&typeof o.nomSpot==='function'){try{const s=o.nomSpot(id);if(typeof s==='string'&&s.trim())return C.nettoyer(s).slice(0,120);}catch(_){/* défaut */}}
    return id;
  }
  const libMotif=(m,tr)=>m&&Object.hasOwn(L,'motif.'+m)?tr(L['motif.'+m]):m?tr(L['motif.autre']):null;
  function contester(tr){
    return {titre:tr(L.contesterTitre),texte:tr(L.contesterTexte,RECOURS_MOIS,CONTACT),bouton:tr(L.contesterBouton),
      mailto:'mailto:'+CONTACT+'?subject='+encodeURIComponent(tr(L.contesterSujet))};
  }
  /* etat : « erreur » (réponse illisible), « vide », « plein ». */
  function vueDecisions(lect,o={}){
    const tr=C.traducteur(o);
    const base={titre:tr(L.decisions),intro:tr(L.decisionsIntro),contester:contester(tr)};
    if(!lect||!lect.ok)return {...base,etat:'erreur'};
    if(!lect.decisions.length)return {...base,etat:'vide',vide:tr(L.decisionsVide)};
    const items=lect.decisions.map(x=>{
      const e=x.expose||{},spot=nomSpot(x.spot,o);
      return {id:x.id,nouveau:x.lu?null:tr(L.nouveau),
        chip:{code:x.decision||'autre',libelle:tr(L['decision.'+(x.decision||'autre')])},
        date:x.jour?tr(L.leJour,jourEcrit(x.jour,o)):null,
        contenu:tr(L.contenu,tr(L['cible.'+(x.type||'autre')])+(spot?' · '+spot:'')),
        texte:e.decision||null,portee:e.portee||null,
        faits:e.faits?{titre:tr(L.faits),texte:e.faits}:null,
        regle:e.regle||x.motif?{titre:tr(L.regle),texte:e.regle||null,motif:x.motif?tr(L.motif,libMotif(x.motif,tr)):null,
          lien:e.ancre?{href:'community-rules.html#'+e.ancre,libelle:tr(L.lireRegle)}:null}:null,
        /* Le texte de l'exposé d'abord (ce que dit le serveur) ; à défaut, le code lu. */
        qui:{titre:tr(L.qui),texte:e.automatisation||tr(L['auto.'+(x.automatique||'aucune')])},
        reference:tr(L.reference,x.id)};
    });
    return {...base,etat:'plein',items};
  }
  function vueSignalements(lect,o={}){
    const tr=C.traducteur(o);
    const base={titre:tr(L.signalements),intro:tr(L.signalementsIntro),sansCompte:tr(L.signalementsSansCompte),contester:contester(tr)};
    if(!lect||!lect.ok)return {...base,etat:'erreur'};
    if(!lect.signalements.length)return {...base,etat:'vide',vide:tr(L.signalementsVide)};
    const items=lect.signalements.map(x=>{
      const e=x.expose||{};
      return {id:x.id,chip:{code:x.decision||'en_examen',libelle:tr(x.decision?L['issue.'+x.decision]:L['etat.en_examen'])},
        contenu:tr(L['signale.'+(x.type&&Object.hasOwn(L,'signale.'+x.type)?x.type:'autre')]),
        motif:x.motif?libMotif(x.motif,tr):null,
        recu:x.recu?tr(L.recuLe,jourEcrit(x.recu,o)):null,decide:x.decide?tr(L.decideLe,jourEcrit(x.decide,o)):null,
        texte:x.decision?(e.decision||null):x.texte,portee:x.decision?e.portee||null:null,
        faits:x.decision&&e.faits?{titre:tr(L.faits),texte:e.faits}:null,
        regle:x.decision==='retire'&&e.regle?{titre:tr(L.regle),texte:e.regle,lien:e.ancre?{href:'community-rules.html#'+e.ancre,libelle:tr(L.lireRegle)}:null}:null};
    });
    return {...base,etat:'plein',items};
  }
  /* Lignes de « Parle-nous ». n : décisions non lues (0 = pas de pastille). */
  function lignes(n,o){
    const tr=C.traducteur(o),k=entier(n)||0;
    return {section:tr(L.section),
      decisions:{titre:tr(L.decisions),aide:k?(k===1?tr(L.nonLue):tr(L.nonLues,k)):tr(L.decisionsAide),pastille:k?String(Math.min(k,99)):null},
      signalements:{titre:tr(L.signalements),aide:tr(L.signalementsAide)}};
  }
  function issue(status,body,o={}){return C.issue(status,body,{...o,messages:{},fermes:[],pleins:[]});}
  const libelle=(cle,o)=>Object.hasOwn(L,cle)?C.traducteur(o)(L[cle]):cle;
  const textes=()=>[...new Set(Object.values(L))];

  return {CONTACT,RECOURS_MOIS,LUES_MAX,CIBLES,DECISIONS,AUTOMATIQUE,ISSUES,MOTIFS,TEXTES:L,
    lireExpose,lireDecisions,nonLues,corpsLues,lireSignalements,vueDecisions,vueSignalements,lignes,issue,jourEcrit,libelle,textes};
});
