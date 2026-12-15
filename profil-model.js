/* Ocean Buddy : « Ton profil public », modèle PUR (aucun accès au DOM ni au réseau).
   Le profil public (pseudo facultatif, activités, niveau, « 15 ans ou plus », accord avec les règles) est exigé par le
   serveur avant d'écrire (403 profil_requis ou regles_requises). Contrat : server/ob-api/RETOURS-CONTRAT.md § 7
   (GET et PUT /api/v1/profil/moi). Écran : contrib.js (feuille « Ton profil public »). Socle : community-model.js.
   Règles tenues ici, vérifiées par tests/profil-model.test.js :
   - fermé ou douteux = rien à demander : seule une réponse 200 qui dit exactement ouvert:true peut ouvrir la feuille ;
   - la case d'âge et l'accord avec les règles ne sont JAMAIS cochés d'avance, ni déduits d'une réponse ;
   - « As-tu 18 ans ou plus ? Oui / Non » (GENS-CONTRAT.md § 3.1) : posée avec les règles tant que le serveur n'a pas de
     réponse, sans réponse choisie d'avance et sans dire ce qu'elle ouvre ; jamais reposée ensuite. Signer (pseudo visible)
     est réservé aux membres qui ont répondu « Oui » ;
   - pseudo, activités et niveau sont facultatifs ; le pseudo suit les règles de format du serveur ;
   - seul ce que le serveur renvoie s'affiche (aucun exemple, aucun faux membre ici). */
