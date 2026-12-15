/* Ocean Buddy : « Proposer un spot », modèle PUR (aucun accès au DOM ni au réseau).
   Un membre signale un spot qui manque au catalogue ; l'équipe relit. Une proposition n'est jamais publique et n'entre
   jamais seule dans le catalogue : une proposition retenue sert à préparer une vraie fiche, à la main.
   Contrat du serveur : server/ob-api/PROPOSITIONS-CONTRAT.md (routes /api/v1/propositions…). Socle : community-model.js.
   Règles tenues ici, vérifiées par tests/propositions-model.test.js :
   - FERMÉ par défaut : toute réponse qui ne dit pas exactement ouvert:true donne { ouvert:false } (rien ne s'affiche) ;
   - la position n'est jamais envoyée plus précise qu'au millième de degré (un secteur d'une centaine de mètres) ;
   - seul ce que le serveur renvoie s'affiche, champ par champ, après contrôle (aucun exemple, aucun faux membre ici) ;
   - « Ce spot existe peut-être déjà » : rien n'est enregistré tant que le membre ne confirme pas. */
(function(root,factory){
  const C=typeof module==='object'&&module.exports?require('./community-model.js'):root.OceanCommunityModel;
  const api=factory(C);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanPropositionsModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(C)=>{
  'use strict';
  const {isObj,entier}=C;
  const NOM_MIN=2,NOM_MAX=80,PAYS_MIN=2,PAYS_MAX=60,LIEU_MIN=2,LIEU_MAX=80,DESCRIPTION_MIN=10,DESCRIPTION_MAX=500,DECIMALES=3,PAR_JOUR=3,EN_ATTENTE_MAX=10;
  /* Les activités du catalogue (scripts/build-ai-catalog.cjs), dans l'ordre du profil public. */
  const ACTIVITES=['surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle'];
  const NIVEAUX=['debutant','intermediaire','expert'];
  const ORIGINES=['jy_etais','local','pro','lu'];
  const ETATS=['attente','retenue','refusee','retiree'];
  const MOTIFS=['deja_catalogue','imprecis','lieu_interdit','hors_sujet','autre','sans_reponse'];
  const CHAMPS=['nom','pays','lieu','description'];

  /* ---------- textes (le français est la clé de window.obT) ---------- */
  const L={
    entree:'Il manque un spot ? Propose-le',
    entreeAide:'L’équipe relit chaque proposition.',
    miennesAide:'Où en sont les spots que tu as proposés.',
    titre:'Proposer un spot',
    intro:'Dis-nous où il est et ce qu’on y fait. L’équipe vérifie avant de préparer une fiche.',
    prive:'Ta proposition n’est pas publiée : seule l’équipe la lit.',
    nom:'Nom du spot',
    nomPlaceholder:'Le nom qu’on lui donne sur place',
    pays:'Pays',
    paysPlaceholder:'Par exemple : Maroc',
    lieu:'Région ou ville',
    facultatif:'Facultatif',
    activites:'Qu’est-ce qu’on y fait ?',
    'activite.surf':'Surf','activite.bodyboard':'Bodyboard','activite.windsurf':'Windsurf','activite.kitesurf':'Kitesurf',
    'activite.plongee':'Plongée','activite.snorkeling':'Snorkeling','activite.baignade':'Baignade','activite.kayak':'Kayak','activite.paddle':'Paddle',
    niveau:'Pour quel niveau ?',
    sansNiveau:'Je ne sais pas',
    'niveau.debutant':'Débutant','niveau.intermediaire':'Intermédiaire','niveau.expert':'Expert',
    origine:'D’où le sais-tu ?',
    'origine.jy_etais':'J’y étais','origine.local':'Je suis du coin','origine.pro':'C’est mon métier','origine.lu':'Je l’ai lu',
    description:'Décris le spot',
    descriptionPlaceholder:'Ce qu’on y trouve, comment y aller, ce qu’il faut savoir',
    regles:'Pas de lien, de numéro ni de nom de personne.',
    position:'Utiliser ma position',
    positionAide:'Facultatif. Elle est arrondie à une centaine de mètres : on garde un secteur, jamais un point précis.',
    positionEnCours:'Recherche de ta position…',
    positionOk:'Position ajoutée, arrondie à une centaine de mètres.',
    positionRetirer:'Retirer la position',
    positionEchec:'Position indisponible. Tu peux envoyer sans.',
    envoyer:'Envoyer la proposition',
    envoi:'Envoi…',
    procheTitre:'Ce spot existe peut-être déjà : {0}',
    procheTexte:'Regarde sa fiche. Si c’est un autre spot, envoie quand même.',
    voirFiche:'Voir la fiche',
    envoyerQuandMeme:'C’est un autre spot, envoyer',
    merciTitre:'Ta proposition est en relecture',
    merciTexte:'Merci ! L’équipe la vérifie. Tu verras sa réponse dans « Mes propositions ».',
    miennes:'Mes propositions',
    miennesVide:'Tu n’as pas encore proposé de spot.',
    'etat.attente':'En relecture','etat.retenue':'Retenue','etat.refusee':'Refusée','etat.retiree':'Retirée',
    'detail.attente':'L’équipe la relit.',
    'detail.retenue':'L’équipe s’en sert pour préparer une fiche.',
    'motif.deja_catalogue':'Ce spot est déjà dans Ocean Buddy.',
    'motif.imprecis':'Pas assez précis pour préparer une fiche.',
    'motif.lieu_interdit':'Lieu privé ou interdit d’accès.',
    'motif.hors_sujet':'Ce n’est pas un spot pour Ocean Buddy.',
    'motif.autre':'Pas retenue par l’équipe.',
    'motif.sans_reponse':'Pas relue à temps. Tu peux la proposer à nouveau.',
    retirer:'Retirer',
    retirerConfirme:'Retirer cette proposition ?',
    retiree:'Proposition retirée.',
    choisisActivite:'Choisis au moins une activité.',
    choisisOrigine:'Dis-nous d’où tu le sais.',
    vide:'À remplir.',
    trop:'{0} caractères au plus.',
    tropCourt:'{0} caractères au moins.',
    fermer:'Fermer',annuler:'Annuler',
    connecter:'Connecter mon compte'
  };
  const MESSAGES={
    deja_propose:'Tu as déjà proposé ce spot.',
    propositions_en_attente:'Tu as déjà 10 propositions en relecture. Attends qu’elles soient relues.',
    file_pleine:'Beaucoup de propositions attendent déjà une relecture. Réessaie dans quelques jours.',
    introuvable:'Cette proposition n’est plus disponible.',
    compte_restreint:'Ton compte ne peut plus publier. Tu trouveras pourquoi dans « Mes décisions ».'
  };
  const FERMES=['propositions_fermees'],PLEINS=['propositions_pleines','file_pleine'];
  const parmi=(v,l)=>typeof v==='string'&&l.includes(v)?v:null;

  /* ---------- lecture des réponses du serveur ---------- */
  /* GET /propositions/etat : fermé sauf ouvert:true exactement ; les bornes ne dépassent jamais celles du contrat. */
  function lireEtat(d){
    if(!isObj(d)||d.ouvert!==true)return {ouvert:false};
    const borne=(v,max)=>entier(v,1,max)||max;
    return {ouvert:true,relecture:true,ageMin:Math.max(C.AGE_MIN,entier(d.ageMin,0,99)||0),descriptionMax:borne(d.descriptionMax,DESCRIPTION_MAX),
      parJour:borne(d.parJour,PAR_JOUR),enAttenteMax:borne(d.enAttenteMax,EN_ATTENTE_MAX)};
  }
  /* Spot du catalogue rappelé par le serveur : identifiant et nom contrôlés. */
  function lireProche(p){
    if(!isObj(p)||!C.spotValide(p.id))return null;
    const nom=C.texteRecu(p.nom,1,120);
    return nom?{id:p.id,nom}:null;
  }
  /* Réponse de POST /propositions :
     - {etat:'proche', proche} : rien n'est enregistré, le membre doit confirmer ;
     - {etat:'attente'|…, id, proche} : enregistrée ; null si illisible. */
  function lireEnvoi(d){
    if(!isObj(d))return null;
    if(d.enregistre===false){const proche=lireProche(d.proche);return proche?{etat:'proche',proche}:null;}
    if(!C.idValide('n',d.id)||!ETATS.includes(d.etat))return null;
    return {etat:d.etat,id:d.id,proche:lireProche(d.proche)};
  }
  const position=p=>isObj(p)&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180?{lat:arrondi(p.lat),lon:arrondi(p.lon)}:null;
  /* GET /propositions/miennes. */
  function lireMiennes(data){
    if(!isObj(data)||data.ouvert===undefined||!Array.isArray(data.propositions))return {ok:false};
    const vus=new Set(),propositions=[];
    for(const x of data.propositions){
      if(!isObj(x)||!C.idValide('n',x.id)||vus.has(x.id))continue;
      const nom=C.texteRecu(x.nom,1,NOM_MAX),pays=C.texteRecu(x.pays,1,PAYS_MAX);
      if(!nom||!pays)continue;
      vus.add(x.id);
      propositions.push({id:x.id,nom,pays,lieu:C.texteRecu(x.lieu,1,LIEU_MAX),position:position(x.position),
        activites:(Array.isArray(x.activites)?x.activites:[]).filter(a=>ACTIVITES.includes(a)),niveau:parmi(x.niveau,NIVEAUX),origine:parmi(x.origine,ORIGINES),
        description:C.texteRecu(x.description,1,DESCRIPTION_MAX)||'',etat:parmi(x.etat,ETATS)||'attente',motif:parmi(x.motif,MOTIFS),
        creeLe:C.jourDe(x.creeLe),decideLe:C.jourDe(x.decideLe)});
    }
    return {ok:true,ouvert:data.ouvert===true,propositions};
  }
  /* État lisible : « En relecture », « Retenue », « Refusée » (+ le motif), « Retirée ». retirable : seulement en relecture ou retenue. */
  function etatAffiche(x,o){
    const tr=C.traducteur(o),etat=x&&ETATS.includes(x.etat)?x.etat:'attente';
    const detail=etat==='refusee'?tr(L['motif.'+(x.motif&&MOTIFS.includes(x.motif)?x.motif:'autre')]):etat==='attente'||etat==='retenue'?tr(L['detail.'+etat]):null;
    return {etat,libelle:tr(L['etat.'+etat]),detail,retirable:etat==='attente'||etat==='retenue'};
  }

  /* ---------- corps des envois ---------- */
  function arrondi(x){const f=10**DECIMALES,v=Math.round(x*f)/f;return Object.is(v,-0)?0:v;}
  /* Contrôle AVANT l'envoi (le serveur refait tout) : {ok:true, corps} ou {ok:false, erreurs:{champ:raison}}.
     raison : vide, court, long, activite, origine, format. La position est arrondie ICI, avant de quitter l'appareil. */
  function corpsProposition(v={}){
    const erreurs={},corps={};
    if(!C.idValide('n',v.id))return {ok:false,erreurs:{general:'champ_invalide'}};
    corps.id=v.id;
    const texte=(champ,min,max,facultatif)=>{
      const s=C.nettoyer(v[champ]);
      if(!s){if(!facultatif)erreurs[champ]='vide';return;}
      const n=C.longueur(s);
      if(n<min)erreurs[champ]='court';else if(n>max)erreurs[champ]='long';else corps[champ]=s;
    };
    texte('nom',NOM_MIN,NOM_MAX);texte('pays',PAYS_MIN,PAYS_MAX);texte('lieu',LIEU_MIN,LIEU_MAX,true);
    const a=Array.isArray(v.activites)?v.activites:[];
    const activites=ACTIVITES.filter(x=>a.includes(x));
    if(!activites.length)erreurs.activites='activite';else corps.activites=activites;
    if(v.niveau!=null&&v.niveau!==''){if(NIVEAUX.includes(v.niveau))corps.niveau=v.niveau;else erreurs.niveau='format';}
    if(ORIGINES.includes(v.origine))corps.origine=v.origine;else erreurs.origine='origine';
    texte('description',DESCRIPTION_MIN,DESCRIPTION_MAX);
    if(v.position!=null){const p=position(v.position);if(p)corps.position=p;else erreurs.position='format';}
    if(v.confirme===true)corps.confirme=true;
    return Object.keys(erreurs).length?{ok:false,erreurs}:{ok:true,corps};
  }
  const corpsRetirer=id=>C.idValide('n',id)?{ok:true,corps:{id}}:{ok:false,erreur:'champ_invalide'};
  /* Message d'une erreur de champ (contrôle local ou 422 du serveur). */
  function messageErreur(champ,raison,o){
    const tr=C.traducteur(o);
    if(raison==='vide')return tr(L.vide);
    if(raison==='activite')return tr(L.choisisActivite);
    if(raison==='origine')return tr(L.choisisOrigine);
    const max={nom:NOM_MAX,pays:PAYS_MAX,lieu:LIEU_MAX,description:DESCRIPTION_MAX}[champ],min={nom:NOM_MIN,pays:PAYS_MIN,lieu:LIEU_MIN,description:DESCRIPTION_MIN}[champ];
    if(raison==='long'&&max)return tr(L.trop,max);
    if(raison==='court'&&min)return tr(L.tropCourt,min);
    return C.issue(422,{error:'texte_refuse',raison},o).message;
  }
  /* 422 du serveur : le champ en cause (nom, pays, lieu, description), ou null. */
  const champRefuse=d=>isObj(d)&&CHAMPS.includes(d.champ)?d.champ:null;
  function issue(status,body,o={}){return C.issue(status,body,{...o,messages:MESSAGES,fermes:FERMES,pleins:PLEINS});}

  /* ---------- ce que l'écran affiche ---------- */
  function formulaire(o){
    const tr=C.traducteur(o);
    return {titre:tr(L.titre),intro:tr(L.intro),prive:tr(L.prive),facultatif:tr(L.facultatif),
      nom:{libelle:tr(L.nom),placeholder:tr(L.nomPlaceholder),max:NOM_MAX},
      pays:{libelle:tr(L.pays),placeholder:tr(L.paysPlaceholder),max:PAYS_MAX},
      lieu:{libelle:tr(L.lieu),max:LIEU_MAX},
      activites:{question:tr(L.activites),choix:ACTIVITES.map(v=>({v,libelle:tr(L['activite.'+v])}))},
      niveaux:{question:tr(L.niveau),choix:[{v:'',libelle:tr(L.sansNiveau)},...NIVEAUX.map(v=>({v,libelle:tr(L['niveau.'+v])}))]},
      origines:{question:tr(L.origine),choix:ORIGINES.map(v=>({v,libelle:tr(L['origine.'+v])}))},
      description:{libelle:tr(L.description),placeholder:tr(L.descriptionPlaceholder),min:DESCRIPTION_MIN,max:DESCRIPTION_MAX},
      position:{bouton:tr(L.position),aide:tr(L.positionAide),enCours:tr(L.positionEnCours),ok:tr(L.positionOk),retirer:tr(L.positionRetirer),echec:tr(L.positionEchec)},
      regles:tr(L.regles),envoyer:tr(L.envoyer),envoi:tr(L.envoi),miennes:tr(L.miennes),
      merci:{titre:tr(L.merciTitre),texte:tr(L.merciTexte)}};
  }
  function vueProche(p,o){
    const tr=C.traducteur(o);
    return {titre:tr(L.procheTitre,p.nom),texte:tr(L.procheTexte),voir:tr(L.voirFiche),envoyer:tr(L.envoyerQuandMeme)};
  }
  const libelle=(cle,o)=>Object.hasOwn(L,cle)?C.traducteur(o)(L[cle]):cle;
  const textes=()=>[...new Set([...Object.values(L),...Object.values(MESSAGES)])];

  return {NOM_MIN,NOM_MAX,PAYS_MAX,LIEU_MAX,DESCRIPTION_MIN,DESCRIPTION_MAX,DECIMALES,ACTIVITES,NIVEAUX,ORIGINES,ETATS,MOTIFS,MESSAGES,TEXTES:L,
    nouvelId:rb=>C.nouvelId('n',rb),arrondi,
    lireEtat,lireEnvoi,lireProche,lireMiennes,etatAffiche,corpsProposition,corpsRetirer,messageErreur,champRefuse,issue,formulaire,vueProche,libelle,textes};
});
