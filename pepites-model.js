/* Ocean Buddy : « Pépites et spots secrets », modèle PUR (aucun accès au DOM ni au réseau).
   Contrat du serveur : server/ob-api/TRIBU-CONTRAT.md, partie B (routes /api/v1/pepites…). Socle : community-model.js.
   Conception : Ocean-Buddy-orga-docs/ecosysteme/VIS-LE-AVANT.md, section 6, et risques 5, 6 et 7.
   Règles tenues ici, vérifiées par tests/pepites-model.test.js :
   - FERMÉ par défaut : toute réponse qui ne dit pas exactement ouvert:true (ou un serveur injoignable) donne
     { ouvert:false } ; jamais une liste vide présentée comme réelle ;
   - la POSITION EXACTE n'entre jamais dans une liste ni dans une vignette : les lectures publiques recopient champ par
     champ et ne lisent ni lat, ni lon, ni position. Seul lirePosition (GET /pepites/position) la rend, à la demande ;
   - un secret se dessine comme un CERCLE (zone floue de 3 à 5 km, centre sur la grille de 0,01°), jamais comme un point ;
     une zone hors grille ou hors bornes est refusée, avec le secret ;
   - une pépite publique n'a qu'une distance au spot (« 4 km »), jamais un point sur une carte ;
   - sécurité affichée sur tout secret : niveau minimum, « Pas de surveillance connue. Jamais seul. », bandeau de prudence
     non fermable si le niveau minimum dépasse celui du membre ;
   - relecture humaine : une pépite déposée est « En relecture » ; la rendre plus visible la repasse en relecture ;
   - la visibilité (Public, Ma tribu, Moi seul) est rappelée avant chaque dépôt. */
