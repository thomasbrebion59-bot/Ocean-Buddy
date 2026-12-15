/* Ocean Buddy : « Ajouté par les membres », modèle PUR (aucun accès au DOM ni au réseau).
   Un apport = ce qu'un membre ajoute à la fiche d'un spot : une information (compléter ou corriger) ou un commentaire.
   Contrat du serveur : server/ob-api/APPORTS-CONTRAT.md (routes /api/v1/apports…). Socle : community-model.js.
   Règles tenues ici, vérifiées par tests/apports-model.test.js :
   - FERMÉ par défaut : toute réponse qui ne dit pas exactement ouvert:true donne { ouvert:false } (rien ne s'affiche) ;
     un serveur injoignable (null) aussi. Jamais une liste vide présentée comme réelle ;
   - seul ce que le serveur renvoie s'affiche, champ par champ, après contrôle (aucun exemple, aucun faux membre ici) ;
   - un apport ne s'affiche que s'il porte sa date de vérification : rien n'est montré sans relecture ;
   - la fiche officielle ne change jamais : les apports sont rendus à part, signés d'un membre ;
   - sans apport, jamais « 0 » : l'invitation à contribuer le remplace ;
   - chaque envoi porte sa langue (GENS-CONTRAT.md § 2.2), la langue de l'interface par défaut ;
   - aucun nombre de « Merci » n'est lu ni affiché (§ 2.5) : seulement l'état du bouton (monMerci). */
