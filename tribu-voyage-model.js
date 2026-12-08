/* Ocean Buddy : « Tribu de voyage partagée », modèle PUR (aucun accès au DOM ni au réseau).
   Contrat du serveur : server/ob-api/TRIBU-CONTRAT.md, partie C (routes /api/v1/tribus…). Socle : community-model.js.
   Conception : Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md, section 7 (tribu de voyage, 2 à 8 amis, lien signé).
   Règles tenues ici, vérifiées par tests/tribu-voyage-model.test.js :
   - FERMÉ par défaut : toute réponse qui ne dit pas exactement ouvert:true (ou un serveur injoignable) donne
     { ouvert:false } ; jamais une liste vide présentée comme réelle ;
   - entre membres, seuls le surnom, le rôle et l'empreinte « m » propre à la tribu : aucun pseudo public, aucun compte ;
   - le lien d'invitation est lu dans le FRAGMENT (#i=…), jamais dans l'adresse envoyée au serveur ; sa signature est
     vérifiée par le serveur seul ;
   - sac commun : les objets de « Dans ton sac » (field-guide.js : SAC, SAC_ALL, SAC_LABEL, mêmes clés et mêmes mots,
     contrôlés par test), plus les objets écrits à la main ;
   - J-x commun : AttenteModel (attente-model.js), sur les dates arrêtées par le créateur ; sans date, aucun compte à rebours. */
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const C=node?require('./community-model.js'):root.OceanCommunityModel;
  const A=node?require('./attente-model.js'):root.AttenteModel;
  const api=factory(C,A);
  if(node)module.exports=api;else root.OceanTribuVoyageModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(C,A)=>{
  'use strict';
  const {isObj,entier}=C;
  const MEMBRES_MAX=8,SPOTS_MAX=20,SAC_MAX=60,DISPOS_MAX=3,DATES_COMMUNES_MAX=3,INVITATION_JOURS_MAX=7,INVITATION_JOURS_DEFAUT=3,
    PLACES_MAX=7,NOM_MAX=40,SURNOM_MAX=20,LIBELLE_MAX=40,QUANTITE_MAX=20,TRIBUS_MAX=20,PEPITES_MAX=200,PRECISION_MAX=300;
  const ROLES=['createur','membre'];
  const ACTIONS_SAC=['ajouter','prendre','lacher','cocher','decocher','retirer'];
  const MOTIFS=['insulte','perso','pub','autre'];
  const LIEN_BASE='https://oceanbuddy.app/tribu/#i=';
  const CLE=/^[a-z0-9][a-z0-9_-]{0,39}$/; /* la règle du serveur (CLE_SAC_RE de src/tribus.js) */
  const JETON=/^v1\.(i_[a-z0-9]{16,32})\.(\d{9,11})\.[A-Za-z0-9_-]{43}$/;

  /* « Dans ton sac » : copie exacte des tables de field-guide.js (fichier de rendu, non chargé hors de l'app). Le test
     tests/tribu-voyage-model.test.js lit field-guide.js et vérifie que les clés, l'ordre et les mots sont les mêmes. */
  const SAC={surf:['planche','leash','combinaison'],bodyboard:['bodyboard','palmes','leash'],plongee:['plongee'],snorkeling:['masque','tuba','palmes'],
    paddle:['paddle','pagaie','gilet'],kayak:['kayak','pagaie','gilet'],baignade:['maillot','serviette'],kitesurf:['aile','lignes','securite'],windsurf:['planche','greement']};
  const SAC_ALL=['gourde','creme'];
  const SAC_LABEL={planche:'Planche',leash:'Leash',combinaison:'Combinaison',bodyboard:'Bodyboard',palmes:'Palmes',plongee:'Matériel de plongée',masque:'Masque',tuba:'Tuba',
    paddle:'Paddle',pagaie:'Pagaie',gilet:'Aide à la flottabilité',kayak:'Kayak',maillot:'Maillot',serviette:'Serviette',aile:'Aile',lignes:'Lignes',securite:'Systèmes de sécurité',greement:'Gréement',gourde:'Gourde',creme:'Protection solaire'};
  const SAC_CLES=Object.keys(SAC_LABEL);
  /* Même règle que OceanFieldGuide.sacItems(act). */
  const sacItems=act=>[...(SAC[act]||[]),...SAC_ALL];

  /* ---------- textes (le français est la clé de window.obT) ---------- */
  const L={
    titre:'Tribu de voyage',createur:'Créateur',membre:'Membre',moi:'Moi',ancien:'Ancien membre',
    'jx.jour_j':'Jour J','jx.pendant':'C’est parti','jx.fini':'Voyage terminé','jx.sans_date':'Dates à choisir',
    pour:'Ça me tente',contre:'Pas pour moi',datesCommunes:'Dates communes','datesCommunes.ligne':'{0} membres libres sur {1}',
    sac:'Sac commun',jeLApporte:'Je l’apporte',apportePar:'Apporté par {0}',personne:'Personne ne l’apporte encore',
    sacProgression:'{0} sur {1} prêts',
    'vide.spots':'Ajoutez les spots qui vous tentent, puis votez.','vide.sac':'Le sac commun est vide. Ajoute ce que tu apportes.',
    'vide.dispos':'Indique tes dates libres : les dates communes apparaîtront ici.',
    'vide.tribus':'Organise un voyage avec tes amis : spots, dates et sac commun.',
    creer:'Créer une tribu',inviter:'Inviter',rejoindre:'Rejoindre la tribu',quitter:'Quitter la tribu',exclure:'Retirer de la tribu',
    supprimer:'Supprimer la tribu',versVoyage:'Mettre dans mon voyage',
    apercu:'{0} · {1} membres',lienExpire:'Ce lien a expiré.',lienDuree:'Valable {0} jours',
    surnomAide:'Ton surnom dans cette tribu (les autres ne voient pas ton pseudo).',
    'signal.insulte':'Insulte ou harcèlement','signal.perso':'Donnée personnelle','signal.pub':'Pub ou spam','signal.autre':'Autre'
  };
  const MESSAGES={
    surnom_refuse:'Ce surnom n’est pas accepté.',
    lien_invalide:'Ce lien d’invitation n’est pas valide.',
    lien_expire:'Ce lien d’invitation a expiré. Demande-en un nouveau.',
    lien_revoque:'Ce lien d’invitation n’est plus actif.',
    role_requis:'Seul le créateur de la tribu peut faire ça.',
    introuvable:'Cette tribu n’est plus disponible.',
    tribu_fermee:'Cette tribu a été fermée par la modération.',
    tribu_complete:'Cette tribu est complète : 8 membres au plus.',
    deja_membre:'Tu fais déjà partie de cette tribu.',
    spots_complets:'La tribu a déjà 20 spots.',
    sac_complet:'Le sac commun est plein : 60 objets au plus.',
    tribus_max:'Tu fais déjà partie de 20 tribus.',
    spot_inconnu:'Ce spot n’est pas dans le catalogue.',
    dates_invalides:'Choisis des dates valides : la fin suit le début.'
  };
  const FERMES=['tribus_fermees'],PLEINS=['tribus_pleines'];

  /* ---------- lecture des réponses du serveur ---------- */
  function lireEtat(d){
    if(!isObj(d)||d.ouvert!==true)return {ouvert:false};
    const borne=(v,max)=>entier(v,1,max)||max;
    return {ouvert:true,membresMax:borne(d.membresMax,MEMBRES_MAX),spotsMax:borne(d.spotsMax,SPOTS_MAX),sacMax:borne(d.sacMax,SAC_MAX),
      invitationJoursMax:borne(d.invitationJoursMax,INVITATION_JOURS_MAX)};
  }
  const date=v=>C.jourValide(v)?v:null;
  /* Dates arrêtées : une fin avant le début ne compte pas. */
  function plage(debut,fin){const d=date(debut),f=date(fin);return {debut:d,fin:d&&f&&f<d?null:f};}
  /* GET /tribus : {ouvert, tribus:[{id, nom, membres, role, debut, fin, rev}], fermees:[id]} (fermees : tribus fermées par
     la modération ces 30 derniers jours, dont la personne était membre ; l'id seul). */
  function lireListe(data){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    const vus=new Set(),tribus=[];
    for(const t of Array.isArray(data.tribus)?data.tribus:[]){
      if(!isObj(t)||!C.idValide('t',t.id)||vus.has(t.id))continue;
      const nom=C.texteRecu(t.nom,1,NOM_MAX);if(!nom)continue;
      vus.add(t.id);
      tribus.push({id:t.id,nom,membres:entier(t.membres,1,MEMBRES_MAX)||1,role:ROLES.includes(t.role)?t.role:'membre',...plage(t.debut,t.fin),rev:entier(t.rev)||0});
    }
    const fermees=[...new Set((Array.isArray(data.fermees)?data.fermees:[]).filter(x=>C.idValide('t',x)&&!vus.has(x)))].slice(0,TRIBUS_MAX);
    return {ouvert:true,tribus:tribus.slice(0,TRIBUS_MAX),fermees};
  }
  /* Une tribu (GET, PUT /tribus/une, POST /tribus, /rejoindre, /spots, /exclure) : la forme du contrat § C.2, contrôlée
     champ par champ. Accepte {tribu:{…}} ou l'objet lui-même. null si elle n'a pas la bonne forme. */
  function lireTribu(d){
    const t=isObj(d)&&isObj(d.tribu)?d.tribu:d;
    if(!isObj(t)||!C.idValide('t',t.id))return null;
    const nom=C.texteRecu(t.nom,1,NOM_MAX);if(!nom)return null;
    const membres=[],ms=new Set();
    for(const m of Array.isArray(t.membres)?t.membres:[]){
      if(!isObj(m)||!C.hValide(m.m)||ms.has(m.m))continue;
      const surnom=C.texteRecu(m.surnom,1,SURNOM_MAX);if(!surnom)continue;
      ms.add(m.m);membres.push({m:m.m,surnom,role:ROLES.includes(m.role)?m.role:'membre',moi:m.moi===true});
    }
    if(!membres.length||membres.length>MEMBRES_MAX)return null;
    const spots=[],ss=new Set();
    for(const s of Array.isArray(t.spots)?t.spots:[]){
      if(!isObj(s)||!C.spotValide(s.spot)||ss.has(s.spot))continue;
      ss.add(s.spot);
      spots.push({spot:s.spot,pour:entier(s.pour,0,MEMBRES_MAX)||0,contre:entier(s.contre,0,MEMBRES_MAX)||0,
        monVote:[1,-1].includes(s.monVote)?s.monVote:0,ajoutePar:ms.has(s.ajoutePar)?s.ajoutePar:null});
    }
    const dispos=(Array.isArray(t.dispos)?t.dispos:[]).filter(x=>isObj(x)&&ms.has(x.m)&&date(x.debut)&&date(x.fin)&&x.fin>=x.debut)
      .map(x=>({m:x.m,debut:x.debut,fin:x.fin})).slice(0,MEMBRES_MAX*DISPOS_MAX);
    const sac=[],os=new Set();
    for(const o of Array.isArray(t.sac)?t.sac:[]){
      if(!isObj(o)||!C.idValide('o',o.id)||os.has(o.id))continue;
      /* Clé inconnue de field-guide.js mais bien formée (l'exemple du contrat dit « wax ») : gardée, jamais traduite. */
      const cle=typeof o.cle==='string'&&CLE.test(o.cle)?o.cle:null,libelle=C.texteRecu(o.libelle,1,LIBELLE_MAX);
      if(!cle&&!libelle)continue;
      os.add(o.id);
      sac.push({id:o.id,cle,libelle:cle&&SAC_CLES.includes(cle)?null:libelle,quantite:entier(o.quantite,1,QUANTITE_MAX)||1,prisPar:ms.has(o.prisPar)?o.prisPar:null,coche:o.coche===true,
        ajoutePar:ms.has(o.ajoutePar)?o.ajoutePar:null});
    }
    return {id:t.id,nom,...plage(t.debut,t.fin),role:ROLES.includes(t.role)?t.role:'membre',membres,spots:spots.slice(0,SPOTS_MAX),dispos,
      datesCommunes:lireDatesCommunes(t),sac:sac.slice(0,SAC_MAX),
      pepites:[...new Set((Array.isArray(t.pepites)?t.pepites:[]).filter(g=>C.idValide('g',g)))].slice(0,PEPITES_MAX),rev:entier(t.rev)||0};
  }
  /* datesCommunes (dans une tribu, ou réponse de POST /tribus/dispos) : 3 plages au plus, calculées par le serveur. */
  function lireDatesCommunes(d){
    const l=isObj(d)&&Array.isArray(d.datesCommunes)?d.datesCommunes:[];
    return l.filter(x=>isObj(x)&&date(x.debut)&&date(x.fin)&&x.fin>=x.debut&&entier(x.membres,1,MEMBRES_MAX))
      .map(x=>({debut:x.debut,fin:x.fin,membres:x.membres})).slice(0,DATES_COMMUNES_MAX);
  }
  /* Tribus à relire : celles dont « rev » a changé, ou nouvelles. */
  function aRelire(avant,apres){
    const r=new Map((avant&&Array.isArray(avant.tribus)?avant.tribus:[]).map(t=>[t.id,t.rev]));
    return (apres&&Array.isArray(apres.tribus)?apres.tribus:[]).filter(t=>r.get(t.id)!==t.rev).map(t=>t.id);
  }
  const moi=t=>t&&Array.isArray(t.membres)?t.membres.find(m=>m.moi)||null:null;
  const estCreateur=t=>!!t&&t.role==='createur';
  const surnomDe=(t,m,o)=>{const x=t&&Array.isArray(t.membres)?t.membres.find(y=>y.m===m):null;return x?x.surnom:C.traducteur(o)(L.ancien);};

  /* ---------- votes ---------- */
  /* Vote local en attendant le serveur (copie) : pouce 1, -1 ou 0 (retirer). */
  function voter(t,spot,pouce){
    if(!t||![1,-1,0].includes(pouce))return t;
    return {...t,spots:t.spots.map(s=>{
      if(s.spot!==spot)return s;
      let pour=s.pour-(s.monVote===1?1:0),contre=s.contre-(s.monVote===-1?1:0);
      if(pouce===1)pour++;if(pouce===-1)contre++;
      return {...s,pour:Math.max(0,pour),contre:Math.max(0,contre),monVote:pouce};
    })};
  }
  /* Réponse de POST /tribus/votes : {spot, pour, contre, monVote}. */
  function appliquerVote(t,d){
    if(!t||!isObj(d)||!C.spotValide(d.spot))return t;
    const pour=entier(d.pour,0,MEMBRES_MAX),contre=entier(d.contre,0,MEMBRES_MAX);if(pour===null||contre===null)return t;
    return {...t,spots:t.spots.map(s=>s.spot===d.spot?{...s,pour,contre,monVote:[1,-1].includes(d.monVote)?d.monVote:0}:s)};
  }
  /* Spots par pouces (pour − contre), puis par « pour », puis dans l'ordre d'ajout. */
  function classerSpots(t){
    const l=t&&Array.isArray(t.spots)?t.spots:[];
    return l.map((s,i)=>[s,i]).sort((a,b)=>((b[0].pour-b[0].contre)-(a[0].pour-a[0].contre))||(b[0].pour-a[0].pour)||(a[1]-b[1])).map(x=>x[0]);
  }

  /* ---------- sac commun ---------- */
  /* Suggestions : les objets de « Dans ton sac » pour les sports des spots envisagés, moins ceux déjà dans le sac. */
  function sacSuggestions(activites,t,o){
    const tr=C.traducteur(o),deja=new Set((t&&Array.isArray(t.sac)?t.sac:[]).map(x=>x.cle).filter(Boolean));
    const cles=[];
    for(const a of Array.isArray(activites)?activites:[])for(const k of sacItems(a))if(!cles.includes(k))cles.push(k);
    if(!cles.length)cles.push(...SAC_ALL);
    return cles.filter(k=>!deja.has(k)).map(k=>({cle:k,libelle:tr(SAC_LABEL[k])}));
  }
  /* Objets du sac prêts à afficher (copie). */
  function objetsSac(t,o){
    const tr=C.traducteur(o),m=moi(t);
    /* peutRetirer : la règle du serveur (celui qui l'a ajouté, ou le créateur) ; sinon 403 role_requis. */
    return (t&&Array.isArray(t.sac)?t.sac:[]).map(x=>({...x,nom:x.cle&&SAC_CLES.includes(x.cle)?tr(SAC_LABEL[x.cle]):x.libelle||x.cle,
      apporte:x.prisPar?tr(L.apportePar,surnomDe(t,x.prisPar,o)):tr(L.personne),parMoi:!!m&&x.prisPar===m.m,
      peutRetirer:estCreateur(t)||(!!m&&x.ajoutePar===m.m)}));
  }
  function progressionSac(t){
    const l=t&&Array.isArray(t.sac)?t.sac:[];
    return {total:l.length,coches:l.filter(x=>x.coche).length,pris:l.filter(x=>x.prisPar).length};
  }
  /* Corps de POST /tribus/sac. */
  function corpsSac(action,{tribu,id,cle,libelle,quantite}={}){
    if(!C.idValide('t',tribu)||!ACTIONS_SAC.includes(action))return {ok:false,erreur:'champ_invalide'};
    if(action!=='ajouter')return C.idValide('o',id)?{ok:true,corps:{tribu,action,id}}:{ok:false,erreur:'champ_invalide'};
    const q=quantite===undefined?1:entier(quantite,1,QUANTITE_MAX);if(q===null)return {ok:false,erreur:'champ_invalide'};
    if(SAC_CLES.includes(cle))return {ok:true,corps:{tribu,action,cle,quantite:q}};
    const t=C.verifierTexte(libelle,{min:1,max:LIBELLE_MAX});if(!t.ok)return {ok:false,erreur:'texte_refuse',raison:t.raison};
    return {ok:true,corps:{tribu,action,libelle:t.texte,quantite:q}};
  }
  /* Réponse de POST /tribus/sac : {sac}, appliquée à la tribu (copie). */
  function appliquerSac(t,d){
    if(!t||!isObj(d)||!Array.isArray(d.sac))return t;
    const x=lireTribu({...t,sac:d.sac});return x?{...t,sac:x.sac}:t;
  }

  /* ---------- dates ---------- */
  /* Corps de POST /tribus/dispos : 0 à 3 plages, la fin suit le début (remplace les miennes). */
  function corpsDispos(tribu,dispos){
    if(!C.idValide('t',tribu)||!Array.isArray(dispos)||dispos.length>DISPOS_MAX)return {ok:false,erreur:'champ_invalide'};
    const l=[];
    for(const d of dispos){if(!isObj(d)||!date(d.debut)||!date(d.fin)||d.fin<d.debut)return {ok:false,erreur:'dates_invalides'};l.push({debut:d.debut,fin:d.fin});}
    return {ok:true,corps:{tribu,dispos:l}};
  }
  /* Compte à rebours commun (J-x) sur les dates arrêtées. Le spot du départ est le mieux voté (AttenteModel.prochainDepart).
     etat : sans_date, avant (jours ≥ 1), jour_j, pendant, fini. « J-x » s'écrit comme partout dans l'app (trips.js), sans traduction. */
  function compteARebours(t,maintenant,o){
    const tr=C.traducteur(o);
    const sortie=(etat,extra={})=>({etat,libelle:etat==='avant'?'J-'+extra.jours:tr(L['jx.'+etat]),...extra});
    if(!t||!date(t.debut)||!A)return sortie('sans_date');
    const jour=A.aujourdhui(maintenant);if(!jour)return sortie('sans_date');
    if(date(t.fin)&&jour>t.fin)return sortie('fini');
    if(jour>t.debut)return sortie('pendant');
    const top=classerSpots(t)[0]||null;
    const voyage={id:t.id,name:t.nom,start:t.debut,end:t.fin||'',steps:top?[{spotId:top.spot,date:''}]:[]};
    const dep=top?A.prochainDepart([voyage],maintenant):null;
    const jours=dep?dep.jours:Math.round((Date.parse(t.debut+'T12:00:00Z')-Date.parse(jour+'T12:00:00Z'))/864e5);
    return jours===0?sortie('jour_j',{jours:0,date:t.debut,spotId:top?top.spot:null}):sortie('avant',{jours,date:t.debut,spotId:top?top.spot:null});
  }
  /* Ligne du moment (saison, sac, salutation à J-3, météo la veille) : AttenteModel.ligneDuMoment, rien d'inventé. */
  function ligneDuMoment(t,spot,sources,maintenant){
    const j=compteARebours(t,maintenant);
    if(!A||!['avant','jour_j'].includes(j.etat)||!isObj(spot)||spot.id!==j.spotId)return null;
    return A.ligneDuMoment(j.jours,spot,{...(isObj(sources)?sources:{}),date:t.debut});
  }
  /* « Mettre dans mon voyage » : champs pour TripModel.create(fields, spotIds) ; le voyage local reste propre à chacun. */
  function versVoyage(t){
    if(!t)return null;
    return {fields:{name:t.nom,start:t.debut||'',end:t.fin||''},spotIds:classerSpots(t).map(s=>s.spot)};
  }

  /* ---------- invitations ---------- */
  /* Jeton lu dans le fragment d'une adresse (…/tribu/#i=<jeton>), ou jeton seul. null s'il est mal formé. */
  function jetonDepuisLien(v){
    if(typeof v!=='string'||v.length>400)return null;
    let s=v.trim();
    const h=s.indexOf('#');
    if(h>=0){
      const frag=s.slice(h+1);let j=null;
      for(const part of frag.split('&'))if(part.startsWith('i='))j=part.slice(2);
      s=j===null?'':j;
      try{s=decodeURIComponent(s);}catch(_){return null;}
    }
    return JETON.test(s)?s:null;
  }
  /* Expiration lue dans le jeton (la vraie vérification est celle du serveur). */
  function jetonExpire(jeton,maintenantMs){
    const m=typeof jeton==='string'?JETON.exec(jeton):null;if(!m)return true;
    const now=Number.isFinite(maintenantMs)?maintenantMs:Date.now();
    return Number(m[2])*1000<=now;
  }
  /* places : facultatif (le serveur prend alors les places libres). libres : places libres de la tribu (8 − membres), si
     on la connaît : au-delà, le serveur répondrait 409 tribu_complete. */
  function corpsInvitation({tribu,jours,places,libres}={}){
    const j=jours===undefined?INVITATION_JOURS_DEFAUT:entier(jours,1,INVITATION_JOURS_MAX),p=places===undefined?undefined:entier(places,1,PLACES_MAX);
    if(!C.idValide('t',tribu)||j===null||p===null)return {ok:false,erreur:'champ_invalide'};
    const l=libres===undefined?null:entier(libres,0,PLACES_MAX);
    if(l!==null&&(l<1||(p!==undefined&&p>l)))return {ok:false,erreur:'tribu_complete'};
    return {ok:true,corps:p===undefined?{tribu,jours:j}:{tribu,jours:j,places:p}};
  }
  /* Réponse de POST /tribus/invitations : {id, lien, expireLe, places}. Le lien doit être celui du contrat. */
  function lireInvitation(d){
    if(!isObj(d)||!C.idValide('i',d.id)||typeof d.lien!=='string'||!d.lien.startsWith(LIEN_BASE))return null;
    const jeton=jetonDepuisLien(d.lien);if(!jeton||JETON.exec(jeton)[1]!==d.id)return null;
    return {id:d.id,lien:d.lien,jeton,expireLe:entier(d.expireLe,1,4102444800000),places:entier(d.places,1,PLACES_MAX)||1};
  }
  function lireInvitations(d){
    if(!isObj(d)||!Array.isArray(d.invitations))return [];
    return d.invitations.filter(x=>isObj(x)&&C.idValide('i',x.id)).map(x=>({id:x.id,expireLe:entier(x.expireLe,1,4102444800000),
      places:entier(x.places,1,PLACES_MAX)||1,utilisees:entier(x.utilisees,0,PLACES_MAX)||0,revoquee:x.revoquee===true}));
  }
  /* Réponse de POST /tribus/apercu : le nom et le nombre de membres, rien d'autre avant d'entrer. */
  function lireApercu(d,o){
    if(!isObj(d))return null;
    const nom=C.texteRecu(d.nom,1,NOM_MAX),membres=entier(d.membres,1,MEMBRES_MAX);if(!nom||membres===null)return null;
    return {nom,membres,places:entier(d.places,0,PLACES_MAX),ligne:C.traducteur(o)(L.apercu,nom,membres)};
  }

  /* ---------- corps des autres envois ---------- */
  function corpsCreation({id,nom,surnom}={}){
    if(!C.idValide('t',id))return {ok:false,erreur:'champ_invalide'};
    const n=C.verifierTexte(nom,{min:1,max:NOM_MAX});if(!n.ok)return {ok:false,erreur:'texte_refuse',raison:n.raison};
    const s=C.verifierTexte(surnom,{min:1,max:SURNOM_MAX});if(!s.ok)return {ok:false,erreur:'surnom_refuse',raison:s.raison};
    return {ok:true,corps:{id,nom:n.texte,surnom:s.texte}};
  }
  /* PUT /tribus/une : le nom par tout membre, les dates par le créateur seul. */
  function corpsModification(t,{nom,debut,fin}={}){
    if(!t||!C.idValide('t',t.id))return {ok:false,erreur:'champ_invalide'};
    const corps={};
    if(nom!==undefined){const n=C.verifierTexte(nom,{min:1,max:NOM_MAX});if(!n.ok)return {ok:false,erreur:'texte_refuse',raison:n.raison};corps.nom=n.texte;}
    if(debut!==undefined||fin!==undefined){
      if(!estCreateur(t))return {ok:false,erreur:'role_requis'};
      const d=debut==null?null:date(debut),f=fin==null?null:date(fin);
      if((debut!=null&&!d)||(fin!=null&&!f)||(d&&f&&f<d))return {ok:false,erreur:'dates_invalides'};
      corps.debut=d;corps.fin=f;
    }
    return Object.keys(corps).length?{ok:true,id:t.id,corps}:{ok:false,erreur:'champ_invalide'};
  }
  function corpsRejoindre(jeton,surnom){
    if(!jetonDepuisLien(jeton))return {ok:false,erreur:'lien_invalide'};
    const s=C.verifierTexte(surnom,{min:1,max:SURNOM_MAX});if(!s.ok)return {ok:false,erreur:'surnom_refuse',raison:s.raison};
    return {ok:true,corps:{jeton,surnom:s.texte}};
  }
  const corpsApercu=jeton=>jetonDepuisLien(jeton)?{ok:true,corps:{jeton}}:{ok:false,erreur:'lien_invalide'};
  function corpsSpot(tribu,spot,retirer){
    if(!C.idValide('t',tribu)||!C.spotValide(spot))return {ok:false,erreur:'champ_invalide'};
    return {ok:true,corps:retirer===true?{tribu,spot,retirer:true}:{tribu,spot}};
  }
  const corpsVote=(tribu,spot,pouce)=>C.idValide('t',tribu)&&C.spotValide(spot)&&[1,-1,0].includes(pouce)?{ok:true,corps:{tribu,spot,pouce}}:{ok:false,erreur:'champ_invalide'};
  const corpsQuitter=tribu=>C.idValide('t',tribu)?{ok:true,corps:{tribu}}:{ok:false,erreur:'champ_invalide'};
  const corpsExclure=(t,m)=>!t||!C.idValide('t',t.id)||!C.hValide(m)?{ok:false,erreur:'champ_invalide'}:!estCreateur(t)?{ok:false,erreur:'role_requis'}:{ok:true,corps:{tribu:t.id,membre:m}};
  const corpsRevoquer=invitation=>C.idValide('i',invitation)?{ok:true,corps:{invitation}}:{ok:false,erreur:'champ_invalide'};
  function corpsSignalement(tribu,motif,precision){
    if(!C.idValide('t',tribu)||!MOTIFS.includes(motif))return {ok:false,erreur:'champ_invalide'};
    const p=C.nettoyer(precision).slice(0,PRECISION_MAX);
    return {ok:true,corps:p?{tribu,motif,precision:p}:{tribu,motif}};
  }
  function issue(status,body,o={}){return C.issue(status,body,{...o,messages:MESSAGES,fermes:FERMES,pleins:PLEINS});}

  /* ---------- vue ---------- */
  /* La tribu telle qu'elle s'affiche. Sections vides : une invitation, jamais « 0 ». */
  function vue(t,o={}){
    const tr=C.traducteur(o);
    if(!t)return {etat:'introuvable',message:tr(MESSAGES.introuvable)};
    const m=moi(t);
    return {etat:'tribu',id:t.id,nom:t.nom,createur:estCreateur(t),
      membres:t.membres.map(x=>({...x,libelle:x.role==='createur'?tr(L.createur):tr(L.membre)})),
      jx:compteARebours(t,o.maintenant,o),
      spots:classerSpots(t),videSpots:t.spots.length?null:tr(L['vide.spots']),
      datesCommunes:t.datesCommunes.map(d=>({...d,ligne:tr(L['datesCommunes.ligne'],d.membres,t.membres.length)})),
      videDispos:t.dispos.length?null:tr(L['vide.dispos']),mesDispos:m?t.dispos.filter(d=>d.m===m.m):[],
      sac:objetsSac(t,o),sacProgression:tr(L.sacProgression,progressionSac(t).coches,t.sac.length),videSac:t.sac.length?null:tr(L['vide.sac']),
      pepites:t.pepites.slice()};
  }
  function vueListe(lect,o={}){
    const tr=C.traducteur(o);
    if(!lect||lect.ouvert!==true)return {etat:'ferme'};
    const fermees=(Array.isArray(lect.fermees)?lect.fermees:[]).map(id=>({id,message:tr(MESSAGES.tribu_fermee)}));
    if(!lect.tribus.length)return {etat:'vide',invitation:{texte:tr(L['vide.tribus']),bouton:tr(L.creer)},fermees};
    return {etat:'plein',titre:tr(L.titre),tribus:lect.tribus.map(t=>({...t,jx:compteARebours(t,o.maintenant,o)})),bouton:tr(L.creer),fermees};
  }
  /* GET /tribus/une → 410 tribu_fermee : la tribu a été fermée par la modération (ses anciens membres seulement, 30 jours). */
  const vueFermee=o=>({etat:'fermee',message:C.traducteur(o)(MESSAGES.tribu_fermee)});
  const libelle=(cle,o)=>Object.hasOwn(L,cle)?C.traducteur(o)(L[cle]):cle;
  const textes=()=>[...new Set([...Object.values(L),...Object.values(MESSAGES),...Object.values(SAC_LABEL)])];

  return {MEMBRES_MAX,SPOTS_MAX,SAC_MAX,DISPOS_MAX,INVITATION_JOURS_MAX,INVITATION_JOURS_DEFAUT,PLACES_MAX,NOM_MAX,SURNOM_MAX,LIBELLE_MAX,QUANTITE_MAX,
    ROLES,ACTIONS_SAC,MOTIFS,LIEN_BASE,SAC,SAC_ALL,SAC_LABEL,MESSAGES,TEXTES:L,
    nouvelId:rb=>C.nouvelId('t',rb),
    lireEtat,lireListe,lireTribu,lireDatesCommunes,aRelire,moi,estCreateur,surnomDe,
    voter,appliquerVote,classerSpots,sacItems,sacSuggestions,objetsSac,progressionSac,corpsSac,appliquerSac,
    corpsDispos,compteARebours,ligneDuMoment,versVoyage,
    jetonDepuisLien,jetonExpire,corpsInvitation,lireInvitation,lireInvitations,lireApercu,
    corpsCreation,corpsModification,corpsRejoindre,corpsApercu,corpsSpot,corpsVote,corpsQuitter,corpsExclure,corpsRevoquer,corpsSignalement,
    issue,vue,vueListe,vueFermee,libelle,textes};
});