(function(root,factory){
  const C=typeof module==='object'&&module.exports?require('./community-model.js'):root.OceanCommunityModel;
  const api=factory(C);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanPepitesModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(C)=>{
  'use strict';
  const {isObj,entier}=C;
  const TYPES=['pepite','secret'];
  const CATEGORIES=['manger','se_changer','coucher_soleil','avec_enfants','abri_vent','reparer'];
  const AMBIANCES=['sauvage','calme','vagues','fonds','famille'];
  const ACTIVITES=['surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle'];
  const NIVEAUX=['debutant','intermediaire','expert'];
  const DANGERS=['courant_fort','baine','rochers','oursins','meduses','bateaux','vent_rafaleux','acces_difficile','maree'];
  const VISIBILITES=['moi','tribu','public'];
  const STATUTS=['en_attente','publiee','discrete','refusee','masquee'];
  const ACCES=['aucun','demande','accepte','tribu','auteur'];
  const ACCES_EMPLACEMENT=['accepte','tribu','auteur'];
  const POURQUOI=['compte','pseudo','retours','niveau','refusee','deja'];
  const MOTIFS=['danger','faux','insulte','perso','pub','local','autre'];
  const MOTIFS_REFUS=['zone_sensible','local','photo_personne','photo_qualite','perso','insulte','pub','hors_sujet','autre','delai'];
  const DEMANDE_ETATS=['attente','acceptee','refusee','retiree','expiree'];
  const PHOTO_ETATS=['envoi','attente','validee','refusee'];
  const TYPES_PHOTO=['image/jpeg','image/png','image/webp'];
  const TEXTE_MIN=3,TEXTE_MAX=90,DISTANCE_MAX_KM=30,PHOTO_MAX_OCTETS=2097152,DEMANDE_MIN_RETOURS=3,GARDIEN_MIN=5,ZONE_MIN=3000,ZONE_MAX=5000,TRIBUS_MAX=20,PRECISION_MAX=300;
  const PHOTO_URL=/^\/api\/v1\/pepites\/photo\?id=(p_[a-z0-9]{16,32})$/;

  /* ---------- textes (le français est la clé de window.obT) ---------- */
  const L={
    pepites:'Pépites du coin',secrets:'Spots secrets',secretTitre:'Spot secret dans le coin',
    'cat.manger':'Manger','cat.se_changer':'Se changer','cat.coucher_soleil':'Coucher de soleil','cat.avec_enfants':'Avec enfants',
    'cat.abri_vent':'Abri si ça souffle','cat.reparer':'Réparer son matériel',
    'amb.sauvage':'Sauvage','amb.calme':'Calme','amb.vagues':'Belles vagues','amb.fonds':'Beaux fonds','amb.famille':'En famille',
    'act.surf':'Surf','act.bodyboard':'Bodyboard','act.windsurf':'Windsurf','act.kitesurf':'Kitesurf','act.plongee':'Plongée',
    'act.snorkeling':'Snorkeling','act.baignade':'Baignade','act.kayak':'Kayak','act.paddle':'Paddle',
    'niv.debutant':'Débutant','niv.intermediaire':'Intermédiaire','niv.expert':'Expert',
    'danger.courant_fort':'Courant fort','danger.baine':'Baïne ou courant d’arrachement','danger.rochers':'Rochers ou récif',
    'danger.oursins':'Oursins','danger.meduses':'Méduses','danger.bateaux':'Bateaux ou jet-skis','danger.vent_rafaleux':'Vent rafaleux',
    'danger.acces_difficile':'Accès difficile','danger.maree':'Marée à surveiller',
    niveauMin:'Niveau minimum : {0}',region:'Dans la région de {0}',distance:'{0} km',
    surveillance:'Pas de surveillance connue. Jamais seul.',
    prudence:'Ce spot demande un niveau {0} au minimum : au-dessus de tes repères.',
    voirEmplacement:'Voir l’emplacement',demander:'Demander à l’auteur',
    'acces.demande':'Demande envoyée. L’auteur décide seul.','acces.accepte':'L’auteur t’a ouvert l’emplacement.',
    'acces.tribu':'Partagé avec ta tribu.','acces.auteur':'Ton spot secret.',
    'pourquoi.compte':'Connecte ton compte gratuit pour demander à l’auteur.','pourquoi.pseudo':'Choisis un pseudo pour demander à l’auteur.',
    'pourquoi.retours':'Il faut 3 sessions racontées depuis au moins 7 jours pour demander à l’auteur.','pourquoi.niveau':'Ce spot demande un niveau plus élevé que le tien.',
    'pourquoi.refusee':'L’auteur a refusé ta demande.','pourquoi.deja':'Demande envoyée. L’auteur décide seul.',
    'vide.pepites':'Tu connais un coin ? Ajoute une pépite.',
    'vide.secrets':'Les spots secrets viennent des membres. Partage le tien avec ta tribu.',
    ajouterPepite:'Ajouter une pépite',gardien:'Gardien du spot',membre:'Un membre',merci:'Merci',
    'vis.public':'Public','vis.tribu':'Ma tribu','vis.moi':'Moi seul',
    'visTexte.public':'Tout le monde verra cette pépite.',
    'visTexte.publicSecret':'Tout le monde verra la photo et une zone floue de 3 à 5 km. L’emplacement exact reste privé.',
    'visTexte.tribu':'Seules les tribus choisies la verront.','visTexte.moi':'Toi seul la verras.',
    plusVisible:'Plus visible : elle repasse en relecture.',
    'statut.en_attente':'En relecture','statut.publiee':'Publiée','statut.discrete':'Discrète','statut.refusee':'Refusée','statut.masquee':'Masquée',
    'statutTexte.en_attente':'Une personne relit chaque pépite avant publication.',
    'statutTexte.discrete':'Un local a demandé la discrétion. Examen en cours.',
    'statutTexte.masquee':'Masquée après des signalements.',
    'photo.envoi':'Photo en cours d’envoi','photo.attente':'Photo en relecture','photo.refusee':'Photo refusée',
    'refus.zone_sensible':'Zone protégée : l’emplacement exact ne peut pas être publié.','refus.local':'Un local a demandé la discrétion.',
    'refus.photo_personne':'On reconnaît une personne sur la photo.','refus.photo_qualite':'La photo n’est pas assez nette.',
    'refus.perso':'Donnée personnelle','refus.insulte':'Insulte ou harcèlement','refus.pub':'Pub ou spam','refus.hors_sujet':'Hors sujet',
    'refus.autre':'Autre','refus.delai':'Pas relue à temps. Tu peux la redéposer.',
    'signal.danger':'Conseil dangereux','signal.faux':'Faux ou trompeur','signal.insulte':'Insulte ou harcèlement',
    'signal.perso':'Donnée personnelle','signal.pub':'Pub ou spam','signal.local':'Un local demande la discrétion','signal.autre':'Autre',
    local:'Je suis du coin : ce spot doit rester discret',
    'demande.attente':'En attente','demande.acceptee':'Acceptée','demande.refusee':'Refusée','demande.retiree':'Retirée','demande.expiree':'Expirée'
  };
  const MESSAGES={
    trop_loin:'Ce lieu est à plus de 30 km du spot.',
    tribu_inconnue:'Tu n’es pas membre de cette tribu.',
    propre_secret:'C’est ton propre spot secret.',
    demande_retours:'Il faut 3 sessions racontées depuis au moins 7 jours pour demander à l’auteur.',
    demande_niveau:'Ce spot demande un niveau plus élevé que le tien.',
    pseudo_requis:'Choisis un pseudo pour continuer.',
    demande_existe:'Tu as déjà fait cette demande.',
    demande_refusee_recente:'L’auteur a refusé ta demande. Tu pourras redemander dans 90 jours.',
    envoi_expire:'L’envoi de la photo a expiré. Recommence le dépôt.',
    deja_decidee:'Cette demande a déjà été traitée.',
    photo_trop_lourde:'Photo trop lourde : 2 Mo au plus.',
    photo_type:'Photo en JPEG, PNG ou WebP seulement.',
    photo_requise:'Ajoute une photo.',
    position_requise:'Place le lieu sur la carte.',
    spot_ferme:'Les pépites sont fermées sur ce spot.',
    spot_inconnu:'Ce spot n’est pas dans le catalogue.',
    file_pleine:'Beaucoup de pépites attendent la relecture. Réessaie dans quelques jours.',
    introuvable:'Cette pépite n’est plus disponible.'
  };
  const FERMES=['pepites_fermees'],PLEINS=['pepites_pleines','file_pleine','photos_pleines','demandes_pleines'];

  /* ---------- géométrie ---------- */
  const latOk=v=>typeof v==='number'&&Number.isFinite(v)&&v>=-90&&v<=90;
  const lonOk=v=>typeof v==='number'&&Number.isFinite(v)&&v>=-180&&v<=180;
  const arrondi=(v,d)=>Math.round(v*10**d)/10**d;
  /* Point {lat, lon} ou [lat, lon] (src/spots-positions.js) → {lat, lon} ou null. */
  function point(p){
    const lat=Array.isArray(p)?p[0]:isObj(p)?p.lat:null,lon=Array.isArray(p)?p[1]:isObj(p)?p.lon:null;
    return latOk(lat)&&lonOk(lon)?{lat,lon}:null;
  }
  /* Distance en km (formule de haversine, rayon moyen 6371 km). */
  function distanceKm(a,b){
    const p=point(a),q=point(b);if(!p||!q)return null;
    const r=x=>x*Math.PI/180,dLat=r(q.lat-p.lat),dLon=r(q.lon-p.lon);
    const h=Math.sin(dLat/2)**2+Math.cos(r(p.lat))*Math.cos(r(q.lat))*Math.sin(dLon/2)**2;
    return 2*6371*Math.asin(Math.min(1,Math.sqrt(h)));
  }
  /* Centre sur la grille de 0,01° (contrat § B.2) : sinon ce pourrait être le vrai point. */
  const surGrille=v=>Math.abs(v*100-Math.round(v*100))<1e-6;
  function zoneFloue(z){
    if(!isObj(z)||!latOk(z.lat)||!lonOk(z.lon)||!surGrille(z.lat)||!surGrille(z.lon))return null;
    const rayon=entier(z.rayon,ZONE_MIN,ZONE_MAX);if(rayon===null)return null;
    return {lat:arrondi(z.lat,2),lon:arrondi(z.lon,2),rayon};
  }
  function photoRecue(p){
    if(!isObj(p)||typeof p.url!=='string')return null;
    const m=PHOTO_URL.exec(p.url);if(!m||(p.id!==undefined&&p.id!==m[1]))return null;
    return {id:m[1],url:p.url};
  }

  /* ---------- lecture des réponses du serveur ---------- */
  /* GET /pepites/etat. Les bornes ne dépassent jamais celles du contrat ; l'âge ne descend jamais sous 15 ans. */
  function lireEtat(d){
    if(!isObj(d)||d.ouvert!==true)return {ouvert:false};
    return {ouvert:true,texteMax:entier(d.texteMax,1,TEXTE_MAX)||TEXTE_MAX,photoMaxOctets:entier(d.photoMaxOctets,1,PHOTO_MAX_OCTETS)||PHOTO_MAX_OCTETS,
      typesPhoto:Array.isArray(d.typesPhoto)&&d.typesPhoto.some(t=>TYPES_PHOTO.includes(t))?TYPES_PHOTO.filter(t=>d.typesPhoto.includes(t)):TYPES_PHOTO.slice(),
      ageMin:Math.max(C.AGE_MIN,entier(d.ageMin,0,99)||0),demandeMinRetours:Math.max(DEMANDE_MIN_RETOURS,entier(d.demandeMinRetours,0,99)||0),
      gardienMin:Math.max(GARDIEN_MIN,entier(d.gardienMin,0,999)||0)};
  }
  const communs=p=>{
    const auteur=C.auteurPublic(p.auteur),photo=photoRecue(p.photo),texte=C.texteRecu(p.texte,TEXTE_MIN,TEXTE_MAX);
    return auteur&&photo&&texte?{auteur,photo,texte}:null;
  };
  /* Une pépite publique : catégorie, texte, photo validée, distance au spot, auteur. Aucune position. */
  function pepitePublique(p){
    if(!isObj(p)||!C.idValide('g',p.id)||!CATEGORIES.includes(p.categorie))return null;
    const c=communs(p),distanceKm=entier(p.distanceKm,1,DISTANCE_MAX_KM);if(!c||distanceKm===null)return null;
    return {id:p.id,type:'pepite',categorie:p.categorie,texte:c.texte,distanceKm,photo:c.photo,auteur:c.auteur,
      mercis:entier(p.mercis)||0,monMerci:p.monMerci===true,tribu:p.tribu===true,mienne:p.mienne===true};
  }
  /* Un secret tel que tout le monde peut le voir : la vignette et la zone floue. Aucune position exacte. */
  function secretPublic(s){
    if(!isObj(s)||!C.idValide('g',s.id)||!AMBIANCES.includes(s.ambiance)||!ACTIVITES.includes(s.activite)||!NIVEAUX.includes(s.niveauMin))return null;
    const c=communs(s),zone=zoneFloue(s.zone);if(!c||!zone)return null;
    const region=C.texteRecu(s.region,1,80);
    const acces=ACCES.includes(s.acces)?s.acces:'aucun';
    return {id:s.id,type:'secret',ambiance:s.ambiance,activite:s.activite,niveauMin:s.niveauMin,danger:DANGERS.includes(s.danger)?s.danger:null,
      texte:c.texte,region,zone,photo:c.photo,auteur:c.auteur,mercis:entier(s.mercis)||0,acces,
      peutDemander:s.peutDemander===true&&acces==='aucun',pourquoi:POURQUOI.includes(s.pourquoi)?s.pourquoi:null,
      tribu:s.tribu===true,mienne:s.mienne===true||acces==='auteur'};
  }
  function lireGardien(g){
    if(!isObj(g)||!C.pseudoValide(g.pseudo))return null;
    const mercis=entier(g.mercis,GARDIEN_MIN);return mercis===null?null:{pseudo:g.pseudo,mercis};
  }
  const uniques=(l,f)=>{const vus=new Set(),out=[];for(const x of Array.isArray(l)?l:[]){const y=f(x);if(y&&!vus.has(y.id)){vus.add(y.id);out.push(y);}}return out;};
  /* GET /pepites?spot= : {ouvert:false} si fermé, injoignable ou pour un autre spot. Spot fermé par la modération
     ({ouvert:true, ferme:true}) : {ferme:true}, sans rien d'autre (on n'y invite pas à déposer : 403 spot_ferme). */
  function lireListe(data,spot){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    if(spot!==undefined&&data.spot!==spot)return {ouvert:false};
    if(data.ferme===true)return {ouvert:true,ferme:true,pepites:[],secrets:[],gardien:null};
    return {ouvert:true,ferme:false,pepites:uniques(data.pepites,pepitePublique),secrets:uniques(data.secrets,secretPublic),gardien:lireGardien(data.gardien)};
  }
  /* ---------- lecture par LISTE DE SPOTS (GET /pepites?spots=a,b,c, TRIBU-CONTRAT.md partie F) ----------
     Jamais par carte ni par rectangle (règle 13). 10 spots au plus, sans doublon. Seules les pépites PUBLIQUES : jamais de
     secret, jamais de position ni de zone (rien n'est recopié en dehors des champs lus ici). */
  const SPOTS_MAX=10;
  const listeSpots=spots=>[...new Set((Array.isArray(spots)?spots:[]).filter(C.spotValide))].slice(0,SPOTS_MAX);
  /* Chemin de la lecture groupée, ou null si aucun spot valide. */
  function cheminSpots(spots){
    const l=listeSpots(spots);
    return l.length?'/api/v1/pepites?spots='+l.join(','):null;
  }
  /* Réponse → {ouvert:false} (fermé, injoignable, autre demande) ou {ouvert:true, spots, pepites:[…, spot], gardiens:{spot:{pseudo, mercis}}}.
     spots (facultatif) : la liste demandée ; une pépite d'un autre spot est écartée. */
  function lireListeSpots(data,spots){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    const demandes=spots===undefined?listeSpots(data.spots):listeSpots(spots);
    if(!demandes.length)return {ouvert:false};
    const permis=new Set(demandes);
    const pepites=uniques(data.pepites,p=>{
      if(!isObj(p)||!permis.has(p.spot)||p.tribu===true||p.type==='secret')return null;
      const b=pepitePublique(p);return b?{...b,spot:p.spot,tribu:false}:null;
    });
    const gardiens={},g0=isObj(data.gardiens)?data.gardiens:{};
    for(const s of demandes){if(!Object.hasOwn(g0,s))continue;const g=lireGardien(g0[s]);if(g)gardiens[s]=g;}
    return {ouvert:true,spots:demandes,pepites,gardiens};
  }

  /* GET /pepites/position?id= : {id, lat, lon} pour CE secret seulement, sinon null (404 ne dit rien de plus). */
  function lirePosition(data,id){
    if(!isObj(data)||!C.idValide('g',id)||data.id!==id)return null;
    const p=point(data);return p?{id,lat:p.lat,lon:p.lon}:null;
  }
  /* GET /pepites/miennes : tout, position comprise (c'est l'auteur qui lit). */
  function lireMiennes(data){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    const motif=m=>MOTIFS_REFUS.includes(m)?m:(typeof m==='string'&&m?'autre':null);
    const pepites=(Array.isArray(data.pepites)?data.pepites:[]).filter(p=>isObj(p)&&C.idValide('g',p.id)&&TYPES.includes(p.type)&&C.spotValide(p.spot)).map(p=>{
      const ph=isObj(p.photo)?p.photo:{};
      return {id:p.id,spot:p.spot,type:p.type,categorie:p.type==='pepite'&&CATEGORIES.includes(p.categorie)?p.categorie:null,
        ambiance:AMBIANCES.includes(p.ambiance)?p.ambiance:null,activite:ACTIVITES.includes(p.activite)?p.activite:null,
        niveauMin:NIVEAUX.includes(p.niveauMin)?p.niveauMin:null,danger:DANGERS.includes(p.danger)?p.danger:null,
        texte:C.texteRecu(p.texte,1,TEXTE_MAX)||'',position:point(p.position),zone:p.type==='secret'?zoneFloue(p.zone):null,
        distanceKm:entier(p.distanceKm,1,DISTANCE_MAX_KM),visibilite:VISIBILITES.includes(p.visibilite)?p.visibilite:'moi',
        tribus:Array.isArray(p.tribus)?[...new Set(p.tribus.filter(t=>C.idValide('t',t)))].slice(0,TRIBUS_MAX):[],signe:p.signe===true,
        statut:STATUTS.includes(p.statut)?p.statut:'en_attente',motif:motif(p.motif),
        photo:{id:C.idValide('p',ph.id)?ph.id:null,etat:PHOTO_ETATS.includes(ph.etat)?ph.etat:'envoi',motif:motif(ph.motif)},
        acces:entier(p.acces)||0,demandes:entier(p.demandes)||0,creeLe:C.jourDe(p.creeLe)};
    });
    return {ouvert:true,pepites};
  }
  /* État d'une de mes pépites : statut lisible, détail, motif, photo. */
  function statutAffiche(p,o){
    const tr=C.traducteur(o),statut=p&&STATUTS.includes(p.statut)?p.statut:'en_attente';
    const cle='statutTexte.'+statut;
    let detail=Object.hasOwn(L,cle)?tr(L[cle]):null;
    if(statut==='refusee')detail=tr(L['refus.'+(MOTIFS_REFUS.includes(p.motif)?p.motif:'autre')]);
    const ph=p&&isObj(p.photo)?p.photo:{};
    const photo=ph.etat==='refusee'?tr(L['photo.refusee'])+(MOTIFS_REFUS.includes(ph.motif)?' : '+tr(L['refus.'+ph.motif]):'')
      :ph.etat==='envoi'||ph.etat==='attente'?tr(L['photo.'+ph.etat]):null;
    return {statut,enRelecture:statut==='en_attente',libelle:tr(L['statut.'+statut]),detail,photo};
  }
  /* Réponse de POST /pepites : {id, statut, zone (secret), photo:{envoi, expireLe}}. */
  function lireDepot(d){
    if(!isObj(d)||!C.idValide('g',d.id)||d.statut!=='en_attente')return null;
    const ph=isObj(d.photo)?d.photo:{},m=typeof ph.envoi==='string'?PHOTO_URL.exec(ph.envoi):null;
    return {id:d.id,statut:'en_attente',zone:zoneFloue(d.zone),photo:m?{id:m[1],envoi:ph.envoi,expireLe:entier(ph.expireLe,1,4102444800000)}:null};
  }
  /* GET /pepites/demandes. recues : demandes « attente » (à décider : Accepter / Refuser) et « acceptee » (accès ouvert :
     Retirer l'accès) ; aucune autre. */
  const RECUES_ETATS=['attente','acceptee'];
  function lireDemandes(d){
    if(!isObj(d)||d.ouvert!==true||!Array.isArray(d.recues)||!Array.isArray(d.envoyees))return {ouvert:false};
    const recues=d.recues.filter(x=>isObj(x)&&C.idValide('d',x.id)&&C.idValide('g',x.secret)&&RECUES_ETATS.includes(x.etat)&&isObj(x.demandeur)&&C.pseudoValide(x.demandeur.pseudo)).map(x=>({
      id:x.id,secret:x.secret,etat:x.etat,aDecider:x.etat==='attente',accesOuvert:x.etat==='acceptee',creeLe:C.jourDe(x.creeLe),
      demandeur:{pseudo:x.demandeur.pseudo,niveau:NIVEAUX.includes(x.demandeur.niveau)?x.demandeur.niveau:null,retours:entier(x.demandeur.retours)||0,
        membreDepuis:typeof x.demandeur.membreDepuis==='string'&&/^\d{4}-\d{2}$/.test(x.demandeur.membreDepuis)?x.demandeur.membreDepuis:null,verifie:x.demandeur.verifie===true}}));
    const envoyees=d.envoyees.filter(x=>isObj(x)&&C.idValide('d',x.id)&&C.idValide('g',x.secret)).map(x=>({
      id:x.id,secret:x.secret,etat:DEMANDE_ETATS.includes(x.etat)?x.etat:'attente',creeLe:C.jourDe(x.creeLe)}));
    return {ouvert:true,recues,envoyees};
  }

  /* ---------- corps des envois ---------- */
  /* Dépôt (POST /pepites). spotPosition : [lat, lon] du spot (src/spots-positions.js), pour refuser avant l'envoi un lieu à
     plus de 30 km. aPseudo : false si la personne n'a pas de pseudo. La position vient de la carte, jamais de la photo. */
  function corpsDepot(o={},{spotPosition,aPseudo}={}){
    if(!isObj(o)||!C.idValide('g',o.id)||!TYPES.includes(o.type))return {ok:false,erreur:'champ_invalide'};
    if(!C.spotValide(o.spot))return {ok:false,erreur:'spot_inconnu'};
    const secret=o.type==='secret';
    if(!secret&&!CATEGORIES.includes(o.categorie))return {ok:false,erreur:'champ_invalide'};
    if(secret&&(!AMBIANCES.includes(o.ambiance)||!ACTIVITES.includes(o.activite)||!NIVEAUX.includes(o.niveauMin)))return {ok:false,erreur:'champ_invalide'};
    if(secret&&o.danger!=null&&!DANGERS.includes(o.danger))return {ok:false,erreur:'champ_invalide'};
    const t=C.verifierTexte(o.texte,{min:TEXTE_MIN,max:TEXTE_MAX});if(!t.ok)return {ok:false,erreur:'texte_refuse',raison:t.raison};
    const p=point(o.position);if(!p)return {ok:false,erreur:'position_requise'};
    const position={lat:arrondi(p.lat,5),lon:arrondi(p.lon,5)};
    if(spotPosition!==undefined){const d=distanceKm(position,spotPosition);if(d===null||d>DISTANCE_MAX_KM)return {ok:false,erreur:'trop_loin'};}
    if(!VISIBILITES.includes(o.visibilite))return {ok:false,erreur:'champ_invalide'};
    const tribus=o.visibilite==='tribu'?[...new Set((Array.isArray(o.tribus)?o.tribus:[]).filter(x=>C.idValide('t',x)))].slice(0,TRIBUS_MAX):[];
    if(o.visibilite==='tribu'&&!tribus.length)return {ok:false,erreur:'tribu_inconnue'};
    if(o.signe===true&&aPseudo===false)return {ok:false,erreur:'pseudo_requis'};
    const ph=isObj(o.photo)?o.photo:null;
    if(!ph)return {ok:false,erreur:'photo_requise'};
    if(!TYPES_PHOTO.includes(ph.type))return {ok:false,erreur:'photo_type'};
    if(!entier(ph.octets,1,PHOTO_MAX_OCTETS))return {ok:false,erreur:'photo_trop_lourde'};
    return {ok:true,corps:{id:o.id,spot:o.spot,type:o.type,categorie:secret?null:o.categorie,ambiance:secret?o.ambiance:null,
      activite:secret?o.activite:null,niveauMin:secret?o.niveauMin:null,danger:secret&&o.danger?o.danger:null,texte:t.texte,position,
      visibilite:o.visibilite,tribus,signe:o.signe===true,photo:{type:ph.type,octets:ph.octets}}};
  }
  const rangVis=v=>VISIBILITES.indexOf(v);
  /* Rendre plus visible (moi → tribu → public) repasse en relecture ; moins visible est immédiat. */
  const plusVisible=(avant,apres)=>rangVis(avant)>=0&&rangVis(apres)>rangVis(avant);
  function corpsVisibilite(id,visibilite,tribus){
    if(!C.idValide('g',id)||!VISIBILITES.includes(visibilite))return {ok:false,erreur:'champ_invalide'};
    if(visibilite!=='tribu')return {ok:true,corps:{id,visibilite}};
    const l=[...new Set((Array.isArray(tribus)?tribus:[]).filter(x=>C.idValide('t',x)))].slice(0,TRIBUS_MAX);
    return l.length?{ok:true,corps:{id,visibilite,tribus:l}}:{ok:false,erreur:'tribu_inconnue'};
  }
  /* Écran final du dépôt : la visibilité rappelée à chaque fois. */
  function rappelVisibilite(visibilite,type,o){
    const tr=C.traducteur(o),v=VISIBILITES.includes(visibilite)?visibilite:'moi';
    const cle=v==='public'&&type==='secret'?'visTexte.publicSecret':'visTexte.'+v;
    return {visibilite:v,libelle:tr(L['vis.'+v]),texte:tr(L[cle])};
  }
  const corpsId=(cle,p,id)=>C.idValide(p,id)?{ok:true,corps:{[cle]:id}}:{ok:false,erreur:'champ_invalide'};
  const corpsRetirer=id=>corpsId('id','g',id);
  const corpsMerci=(pepite,merci)=>C.idValide('g',pepite)?{ok:true,corps:{pepite,merci:merci===true}}:{ok:false,erreur:'champ_invalide'};
  function corpsSignalement(pepite,motif,precision){
    if(!C.idValide('g',pepite)||!MOTIFS.includes(motif))return {ok:false,erreur:'champ_invalide'};
    const p=C.nettoyer(precision).slice(0,PRECISION_MAX);
    return {ok:true,corps:p?{pepite,motif,precision:p}:{pepite,motif}};
  }
  /* « Je suis du coin » : sur une pépite ({pepite}) ou sur la fiche d'un spot ({spot}). */
  function corpsLocal(cible){
    if(C.idValide('g',cible))return {ok:true,corps:{pepite:cible}};
    if(C.spotValide(cible))return {ok:true,corps:{spot:cible}};
    return {ok:false,erreur:'champ_invalide'};
  }
  /* Demande à l'auteur : AUCUN texte libre. */
  const corpsDemande=(id,secret)=>C.idValide('d',id)&&C.idValide('g',secret)?{ok:true,corps:{id,secret}}:{ok:false,erreur:'champ_invalide'};
  const corpsDecision=(demande,accepter)=>C.idValide('d',demande)&&typeof accepter==='boolean'?{ok:true,corps:{demande,accepter}}:{ok:false,erreur:'champ_invalide'};
  const corpsRetirerDemande=demande=>corpsId('demande','d',demande);
  const corpsRetirerAcces=demande=>corpsId('demande','d',demande);
  function issue(status,body,o={}){return C.issue(status,body,{...o,messages:MESSAGES,fermes:FERMES,pleins:PLEINS});}

  /* ---------- vues ---------- */
  const rangNiv=n=>NIVEAUX.indexOf(n);
  /* Bandeau de prudence, jamais fermable : niveau minimum au-dessus de celui du membre (inconnu = débutant). */
  function prudence(niveauMin,niveauMembre,o){
    if(!NIVEAUX.includes(niveauMin))return null;
    const m=NIVEAUX.includes(niveauMembre)?niveauMembre:'debutant';
    if(rangNiv(niveauMin)<=rangNiv(m))return null;
    const tr=C.traducteur(o);
    return {fermable:false,texte:tr(L.prudence,tr(L['niv.'+niveauMin]).toLowerCase())};
  }
  function vuePepite(p,o){
    const tr=C.traducteur(o);
    return {...p,libelle:tr(L['cat.'+p.categorie]),distance:tr(L.distance,p.distanceKm),auteurNom:p.auteur.pseudo||tr(L.membre)};
  }
  /* Vignette d'un secret : cercle (jamais de point), cadenas, mentions de sécurité, demande à l'auteur. */
  function vueSecret(s,o={}){
    const tr=C.traducteur(o);
    const ouvert=ACCES_EMPLACEMENT.includes(s.acces);
    return {id:s.id,titre:tr(L.secretTitre),photo:s.photo,texte:s.texte,
      ambiance:{id:s.ambiance,libelle:tr(L['amb.'+s.ambiance])},activite:{id:s.activite,libelle:tr(L['act.'+s.activite])},
      niveauMin:{id:s.niveauMin,libelle:tr(L.niveauMin,tr(L['niv.'+s.niveauMin]))},
      danger:s.danger?{id:s.danger,libelle:tr(L['danger.'+s.danger])}:null,
      region:s.region?tr(L.region,s.region):null,cercle:{lat:s.zone.lat,lon:s.zone.lon,rayonM:s.zone.rayon},
      cadenas:!ouvert,surveillance:tr(L.surveillance),prudence:prudence(s.niveauMin,o.niveau,o),
      emplacement:ouvert?{bouton:tr(L.voirEmplacement)}:null,
      acces:s.acces==='aucun'?null:tr(L['acces.'+s.acces]),
      demande:s.peutDemander?{bouton:tr(L.demander)}:null,
      pourquoi:!s.peutDemander&&s.acces==='aucun'&&s.pourquoi?tr(L['pourquoi.'+s.pourquoi]):null,
      auteurNom:s.auteur.pseudo||tr(L.membre),mercis:s.mercis,tribu:s.tribu,mienne:s.mienne};
  }
  /* La section du spot. etat : « ferme » (rien), « spot_ferme » (une ligne), « vide » (invitations, jamais « 0 »), « plein ». */
  function vueSpot(lect,o={}){
    const tr=C.traducteur(o);
    if(!lect||lect.ouvert!==true)return {etat:'ferme'};
    if(lect.ferme)return {etat:'spot_ferme',message:tr(MESSAGES.spot_ferme)};
    const pepites=C.sansMasques(lect.pepites,o.masques).map(p=>vuePepite(p,o));
    const secrets=C.sansMasques(lect.secrets,o.masques).map(s=>vueSecret(s,o));
    const gardien=lect.gardien?{titre:tr(L.gardien),pseudo:lect.gardien.pseudo,mercis:lect.gardien.mercis}:null;
    const invitations={pepites:pepites.length?null:tr(L['vide.pepites']),secrets:secrets.length?null:tr(L['vide.secrets']),bouton:tr(L.ajouterPepite)};
    return {etat:pepites.length||secrets.length?'plein':'vide',titres:{pepites:tr(L.pepites),secrets:tr(L.secrets)},pepites,secrets,gardien,invitations};
  }
  /* Bloc « Pépites du coin » de plusieurs spots (accueil, liste). etat : « ferme » (rien), « vide » (rien non plus : ni
     emplacement réservé, ni « 0 », ni invitation), « plein ». o.max (6 par défaut) et o.parSpot (3) bornent l'affichage ;
     o.masques retire les auteurs masqués. */
  function vueSpots(lect,o={}){
    if(!lect||lect.ouvert!==true)return {etat:'ferme'};
    const tr=C.traducteur(o),max=entier(o&&o.max,1,100)||6,parSpot=entier(o&&o.parSpot,1,100)||3;
    const compte=new Map(),pepites=[];
    for(const p of C.sansMasques(lect.pepites,o&&o.masques)){
      if(pepites.length>=max)break;
      const k=compte.get(p.spot)||0;if(k>=parSpot)continue;
      compte.set(p.spot,k+1);pepites.push(vuePepite(p,o));
    }
    const gardiens={};
    for(const [s,g] of Object.entries(isObj(lect.gardiens)?lect.gardiens:{}))if(g)gardiens[s]={titre:tr(L.gardien),pseudo:g.pseudo,mercis:g.mercis};
    if(!pepites.length&&!Object.keys(gardiens).length)return {etat:'vide'};
    return {etat:'plein',titre:tr(L.pepites),pepites,gardiens};
  }
  const libelle=(cle,o)=>Object.hasOwn(L,cle)?C.traducteur(o)(L[cle]):cle;
  const textes=()=>[...new Set([...Object.values(L),...Object.values(MESSAGES)])];

  return {TYPES,CATEGORIES,AMBIANCES,ACTIVITES,NIVEAUX,DANGERS,VISIBILITES,STATUTS,ACCES,POURQUOI,MOTIFS,MOTIFS_REFUS,DEMANDE_ETATS,TYPES_PHOTO,
    TEXTE_MAX,DISTANCE_MAX_KM,PHOTO_MAX_OCTETS,DEMANDE_MIN_RETOURS,GARDIEN_MIN,ZONE_MIN,ZONE_MAX,SPOTS_MAX,MESSAGES,TEXTES:L,
    nouvelId:rb=>C.nouvelId('g',rb),nouvelIdDemande:rb=>C.nouvelId('d',rb),
    distanceKm,zoneFloue,lireEtat,pepitePublique,secretPublic,lireListe,lirePosition,lireMiennes,statutAffiche,lireDepot,lireDemandes,
    corpsDepot,plusVisible,corpsVisibilite,rappelVisibilite,corpsRetirer,corpsMerci,corpsSignalement,corpsLocal,corpsDemande,corpsDecision,
    corpsRetirerDemande,corpsRetirerAcces,issue,prudence,vuePepite,vueSecret,vueSpot,cheminSpots,lireListeSpots,vueSpots,libelle,textes};
});