(function(root,factory){
  const C=typeof module==='object'&&module.exports?require('./community-model.js'):root.OceanCommunityModel;
  const api=factory(C);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanApportsModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(C)=>{
  'use strict';
  const {isObj,entier}=C;
  const TEXTE_MAX=500,TEXTE_MIN=3,PAGE=10,PAGE_MAX=20,PRECISION_MAX=300,PAR_JOUR=5,EN_ATTENTE_MAX=10;
  /* Motif « illegal » (RETOURS-CONTRAT.md § 12) : compte, explication de 10 à 1 000 caractères, case de bonne foi. */
  const EXPLICATION_MIN=10,EXPLICATION_MAX=1000;
  const TYPES=['info','commentaire'];
  const RUBRIQUES=['acces','parking','dangers','periode','materiel','sur_place','niveau','autre'];
  const NATURES=['ajout','correction'];
  const ORIGINES=['jy_etais','local','pro','lu'];
  const ETATS=['attente','visible','masque','refuse'];
  const MOTIFS=['danger','faux','insulte','perso','pub','illegal','autre'];
  /* Langue d'origine du texte (ISO 639-1) : la liste fermée du serveur (src/apports.js, LANGUES). */
  const LANGUES=['fr','en','es','pt','de','it','nl','ca','eu','id','th','ja','ko','zh','ar','he','tr','el','pl','sv',
    'da','no','fi','ru','cs','hu','ro','hr','vi','tl'];
  /* « en », « en-GB », « pt_BR », « nb » → code de la liste, ou null. */
  function langueDe(v){
    if(typeof v!=='string')return null;
    const b=v.trim().toLowerCase().split(/[-_]/)[0];
    const l=b==='nb'||b==='nn'?'no':b;
    return LANGUES.includes(l)?l:null;
  }

  /* ---------- textes (le français est la clé de window.obT) ---------- */
  const L={
    titre:'Ajouté par les membres',
    relu:'Chaque ajout est relu par l’équipe avant d’être publié.',
    contribuer:'Contribuer',
    completer:'Compléter ou corriger cette fiche',
    commenter:'Laisser un commentaire',
    infos:'Infos des membres',
    commentaires:'Commentaires',
    membre:'Un membre',
    merci:'Merci',
    verifieLe:'Vérifié le {0}',
    /* Contenu signé : le serveur ne rend que le mois (« décembre 2026 »). */
    verifieEn:'Vérifié en {0}',
    correction:'Correction',
    voirPlus:'Voir plus',
    retirer:'Retirer',
    signaler:'Signaler',
    masquerAuteur:'Masquer cet auteur',
    videTitre:'Tu connais ce spot ?',
    videTexte:'Ajoute une info utile ou corrige la fiche. L’équipe relit avant de publier.',
    'rubrique.acces':'Accès','rubrique.parking':'Parking','rubrique.dangers':'Dangers','rubrique.periode':'Meilleure période',
    'rubrique.materiel':'Matériel','rubrique.sur_place':'Sur place','rubrique.niveau':'Niveau','rubrique.autre':'Autre',
    /* Formulaire */
    questionRubrique:'De quoi parles-tu ?',
    'nature.ajout':'J’ajoute une info','nature.correction':'Je corrige une erreur',
    questionOrigine:'D’où le sais-tu ?',
    'origine.jy_etais':'J’y étais','origine.local':'Je suis du coin','origine.pro':'C’est mon métier','origine.lu':'Je l’ai lu',
    placeholderInfo:'Ton info, en quelques phrases',
    placeholderCorrection:'Ce qui est faux, et ce qui est vrai',
    placeholderCommentaire:'Ton commentaire sur ce spot',
    regles:'Pas de lien, de numéro ni de nom de personne.',
    signer:'Afficher mon pseudo',
    envoyer:'Envoyer à la relecture',
    envoye:'Merci ! Ton ajout est en relecture.',
    envoyeDetail:'Il sera publié après vérification. Tu peux le suivre dans « Mes ajouts ».',
    envoi:'Envoi…',fermer:'Fermer',annuler:'Annuler',facultatif:'Facultatif',
    choixTitre:'Que veux-tu ajouter ?',
    completerAide:'Une info pratique, ou une erreur à corriger.',
    commenterAide:'Ce que tu as pensé de ce spot.',
    tonTexte:'Ton texte',
    choisisRubrique:'Choisis un sujet.',
    choisisOrigine:'Dis-nous d’où tu le sais.',
    connecter:'Connecter mon compte',
    plus:'Plus d’actions',
    retirerConfirme:'Retirer cet ajout ?',
    retire:'Ajout retiré.',
    signalerTitre:'Pourquoi signales-tu cet ajout ?',
    precision:'Une précision',
    signalEnvoye:'Merci, on regarde.',
    auteurMasque:'Auteur masqué.',
    tesAjouts:'Tes ajouts sur ce spot',
    /* Marque à côté du nom, d'après ce que la personne a déclaré (rien pour « Je l'ai lu »). */
    'marque.jy_etais':'Y était','marque.local':'Du coin','marque.pro':'Du métier',
    /* Mes ajouts */
    miens:'Mes ajouts',
    'etat.attente':'En relecture','etat.visible':'Publié','etat.masque':'Masqué','etat.refuse':'Refusé',
    'motif.delai':'Pas relu à temps. Tu peux le proposer à nouveau.',
    'motif.refuse':'Refusé à la relecture.',
    'signal.danger':'Conseil dangereux','signal.faux':'Faux ou trompeur','signal.insulte':'Insulte ou harcèlement',
    'signal.perso':'Donnée personnelle','signal.pub':'Pub ou spam','signal.illegal':'Contenu illégal','signal.autre':'Autre',
    /* Signaler un contenu illégal (DSA art. 16) */
    illegalIntro:'Dis-nous quelle loi ce contenu enfreint, selon toi, et pourquoi. L’équipe l’examine et te répond.',
    illegalExplication:'Ton explication',
    illegalPlaceholder:'Ce qui est illégal dans ce contenu, et pourquoi',
    illegalBonneFoi:'Je signale de bonne foi : ce que j’écris est exact et complet, à ma connaissance.',
    illegalCompte:'Pour signaler un contenu illégal, connecte ton compte : l’équipe doit pouvoir te répondre.',
    illegalCourt:'Explique en 10 caractères au moins.',
    illegalLong:'1 000 caractères au plus.',
    illegalCoche:'Coche cette case pour envoyer.',
    signalSuivi:'Merci, on regarde. Tu suivras la suite dans « Mes signalements ».',
    mesDecisions:'Voir mes décisions'
  };
  const MESSAGES={
    propre_apport:'C’est ton propre ajout.',
    deja_propose:'Tu as déjà proposé ce texte sur ce spot.',
    apports_en_attente:'Tu as déjà 10 ajouts en relecture. Attends qu’ils soient relus.',
    file_pleine:'Beaucoup d’ajouts attendent déjà une relecture. Réessaie dans quelques jours.',
    spot_ferme:'Les ajouts sont fermés sur ce spot.',
    spot_inconnu:'Ce spot n’est pas dans le catalogue.',
    pseudo_requis:'Pour signer, choisis d’abord un pseudo.',
    introuvable:'Cet ajout n’est plus disponible.',
    compte_restreint:'Ton compte ne peut plus publier. Tu trouveras pourquoi dans « Mes décisions ».',
    compte_requis:'Pour signaler un contenu illégal, connecte ton compte : l’équipe doit pouvoir te répondre.',
    explication_requise:'Explique en 10 caractères au moins.',
    explication_trop_longue:'1 000 caractères au plus.',
    bonne_foi_requise:'Coche cette case pour envoyer.',
    /* Contenu des gens (GENS-CONTRAT.md § 2.2, § 2.6). */
    lieu_inconnu:'Ce lieu n’est pas dans le catalogue.',
    lien_requis:'Coche la case « Je n’ai aucun lien avec cet établissement » pour envoyer.',
    autopromotion:'Tu ne peux ni recommander ni critiquer un établissement auquel tu es lié (ton travail, un proche, un paiement).',
    type_ferme:'Ce type d’ajout n’est pas encore ouvert.'
  };
  const FERMES=['apports_fermes'],PLEINS=['apports_pleins','file_pleine'];

  /* ---------- lecture des réponses du serveur ---------- */
  /* GET /apports/etat. Les bornes ne dépassent jamais celles du contrat ; l'âge ne descend jamais sous 15 ans ;
     la relecture est TOUJOURS active (le serveur n'a aucun réglage pour l'éteindre : une autre valeur est ignorée). */
  function lireEtat(d){
    if(!isObj(d)||d.ouvert!==true)return {ouvert:false};
    const borne=(v,max)=>entier(v,1,max)||max;
    return {ouvert:true,relecture:true,ageMin:Math.max(C.AGE_MIN,entier(d.ageMin,0,99)||0),texteMax:borne(d.texteMax,TEXTE_MAX),
      parJour:borne(d.parJour,PAR_JOUR),enAttenteMax:borne(d.enAttenteMax,EN_ATTENTE_MAX)};
  }
  const parmi=(v,l)=>typeof v==='string'&&l.includes(v)?v:null;
  /* Date d'un apport : le jour (« AAAA-MM-JJ »), ou le mois seul (« AAAA-MM ») quand le pseudo est rendu (contrat G4). */
  const MOIS=/^\d{4}-(0[1-9]|1[0-2])$/;
  const dateDe=v=>C.jourDe(v)||(typeof v==='string'&&MOIS.test(v)?v:null);
  /* Un apport public. null si un champ manque ou sort du contrat : en particulier sans date de vérification.
     Le nombre de « Merci » n'est jamais lu, même si le serveur en renvoyait un. */
  function apportPublic(a){
    if(!isObj(a)||!C.idValide('c',a.id))return null;
    const type=parmi(a.type,TYPES),texte=C.texteRecu(a.texte,TEXTE_MIN,TEXTE_MAX),auteur=C.auteurPublic(a.auteur);
    const date=dateDe(a.date),verifieLe=dateDe(a.verifieLe);
    if(!type||!texte||!auteur||!date||!verifieLe)return null;
    const rubrique=parmi(a.rubrique,RUBRIQUES),nature=parmi(a.nature,NATURES),origine=parmi(a.origine,ORIGINES);
    if(type==='info'&&(!rubrique||!nature||!origine))return null;
    return {id:a.id,type,rubrique:type==='info'?rubrique:null,nature:type==='info'?nature:null,origine,texte,auteur,date,verifieLe,
      monMerci:a.monMerci===true,mien:a.mien===true};
  }
  /* GET /apports?spot= : {ouvert:false} si fermé, injoignable ou pour un autre spot. */
  function lireListe(data,spot){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    if(spot!==undefined&&data.spot!==spot)return {ouvert:false};
    if(data.ferme===true)return {ouvert:true,ferme:true,total:{info:0,commentaire:0},apports:[],suite:null};
    const vus=new Set(),apports=[];
    for(const a of Array.isArray(data.apports)?data.apports:[]){const x=apportPublic(a);if(x&&!vus.has(x.id)){vus.add(x.id);apports.push(x);}}
    const t=isObj(data.total)?data.total:{};
    /* Le total ne peut pas être plus petit que ce qui est affiché. */
    const total={info:Math.max(entier(t.info)||0,apports.filter(a=>a.type==='info').length),
      commentaire:Math.max(entier(t.commentaire)||0,apports.filter(a=>a.type==='commentaire').length)};
    return {ouvert:true,ferme:false,total,apports,suite:C.idValide('c',data.suite)?data.suite:null};
  }
  /* Page suivante : ajoute sans doubler. */
  function ajouterPage(avant,page){
    if(!avant||!avant.ouvert||!page||!page.ouvert)return avant||{ouvert:false};
    const vus=new Set(avant.apports.map(a=>a.id));
    return {...avant,apports:[...avant.apports,...page.apports.filter(a=>!vus.has(a.id))],suite:page.suite};
  }
  /* GET /apports/miens : les miens, avec l'état et le motif d'un refus. aide : au moins un « Merci » (jamais un nombre). */
  function lireMiens(data){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    const motif=m=>typeof m==='string'&&/^[a-z_]{1,40}$/.test(m)?m:null;
    const apports=(Array.isArray(data.apports)?data.apports:[]).filter(a=>isObj(a)&&C.idValide('c',a.id)&&C.spotValide(a.spot)&&parmi(a.type,TYPES)).map(a=>({
      id:a.id,spot:a.spot,type:a.type,rubrique:parmi(a.rubrique,RUBRIQUES),nature:parmi(a.nature,NATURES),origine:parmi(a.origine,ORIGINES),
      texte:C.texteRecu(a.texte,1,TEXTE_MAX)||'',signe:a.signe===true,etat:ETATS.includes(a.etat)?a.etat:'attente',motif:motif(a.motif),
      aide:a.aide===true,creeLe:C.jourDe(a.creeLe),verifieLe:C.jourDe(a.verifieLe)}));
    return {ouvert:true,apports};
  }
  /* État lisible d'un de mes ajouts : « En relecture », « Publié », « Masqué », « Refusé » (+ une ligne de détail). */
  function etatAffiche(x,o){
    const tr=C.traducteur(o),etat=x&&ETATS.includes(x.etat)?x.etat:'attente';
    const detail=etat==='attente'?tr(L.relu):etat==='refuse'?tr(x.motif==='delai'?L['motif.delai']:L['motif.refuse']):null;
    return {etat,libelle:tr(L['etat.'+etat]),detail};
  }

  /* ---------- corps des envois ---------- */
  /* aPseudo : false si la personne n'a pas de pseudo (signer est alors refusé avant l'envoi).
     langue : celle du texte, la langue de l'interface par défaut (« fr », « en », « es »…) ; toujours envoyée, le
     serveur la rend obligatoire. Hors de la liste : le français, langue source de l'app. */
  function corpsApport({id,spot,type,rubrique,nature,origine,texte,signe,aPseudo,langue}={}){
    if(!C.idValide('c',id)||!TYPES.includes(type))return {ok:false,erreur:'champ_invalide'};
    if(!C.spotValide(spot))return {ok:false,erreur:'spot_inconnu'};
    const corps={id,spot,type,langue:langueDe(langue)||'fr'};
    if(type==='info'){
      if(!RUBRIQUES.includes(rubrique)||!NATURES.includes(nature)||!ORIGINES.includes(origine))return {ok:false,erreur:'champ_invalide'};
      Object.assign(corps,{rubrique,nature,origine});
    }else{
      if(rubrique!=null||nature!=null)return {ok:false,erreur:'champ_invalide'};
      if(origine!=null){if(!ORIGINES.includes(origine))return {ok:false,erreur:'champ_invalide'};corps.origine=origine;}
    }
    const t=C.verifierTexte(texte,{min:TEXTE_MIN,max:TEXTE_MAX});if(!t.ok)return {ok:false,erreur:'texte_refuse',raison:t.raison};
    if(signe===true&&aPseudo===false)return {ok:false,erreur:'pseudo_requis'};
    return {ok:true,corps:{...corps,texte:t.texte,signe:signe===true}};
  }
  const corpsRetirer=id=>C.idValide('c',id)?{ok:true,corps:{id}}:{ok:false,erreur:'champ_invalide'};
  function corpsMerci(apport,merci){return C.idValide('c',apport)?{ok:true,corps:{apport,merci:merci===true}}:{ok:false,erreur:'champ_invalide'};}
  /* illegal : {explication, bonneFoi} pour le motif « illegal » (sinon ignoré). Erreurs avant l'envoi :
     explication_requise (moins de 10 caractères), explication_trop_longue (plus de 1 000), bonne_foi_requise (case non cochée). */
  function corpsSignalement(apport,motif,precision,illegal){
    if(!C.idValide('c',apport)||!MOTIFS.includes(motif))return {ok:false,erreur:'champ_invalide'};
    const p=C.nettoyer(precision).slice(0,PRECISION_MAX);
    const corps=p?{apport,motif,precision:p}:{apport,motif};
    if(motif!=='illegal')return {ok:true,corps};
    const x=isObj(illegal)?illegal:{};
    /* Retours à la ligne gardés (le serveur ne serre que les espaces) ; longueur comptée comme le serveur, en caractères. */
    const e=typeof x.explication==='string'?x.explication.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').replace(/[ \t]+/g,' ').trim():'';
    const n=C.longueur(e),erreurs={};
    if(n<EXPLICATION_MIN)erreurs.explication='explication_requise';else if(n>EXPLICATION_MAX)erreurs.explication='explication_trop_longue';
    if(x.bonneFoi!==true)erreurs.bonneFoi='bonne_foi_requise';
    if(Object.keys(erreurs).length)return {ok:false,erreur:'illegal',erreurs};
    /* L'explication remplace la précision (une seule zone de texte à l'écran). */
    return {ok:true,corps:{apport,motif,explication:e,bonneFoi:true}};
  }
  /* Réponse 202 de POST /apports/signaler : l'accusé de réception (avec un compte seulement), ou null. */
  function lireAccuse(d){
    if(!isObj(d)||d.ok!==true||!isObj(d.accuse))return null;
    const a=d.accuse;
    if(typeof a.id!=='string'||!/^s_[0-9a-f]{16,40}$/.test(a.id)||!['en_examen','decide'].includes(a.etat))return null;
    return {id:a.id,etat:a.etat};
  }
  const corpsMasquerAuteur=apport=>C.idValide('c',apport)?{ok:true,corps:{apport}}:{ok:false,erreur:'champ_invalide'};
  /* Réponse de POST /apports : {id, etat}. Un nouvel apport naît toujours « attente » ; le renvoi d'un apport
     déjà relu donne son état du moment. */
  function lireEnvoi(d){
    if(!isObj(d)||!C.idValide('c',d.id)||!ETATS.includes(d.etat))return null;
    return {id:d.id,etat:d.etat};
  }
  /* Réponse de POST /apports/merci : {ok, merci} appliquée à la lecture (copie). Seul l'état du bouton change ;
     un nombre renvoyé par le serveur est ignoré. L'ordre ne change pas. */
  function appliquerMerci(lect,apportId,d){
    if(!lect||!lect.ouvert||!Array.isArray(lect.apports)||!isObj(d)||d.ok!==true||typeof d.merci!=='boolean')return lect;
    return {...lect,apports:lect.apports.map(a=>a.id===apportId?{...a,monMerci:d.merci}:a)};
  }
  /* Mon apport retiré : il quitte la liste et le total. */
  function sansApport(lect,apportId){
    if(!lect||!lect.ouvert||!Array.isArray(lect.apports))return lect;
    const x=lect.apports.find(a=>a.id===apportId);if(!x)return lect;
    return {...lect,apports:lect.apports.filter(a=>a.id!==apportId),total:{...lect.total,[x.type]:Math.max(0,lect.total[x.type]-1)}};
  }
  function issue(status,body,o={}){return C.issue(status,body,{...o,messages:MESSAGES,fermes:FERMES,pleins:PLEINS});}

  /* ---------- la section telle qu'elle s'affiche ----------
     etat : « ferme » (rien), « spot_ferme » (une ligne), « vide » (invitation, jamais « 0 »), « plein ».
     plein : les infos groupées par rubrique (dans l'ordre du contrat), puis les commentaires.
     o.jour(« AAAA-MM-JJ », lang) : la date écrite pour l'écran ; par défaut « 15 décembre 2026 » dans la langue. */
  function jourEcrit(v,o){
    if(isObj(o)&&typeof o.jour==='function'){try{const s=o.jour(v,o.lang);if(typeof s==='string'&&s.trim())return s;}catch(_){/* défaut */}}
    try{return new Intl.DateTimeFormat(isObj(o)&&typeof o.lang==='string'?o.lang:'fr',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z'));}
    catch(_){return v;}
  }
  /* « AAAA-MM » → « décembre 2026 » dans la langue. */
  function moisEcrit(v,o){
    try{return new Intl.DateTimeFormat(isObj(o)&&typeof o.lang==='string'?o.lang:'fr',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'-15T12:00:00Z'));}
    catch(_){return v;}
  }
  function carte(a,o,tr){
    const verifie=MOIS.test(a.verifieLe)?tr(L.verifieEn,moisEcrit(a.verifieLe,o)):tr(L.verifieLe,jourEcrit(a.verifieLe,o));
    return {...a,auteurNom:a.auteur.pseudo||tr(L.membre),marque:a.origine&&L['marque.'+a.origine]?tr(L['marque.'+a.origine]):null,
      etiquette:a.nature==='correction'?tr(L.correction):null,verifie};
  }
  function vue(lect,o={}){
    const tr=C.traducteur(o);
    if(!lect||lect.ouvert!==true)return {etat:'ferme'};
    if(lect.ferme)return {etat:'spot_ferme',message:tr(MESSAGES.spot_ferme)};
    const boutons={contribuer:tr(L.contribuer),completer:tr(L.completer),commenter:tr(L.commenter)};
    const vus=C.sansMasques(lect.apports,o.masques).map(a=>carte(a,o,tr));
    if(!vus.length)return {etat:'vide',titre:tr(L.titre),invitation:{titre:tr(L.videTitre),texte:tr(L.videTexte)},boutons};
    const infos=RUBRIQUES.map(r=>({rubrique:r,titre:tr(L['rubrique.'+r]),apports:vus.filter(a=>a.type==='info'&&a.rubrique===r)})).filter(g=>g.apports.length);
    const commentaires=vus.filter(a=>a.type==='commentaire');
    return {etat:'plein',titre:tr(L.titre),relu:tr(L.relu),
      infos:infos.length?{titre:tr(L.infos),groupes:infos}:null,
      commentaires:commentaires.length?{titre:tr(L.commentaires),apports:commentaires}:null,
      suite:lect.suite||null,voirPlus:lect.suite?tr(L.voirPlus):null,boutons};
  }
  /* Le formulaire : les choix fermés, avec leurs libellés. type : « info » ou « commentaire ». */
  function formulaire(type,o){
    const tr=C.traducteur(o),info=type!=='commentaire';
    return {type:info?'info':'commentaire',titre:tr(info?L.completer:L.commenter),
      rubriques:info?{question:tr(L.questionRubrique),choix:RUBRIQUES.map(v=>({v,libelle:tr(L['rubrique.'+v])}))}:null,
      natures:info?NATURES.map(v=>({v,libelle:tr(L['nature.'+v])})):null,
      origines:{question:tr(L.questionOrigine),obligatoire:info,choix:ORIGINES.map(v=>({v,libelle:tr(L['origine.'+v])}))},
      placeholder:{ajout:tr(info?L.placeholderInfo:L.placeholderCommentaire),correction:tr(L.placeholderCorrection)},
      texteMin:TEXTE_MIN,texteMax:TEXTE_MAX,regles:tr(L.regles),relu:tr(L.relu),signer:tr(L.signer),envoyer:tr(L.envoyer),
      envoye:{titre:tr(L.envoye),texte:tr(L.envoyeDetail)}};
  }
  const libelle=(cle,o)=>Object.hasOwn(L,cle)?C.traducteur(o)(L[cle]):cle;
  const textes=()=>[...new Set([...Object.values(L),...Object.values(MESSAGES)])];

  return {TEXTE_MAX,TEXTE_MIN,PAGE,PAGE_MAX,PAR_JOUR,EN_ATTENTE_MAX,TYPES,RUBRIQUES,NATURES,ORIGINES,ETATS,MOTIFS,LANGUES,MESSAGES,TEXTES:L,EXPLICATION_MIN,EXPLICATION_MAX,
    nouvelId:rb=>C.nouvelId('c',rb),langueDe,
    lireEtat,lireListe,ajouterPage,lireMiens,apportPublic,etatAffiche,
    corpsApport,corpsRetirer,corpsMerci,corpsSignalement,lireAccuse,corpsMasquerAuteur,lireEnvoi,appliquerMerci,sansApport,
    issue,vue,formulaire,jourEcrit,libelle,textes};
});