(function(root,factory){
  const C=typeof module==='object'&&module.exports?require('./community-model.js'):root.OceanCommunityModel;
  const api=factory(C);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanProfilModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(C)=>{
  'use strict';
  const {isObj}=C;
  /* Mêmes listes et bornes que le serveur (server/ob-api/src/retours-synthese.js, retours-filtre.js). */
  const ACTIVITES=['surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle'];
  const NIVEAUX=['debutant','intermediaire','expert'];
  const VERSION=/^[A-Za-z0-9._-]{1,20}$/;
  const CONTACT='oceanbuddy.contact@gmail.com';

  /* ---------- textes (le français est la clé de window.obT) ---------- */
  const L={
    titre:'Ton profil public',
    intro:'Avant ton premier ajout : voici ce que les autres membres verront de toi.',
    introMaj:'Les règles ont changé : relis-les et accepte-les pour continuer.',
    introAge:'Vérifie ton profil public avant de continuer.',
    pseudo:'Pseudo',
    pseudoPlaceholder:'Ton pseudo',
    pseudoAide:'Sans pseudo, tu restes « Un membre ».',
    activites:'Tes activités',
    niveau:'Ton niveau',
    sansNiveau:'Je ne dis pas',
    'activite.surf':'Surf','activite.bodyboard':'Bodyboard','activite.windsurf':'Windsurf','activite.kitesurf':'Kitesurf',
    'activite.plongee':'Plongée','activite.snorkeling':'Snorkeling','activite.baignade':'Baignade','activite.kayak':'Kayak','activite.paddle':'Paddle',
    'niveau.debutant':'Débutant','niveau.intermediaire':'Intermédiaire','niveau.expert':'Expert',
    facultatif:'Facultatif',
    age:'J’ai {0} ans ou plus',
    /* {0} : 18 (ageRelation du serveur, jamais moins). */
    age18Question:'As-tu {0} ans ou plus ?',
    oui:'Oui',non:'Non',
    accord:'J’ai lu les règles de la communauté et je les accepte',
    reglesVoir:'Lire les règles de la communauté',
    /* Les règles, en court. Reprises de community-rules.html (version du 23 septembre 2026) : à valider par le fondateur. */
    'regle.vecu':'Parle de ce que tu as vraiment vécu, et dis quand tu l’as vu.',
    'regle.respect':'Respecte les autres, les lieux et les règles locales.',
    'regle.refus':'Pas d’insulte, de harcèlement, de publicité ni de spam.',
    'regle.perso':'Pas de donnée personnelle, de lien ni de numéro : ni les tiens, ni ceux des autres.',
    'regle.securite':'Un conseil ne garantit jamais la sécurité d’une sortie.',
    'regle.relu':'Chaque ajout est relu par l’équipe avant d’être publié.',
    'regle.signal':'Tu peux signaler un contenu. L’équipe peut refuser, masquer ou restreindre un compte.',
    'regle.contact':'Une question ou un recours : {0}',
    creer:'Créer mon profil',
    accepter:'Accepter et continuer',
    majProfil:'Mettre à jour mon profil',
    envoi:'Envoi…',
    enregistre:'Profil enregistré.',
    /* Erreurs */
    ageRequis:'Il faut avoir {0} ans ou plus pour contribuer.',
    accordRequis:'Accepte les règles pour continuer.',
    age18Requis:'Réponds à cette question pour continuer.',
    ageVerrouille:'Ta réponse ne peut pas changer pour l’instant. Écris-nous si c’est une erreur.',
    reglesPerimees:'Les règles viennent de changer. Relis-les, puis coche à nouveau la case.',
    'pseudo.format':'3 à 20 caractères : lettres sans accent, chiffres, point, tiret ou tiret bas.',
    'pseudo.mot':'Ce pseudo n’est pas accepté. Choisis-en un autre.',
    'pseudo.reserve':'Ce pseudo est réservé. Choisis-en un autre.',
    'pseudo.pris':'Ce pseudo est déjà pris. Essaie une variante.'
  };
  const REGLES=['vecu','respect','refus','perso','securite','relu','signal','contact'];

  /* ---------- lecture de GET /profil/moi (et de la réponse de PUT) ----------
     etat : « ferme » (service fermé, réponse douteuse : rien à demander), « compte » (pas connecté), « passager » (panne :
     rien de retenu), « a_creer » (pas de profil), « a_relire » (règles changées), « a_jour ». */
  function lireProfilMoi(status,d){
    if(status===401)return {etat:'compte'};
    if(status===0||status===429||(status>=500&&status!==503))return {etat:'passager'};
    if(status!==200||!isObj(d)||d.ouvert!==true||typeof d.regles!=='string'||!VERSION.test(d.regles))return {etat:'ferme'};
    const ageMin=Math.max(C.AGE_MIN,Number.isInteger(d.ageMin)&&d.ageMin<100?d.ageMin:0);
    const p=isObj(d.profil)?d.profil:null;
    const profil=p?{pseudo:C.pseudoValide(p.pseudo)?p.pseudo:null,
      activites:[...new Set((Array.isArray(p.activites)?p.activites:[]).filter(a=>ACTIVITES.includes(a)))],
      niveau:NIVEAUX.includes(p.niveau)?p.niveau:null,restreint:p.restreint===true}:null;
    /* aJour ne vaut que si un profil existe ET le serveur le dit exactement. */
    const etat=!profil?'a_creer':d.aJour===true?'a_jour':'a_relire';
    /* Réponse à « As-tu 18 ans ou plus ? » : true, false, ou null (pas encore répondu). ageQuestion : le serveur connaît
       cette question (il rend age18 à true, false ou null) ; un serveur plus ancien, ou une valeur douteuse : pas de question. */
    const ageRelation=Math.max(C.AGE_RELATION,Number.isInteger(d.ageRelation)&&d.ageRelation<100?d.ageRelation:0);
    const age18=d.age18===true?true:d.age18===false?false:null;
    return {etat,regles:d.regles,ageMin,ageRelation,age18,ageQuestion:d.age18===true||d.age18===false||d.age18===null,profil};
  }
  /* Faut-il ouvrir la feuille avant d'écrire ? */
  const aDemander=lu=>isObj(lu)&&(lu.etat==='a_creer'||lu.etat==='a_relire');
  /* La question d'âge est-elle à poser ? Seulement si le serveur la connaît et n'a encore aucune réponse. */
  const questionAge=lu=>isObj(lu)&&lu.ageQuestion===true&&lu.age18===null;
  /* Signer un contenu (pseudo visible) : « libre », « reserve » (réponse « Non ») ou « a_confirmer » (question à poser
     d'abord). Sans lecture du profil : « libre », le serveur décide (il n'affiche jamais le pseudo sans « Oui »). */
  function signature(lu){
    if(!isObj(lu))return 'libre';
    if(lu.age18===false)return 'reserve';
    return questionAge(lu)?'a_confirmer':'libre';
  }
  /* « Réservé aux membres qui ont confirmé avoir 18 ans ou plus. » (jamais « majeurs » ni « vérifiés »). */
  const reserve=(lu,o)=>C.traducteur(o)(C.COMMUNS.age_18_requis,isObj(lu)&&Number.isInteger(lu.ageRelation)?lu.ageRelation:C.AGE_RELATION);

  /* ---------- pseudo : mêmes règles de format que le serveur (verifierPseudo) ---------- */
  function verifierPseudo(brut){
    const s=typeof brut==='string'?brut.trim():'';
    if(!s)return {ok:true,pseudo:null};
    if(!C.pseudoValide(s)||/\d{6,}/.test(s.replace(/[._-]/g,'')))return {ok:false,raison:'format'};
    return {ok:true,pseudo:s};
  }

  /* ---------- corps de PUT /profil/moi ----------
     lu : lecture de GET /profil/moi. champs : {pseudo, activites, niveau, age15, age18, accord}.
     age18 : true (« Oui ») ou false (« Non ») choisi par la personne ; exigé et envoyé seulement si la question est posée.
     → {ok:true, corps} ou {ok:false, erreurs:{pseudo?, age15?, age18?, accord?}} (raisons, pas de texte). */
  function corpsProfil(lu,champs={}){
    const erreurs={};
    if(!isObj(lu)||typeof lu.regles!=='string'||!VERSION.test(lu.regles))return {ok:false,erreurs:{general:'champ_invalide'}};
    const p=verifierPseudo(champs.pseudo);
    if(!p.ok)erreurs.pseudo=p.raison;
    if(champs.age15!==true)erreurs.age15='age_requis';
    const age=questionAge(lu);
    if(age&&typeof champs.age18!=='boolean')erreurs.age18='age_requis';
    if(champs.accord!==true)erreurs.accord='regles_requises';
    if(Object.keys(erreurs).length)return {ok:false,erreurs};
    const activites=[...new Set((Array.isArray(champs.activites)?champs.activites:[]).filter(a=>ACTIVITES.includes(a)))];
    const corps={regles:lu.regles,age15:true,activites,niveau:NIVEAUX.includes(champs.niveau)?champs.niveau:null};
    if(age)corps.age18=champs.age18;
    /* Le pseudo ne part que s'il change : chaque changement compte (5 par jour) ; null le retire (et dé-signe). */
    const avant=lu.profil?lu.profil.pseudo:null;
    if(p.pseudo!==avant&&(p.pseudo!==null||avant!==null))corps.pseudo=p.pseudo;
    return {ok:true,corps};
  }

  /* ---------- réponse de PUT /profil/moi → issue ----------
     etat : ok, champ (une erreur à mettre sous un champ : champ = pseudo, age18 ou accord), perime (règles changées entre-temps :
     relire GET /profil/moi), compte, ferme, limite, reseau, refuse. message : prêt à afficher.
     403 age_requis : l'app envoie toujours age15:true, donc le serveur attend la réponse à « As-tu 18 ans ou plus ? » ;
     409 age_verrouille : une réponse « Non » ne change pas avant 12 mois. */
  function issueProfil(status,body,o={}){
    const tr=C.traducteur(o),code=isObj(body)&&typeof body.error==='string'?body.error:null,age=isObj(o)&&Number.isInteger(o.ageMin)?o.ageMin:C.AGE_MIN;
    if(status>=200&&status<300)return {ok:true,etat:'ok',message:null};
    const champ=(c,m)=>({ok:false,etat:'champ',champ:c,code,message:tr(m,age)});
    if(code==='pseudo_refuse'){const r=isObj(body)&&['format','mot','reserve'].includes(body.raison)?body.raison:'format';return champ('pseudo',L['pseudo.'+r]);}
    if(status===409&&code==='pseudo_pris')return champ('pseudo',L['pseudo.pris']);
    if(code==='age_requis')return champ('age18',L.age18Requis);
    if(code==='age_verrouille')return champ('age18',L.ageVerrouille);
    if(code==='regles_requises')return champ('accord',L.accordRequis);
    if(code==='regles_perimees')return {ok:false,etat:'perime',champ:'accord',code,message:tr(L.reglesPerimees)};
    return C.issue(status,body,{...o,fermes:['retours_fermes']});
  }

  /* ---------- la feuille telle qu'elle s'affiche ---------- */
  function vue(lu,o={}){
    const tr=C.traducteur(o);
    if(!aDemander(lu)&&!(isObj(lu)&&lu.etat==='a_jour'))return {etat:'ferme'};
    const p=lu.profil||{pseudo:null,activites:[],niveau:null};
    const creation=lu.etat==='a_creer';
    return {etat:lu.etat,titre:tr(L.titre),intro:tr(creation?L.intro:lu.etat==='a_relire'?L.introMaj:L.introAge),
      pseudo:{libelle:tr(L.pseudo),placeholder:tr(L.pseudoPlaceholder),aide:tr(L.pseudoAide),valeur:p.pseudo||'',max:20},
      activites:{question:tr(L.activites),choix:ACTIVITES.map(v=>({v,libelle:tr(L['activite.'+v]),on:p.activites.includes(v)}))},
      niveau:{question:tr(L.niveau),choix:[{v:'',libelle:tr(L.sansNiveau),on:!p.niveau},...NIVEAUX.map(v=>({v,libelle:tr(L['niveau.'+v]),on:p.niveau===v}))]},
      facultatif:tr(L.facultatif),
      /* Jamais cochées d'avance, même pour un profil qui existe déjà. */
      age:{libelle:tr(L.age,lu.ageMin),coche:false},
      /* Oui / Non : aucune réponse choisie d'avance ; visible seulement si le serveur attend une réponse. */
      age18:{question:tr(L.age18Question,Number.isInteger(lu.ageRelation)?lu.ageRelation:C.AGE_RELATION),oui:tr(L.oui),non:tr(L.non),visible:questionAge(lu)},
      accord:{libelle:tr(L.accord),coche:false},
      regles:{titre:tr(L.reglesVoir),points:REGLES.map(k=>tr(L['regle.'+k],CONTACT))},
      envoyer:tr(creation?L.creer:L.accepter)};
  }
  /* Message d'une erreur relevée avant l'envoi (corpsProfil). */
  function messageErreur(champ,raison,o={}){
    const tr=C.traducteur(o),age=isObj(o)&&Number.isInteger(o.ageMin)?o.ageMin:C.AGE_MIN;
    if(champ==='pseudo')return tr(L['pseudo.'+(['format','mot','reserve','pris'].includes(raison)?raison:'format')]);
    if(champ==='age15')return tr(L.ageRequis,age);
    if(champ==='age18')return tr(L.age18Requis);
    if(champ==='accord')return tr(L.accordRequis);
    return C.issue(400,{error:'champ_invalide'},o).message;
  }
  const libelle=(cle,o,...vals)=>Object.hasOwn(L,cle)?C.traducteur(o)(L[cle],...vals):cle;
  const textes=()=>[...new Set(Object.values(L))];

  return {ACTIVITES,NIVEAUX,CONTACT,TEXTES:L,REGLES,lireProfilMoi,aDemander,questionAge,signature,reserve,verifierPseudo,corpsProfil,issueProfil,vue,messageErreur,libelle,textes};
});
