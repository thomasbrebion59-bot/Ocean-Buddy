/* Ocean Buddy : « Raconte ta session », modèle PUR (aucun accès au DOM ni au réseau).
   Conception : Ocean-Buddy-orga-docs/prochaine-version/CONCEPTION-AVIS-SPOTS.md, § 1 (ce que l'on partage), § 3 (sécurité),
   § 6.3 (contrat JSON de POST /api/v1/retours) et § 6.5 (hors ligne). Écarts décidés le 8 déc. : chapitre « Ils y étaient »,
   1 à 3 photos par retour (vues par le fondateur avant d'être publiques), publier réservé aux 15 ans et plus.
   - Un retour est d'abord PRIVÉ : il est rangé dans la session du carnet (champ « retour »), donc sauvegardé et synchronisé
     par le compte existant (genre « session », account-sync-model.js). Les photos n'y sont jamais : elles restent sur
     l'appareil (IndexedDB, session-retour.js) et ne partent qu'au partage.
   - Partager est un second geste (compte, case 15 ans et plus, règles) ; sans réseau, l'envoi attend dans une file de 5.
   - Règle de sécurité : un retour peut ajouter de la prudence, jamais en retirer. Ce modèle ne lit ni n'écrit le niveau du
     spot, sa jauge de danger, son verdict ou son classement ; aucune pastille ne dit « facile » ou « sans danger ».
   Textes : fr, en, es (repli anglais), posés hors traduction automatique par session-retour.js.
   Tests : tests/session-retour-model.test.js. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanSessionRetourModel=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const V=1;
  const ACTIVITES=['surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle'];
  const NIVEAUX=['debutant','intermediaire','expert'];
  const MOMENTS=['matin','midi','soir'];
  const RESSENTIS=['cordes','limite','trop'];
  const VAGUES=['surf','bodyboard','kitesurf','windsurf'];
  const TOUS='*';
  /* Écran 2 : une ligne de pastilles par question, seulement les questions qui ont un sens pour l'activité (§ 1.2). */
  const QUESTIONS=[
    {id:'taille',valeurs:['plat','genou','taille','epaule','tete','plus'],pour:VAGUES},
    {id:'visibilite',valeurs:['moins5','5a10','10a20','plus20'],pour:['plongee','snorkeling']},
    {id:'surface',valeurs:['lisse','clapot','agitee'],pour:['baignade','paddle','kayak']},
    {id:'vent',valeurs:['aucun','leger','moyen','fort'],pour:TOUS},
    {id:'eau',valeurs:['froide','fraiche','bonne','chaude'],pour:TOUS},
    {id:'combi',valeurs:['aucune','shorty','3/2','4/3','5/4'],pour:['surf','bodyboard','kitesurf','windsurf','plongee']},
    {id:'foule',valeurs:['personne','quelques','monde','bonde'],pour:TOUS},
    {id:'courant',valeurs:['aucun','leger','fort'],pour:TOUS}
  ];
  /* Écran 3 : points forts et « À savoir », 3 au plus chacun. Aucune pastille rassurante (§ 3). */
  const POINTS=[
    {id:'vagues_propres',pour:['surf','bodyboard']},{id:'longues_vagues',pour:['surf','bodyboard']},{id:'plusieurs_pics',pour:['surf','bodyboard']},
    {id:'vent_regulier',pour:['kitesurf','windsurf']},{id:'grand_plan_eau',pour:['kitesurf','windsurf','paddle','kayak']},
    {id:'eau_claire',pour:TOUS},{id:'belle_faune',pour:TOUS},{id:'beau_cadre',pour:TOUS},{id:'ambiance',pour:TOUS},
    {id:'peu_de_monde',pour:TOUS},{id:'acces_simple',pour:TOUS},{id:'parking_proche',pour:TOUS},{id:'snack_proche',pour:TOUS}
  ];
  /* « À savoir » : toutes proposées pour toutes les activités (ajouter de la prudence n'est jamais hors sujet). */
  const ALERTES=['courant_fort','baine','rochers','oursins','meduses','foule_tendue','bateaux','eau_sale','vent_rafaleux','acces_difficile','parking_payant']
    .map(id=>({id,pour:TOUS}));
  /* Mots qui rassureraient à tort : jamais dans une étiquette de pastille (vérifié par les tests). */
  const MOTS_RASSURANTS=/\b(facile|sans danger|aucun danger|safe|tranquille|pour d[ée]butants?|id[ée]al|easy|beginner|f[áa]cil|seguro|principiantes?)\b/i;
  const MAX={choixParListe:3,conseil:140,photos:3,joursRaconter:30,file:5,corps:2048,photoOctets:1200000,photoCote:2048};
  const REGLES_VERSION='2026-12';
  const AGE_MIN=15;
  const DAY_RE=/^(\d{4})-(\d\d)-(\d\d)$/;
  const ID_RE=/^r_[0-9a-f]{16}$/;
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const pour=(liste,act)=>liste.filter(x=>x.pour===TOUS||x.pour.includes(act));

  function questionsPour(act){return pour(QUESTIONS,act).map(q=>({id:q.id,valeurs:q.valeurs.slice()}));}
  function pointsPour(act){return pour(POINTS,act).map(p=>p.id);}
  function alertesPour(act){return pour(ALERTES,act).map(p=>p.id);}

  /* ---------- dates : jour local AAAA-MM-JJ, jamais d'heure exacte publiée ---------- */
  const pad=n=>String(n).padStart(2,'0');
  function jour(d){const x=new Date(d);return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate());}
  function estJour(v){
    const m=typeof v==='string'&&DAY_RE.exec(v);if(!m)return false;
    const y=+m[1],mo=+m[2],d=+m[3];
    return y>=2020&&y<=2099&&mo>=1&&mo<=12&&d>=1&&d<=new Date(Date.UTC(y,mo,0)).getUTCDate();
  }
  /* Écart en jours entiers entre deux jours AAAA-MM-JJ (b − a). */
  function ecartJours(a,b){const ua=Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)),ub=Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10));return Math.round((ub-ua)/864e5);}
  function hier(now){const d=new Date(now);d.setDate(d.getDate()-1);return jour(d);}
  /* Un jour de session acceptable : ni dans le futur, ni à plus de 30 jours. */
  function jourValide(v,now){if(!estJour(v))return false;const e=ecartJours(v,jour(now));return e>=0&&e<=MAX.joursRaconter;}
  /* Le moment est déduit de l'heure de la session, puis modifiable : jamais d'heure exacte envoyée. */
  function momentDe(ts){const h=new Date(ts).getHours();return h<11?'matin':h<15?'midi':'soir';}

  /* ---------- identifiant donné par l'appareil : un renvoi ne crée pas de doublon côté serveur ---------- */
  function nouvelId(randomBytes){
    const b=randomBytes(8);let s='r_';
    for(let i=0;i<8;i++)s+=(b[i]&255).toString(16).padStart(2,'0');
    return s;
  }

  /* ---------- sessions du carnet ---------- */
  function jourSession(s){
    if(s&&Number.isFinite(Number(s.ts))&&Number(s.ts)>0)return jour(Number(s.ts));
    return null;
  }
  /* Raconter reste possible depuis le carnet pendant 30 jours ; une session déjà racontée se relit, sans limite. */
  function peutRaconter(s,now){
    if(!isObj(s)||isObj(s.retour))return false;
    const j=jourSession(s);return !!j&&jourValide(j,now);
  }
  /* État d'une session dans le carnet : « a_raconter », « prive », « file », « envoye », « masque », « refuse » ou null.
     « masque » : partagée, puis masquée par la modération (lu dans GET /retours/miens). */
  function etatCarnet(s,now){
    if(!isObj(s))return null;
    if(isObj(s.retour)){const p=s.retour.partage;if(p&&p.etat==='envoye'&&p.masque===true)return 'masque';return p&&['file','envoye','refuse'].includes(p.etat)?p.etat:'prive';}
    return peutRaconter(s,now)?'a_raconter':null;
  }

  /* ---------- brouillon, nettoyage, validation ---------- */
  function brouillon({session,activites,niveau,now,id}){
    const act=ACTIVITES.includes(session&&session.act)?session.act:(Array.isArray(activites)&&activites.find(a=>ACTIVITES.includes(a)))||'surf';
    const ts=Number(session&&session.ts)||now;
    const j=jourValide(jour(ts),now)?jour(ts):jour(now);
    return {v:V,id,date:j,moment:momentDe(ts),activite:act,niveau:NIVEAUX.includes(niveau)?niveau:null,choix:{},note:null,ressenti:null,
      points:[],alertes:[],conseil:'',photos:0};
  }
  /* Conseil : espaces repliés, caractères de contrôle retirés. Le serveur décide toujours (§ 5.2). */
  function nettoyerConseil(t){return String(t??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();}
  function bascule(liste,id,permis){
    const l=Array.isArray(liste)?liste.slice():[];const i=l.indexOf(id);
    if(i>=0){l.splice(i,1);return l;}
    if(!permis.includes(id)||l.length>=MAX.choixParListe)return l;
    l.push(id);return l;
  }
  /* Forme propre : seulement les champs connus ; choix limités aux questions de l'activité ; listes bornées. */
  function normaliser(r){
    const act=ACTIVITES.includes(r&&r.activite)?r.activite:null;
    const qs=act?questionsPour(act):[];
    const choix={};
    if(isObj(r&&r.choix))for(const q of qs){const v=r.choix[q.id];if(q.valeurs.includes(v))choix[q.id]=v;}
    const filtre=(l,permis)=>Array.isArray(l)?[...new Set(l.filter(x=>permis.includes(x)))].slice(0,MAX.choixParListe):[];
    const out={v:V,id:String(r&&r.id||''),date:String(r&&r.date||''),moment:MOMENTS.includes(r&&r.moment)?r.moment:null,activite:act,
      niveau:NIVEAUX.includes(r&&r.niveau)?r.niveau:null,choix,note:Number.isInteger(r&&r.note)&&r.note>=1&&r.note<=5?r.note:null,
      ressenti:RESSENTIS.includes(r&&r.ressenti)?r.ressenti:null,points:filtre(r&&r.points,act?pointsPour(act):[]),
      alertes:filtre(r&&r.alertes,act?alertesPour(act):[]),conseil:nettoyerConseil(r&&r.conseil),
      photos:Math.max(0,Math.min(MAX.photos,Number.isInteger(r&&r.photos)?r.photos:0))};
    if(r&&isObj(r.partage))out.partage=normaliserPartage(r.partage);
    return out;
  }
  const CONSEIL_ETATS=['aucun','attente','publie','refuse','masque'];
  const MOTIFS=['danger','faux','insulte','perso','pub','hors_sujet','photo_personne','photo_qualite','delai','signalements','autre'];
  function normaliserPartage(p){
    const etat=['file','envoye','refuse'].includes(p.etat)?p.etat:'file';
    const out={etat,le:Number(p.le)||0};
    if(typeof p.raison==='string'&&p.raison.length<=40)out.raison=p.raison;
    if(typeof p.conseil==='string'&&CONSEIL_ETATS.includes(p.conseil))out.conseil=p.conseil;
    if(p.masque===true)out.masque=true;
    if(p.signe===true)out.signe=true;
    if(Number.isInteger(p.photos)&&p.photos>=0&&p.photos<=MAX.photos)out.photos=p.photos;
    return out;
  }
  /* Champs manquants pour passer à l'écran suivant (1 à 4) ; le dernier écran n'exige rien (conseil et photos facultatifs). */
  function manquants(r,ecran,now){
    const m=[];
    if(ecran>=1){if(!jourValide(r.date,now))m.push('date');if(!MOMENTS.includes(r.moment))m.push('moment');if(!ACTIVITES.includes(r.activite))m.push('activite');if(!NIVEAUX.includes(r.niveau))m.push('niveau');}
    if(ecran>=3){if(!(Number.isInteger(r.note)&&r.note>=1&&r.note<=5))m.push('note');if(!RESSENTIS.includes(r.ressenti))m.push('ressenti');}
    if(ecran>=4){if(nettoyerConseil(r.conseil).length>MAX.conseil)m.push('conseil');if(!(Number.isInteger(r.photos)&&r.photos>=0&&r.photos<=MAX.photos))m.push('photos');}
    return m;
  }
  function valider(r,now){
    const erreurs=[];
    if(!isObj(r))return {ok:false,erreurs:['forme']};
    if(!ID_RE.test(String(r.id)))erreurs.push('id');
    erreurs.push(...manquants(r,4,now));
    const n=normaliser(r);
    if(isObj(r.choix)&&Object.keys(r.choix).length!==Object.keys(n.choix).length)erreurs.push('choix');
    for(const k of ['points','alertes'])if(Array.isArray(r[k])&&(r[k].length>MAX.choixParListe||r[k].length!==n[k].length))erreurs.push(k);
    return {ok:!erreurs.length,erreurs};
  }

  /* ---------- envoi : corps exact du contrat (§ 6.3), sans photo, sans heure, sans identifiant de compte ---------- */
  const CHAMPS_ENVOI=['id','spot','date','moment','activite','niveau','choix','note','ressenti','points','alertes','signe','conseil','regles'];
  function versServeur(r,{spot,signe,regles}){
    const n=normaliser(r);
    const c=n.conseil;
    return {id:n.id,spot:String(spot||''),date:n.date,moment:n.moment,activite:n.activite,niveau:n.niveau,choix:n.choix,note:n.note,
      ressenti:n.ressenti,points:n.points,alertes:n.alertes,signe:signe===true,conseil:c?c:null,regles:String(regles||REGLES_VERSION)};
  }
  /* Réponses du serveur → suite à donner. etat : « envoye » (publié ou déjà publié), « file » (rien de perdu, on réessaiera),
     « prive » (le retour reste privé : partage en pause, compte à reconnecter, case à cocher, conseil à reprendre),
     « refuse » (le serveur ne le prendra pas tel quel). */
  function lireReponse(status,body){
    const code=isObj(body)&&typeof body.error==='string'?body.error:isObj(body)&&typeof body.erreur==='string'?body.erreur:null;
    if(status===201||status===200)return {etat:'envoye',conseil:isObj(body)&&typeof body.conseil==='string'?body.conseil:undefined};
    /* 409 : un autre retour existe déjà pour ce spot et ce jour (un renvoi du même id répond 200). */
    if(status===409)return {etat:'refuse',raison:'deja_publie'};
    if(status===0||status===408||(status>=500&&status!==503))return {etat:'file',raison:'reseau'};
    if(status===429)return {etat:'file',raison:'rate_limited'};
    /* 503 : plafond du jour atteint (retours_pleins) → on réessaiera plus tard ; sinon le partage est en pause. */
    if(status===503&&code==='retours_pleins')return {etat:'file',raison:'retours_pleins'};
    if(status===503)return {etat:'prive',raison:'retours_fermes'};
    if(status===401)return {etat:'prive',raison:'compte'};
    if(status===403&&['regles_requises','profil_requis','age_requis'].includes(code))return {etat:'prive',raison:'regles_requises'};
    if(status===400&&(code==='pseudo_requis'||code==='regles_perimees'))return {etat:'prive',raison:code==='pseudo_requis'?'pseudo_requis':'regles_requises'};
    if(status===422)return {etat:'prive',raison:'conseil_refuse',detail:isObj(body)&&typeof body.raison==='string'?body.raison:undefined};
    if(status===403)return {etat:'refuse',raison:code||'compte_restreint'};
    return {etat:'refuse',raison:code||'http_'+status};
  }

  /* ---------- état de MES retours partagés (GET /api/v1/retours/miens) ---------- */
  /* { [id]: {etat:'visible'|'masque', motif, conseil, photos:{validees, attente, refusees:[motif…]}} } ; données douteuses ignorées. */
  function lireMiens(data){
    const out={};
    if(!isObj(data)||!Array.isArray(data.retours))return out;
    for(const r of data.retours.slice(0,200)){
      if(!isObj(r)||typeof r.id!=='string'||!/^r_[a-z0-9]{16,32}$/.test(r.id))continue;
      const ph={validees:0,attente:0,refusees:[]};
      for(const p of Array.isArray(r.photos)?r.photos.slice(0,MAX.photos*2):[]){
        if(!isObj(p))continue;
        if(p.etat==='validee')ph.validees++;else if(p.etat==='attente')ph.attente++;
        else if(p.etat==='refusee')ph.refusees.push(MOTIFS.includes(p.motif)?p.motif:'autre');
      }
      out[r.id]={etat:r.etat==='masque'?'masque':'visible',motif:MOTIFS.includes(r.motif)?r.motif:null,
        conseil:CONSEIL_ETATS.includes(r.conseilEtat)?r.conseilEtat:'aucun',photos:ph};
    }
    return out;
  }
  /* Range l'état lu sur le serveur dans le partage du carnet (seulement ce qui change l'affichage). */
  function appliquerStatut(partage,st){
    if(!isObj(partage)||partage.etat!=='envoye'||!isObj(st))return partage;
    const p={...partage};
    if(st.etat==='masque')p.masque=true;else delete p.masque;
    if(CONSEIL_ETATS.includes(st.conseil))p.conseil=st.conseil;
    return p;
  }

  /* ---------- file d'envoi hors ligne (5 au plus, sans doublon d'id) ---------- */
  function fileAjouter(file,item){
    const l=(Array.isArray(file)?file:[]).filter(x=>isObj(x)&&x.id!==item.id);
    l.push(item);
    return l.slice(-MAX.file);
  }
  function fileRetirer(file,id){return (Array.isArray(file)?file:[]).filter(x=>isObj(x)&&x.id!==id);}

  /* ---------- photos : taille cible avant compression (le côté le plus long à 2048 px au plus) ---------- */
  function tailleCible(w,h,max=MAX.photoCote){
    w=Math.max(1,Math.round(w||1));h=Math.max(1,Math.round(h||1));
    const k=Math.min(1,max/Math.max(w,h));
    return {w:Math.max(1,Math.round(w*k)),h:Math.max(1,Math.round(h*k))};
  }
  function photosRestantes(n){return Math.max(0,MAX.photos-(Number(n)||0));}

  /* ---------- textes (fr, en, es ; repli anglais) ---------- */
  const T={
    fr:{
      titre:'Raconte ta session',sous:'30 secondes, pour ton carnet.',etape:'{0} sur 4',plusTard:'Plus tard',continuer:'Continuer',precedent:'Retour',fermer:'Fermer',
      e1:'Quand et quoi',e2:'Ce que tu as vécu',e2aide:'Passe ce que tu ne sais pas.',e3:'Ton ressenti',e4:'Un conseil, tes photos',
      date:'Date',aujourdhui:'Aujourd’hui',hier:'Hier',autre:'Autre jour',moment:'Moment',activite:'Activité',niveau:'Ton niveau',
      'moment.matin':'Matin','moment.midi':'Midi','moment.soir':'Soir',
      'niveau.debutant':'Débutant','niveau.intermediaire':'Intermédiaire','niveau.expert':'Expert',
      'act.surf':'Surf','act.bodyboard':'Bodyboard','act.windsurf':'Windsurf','act.kitesurf':'Kitesurf','act.plongee':'Plongée','act.snorkeling':'Snorkeling','act.baignade':'Baignade','act.kayak':'Kayak','act.paddle':'Paddle',
      'q.taille':'Vagues','q.visibilite':'Visibilité','q.surface':'Surface de l’eau','q.vent':'Vent','q.eau':'Eau','q.combi':'Combinaison','q.foule':'Foule','q.courant':'Courant',
      'taille.plat':'Plat','taille.genou':'Genou','taille.taille':'Taille','taille.epaule':'Épaule','taille.tete':'Tête','taille.plus':'Plus haut',
      'visibilite.moins5':'Moins de 5 m','visibilite.5a10':'5 à 10 m','visibilite.10a20':'10 à 20 m','visibilite.plus20':'Plus de 20 m',
      'surface.lisse':'Lisse','surface.clapot':'Clapot','surface.agitee':'Agitée',
      'vent.aucun':'Aucun','vent.leger':'Léger','vent.moyen':'Moyen','vent.fort':'Fort',
      'eau.froide':'Froide','eau.fraiche':'Fraîche','eau.bonne':'Bonne','eau.chaude':'Chaude',
      'combi.aucune':'Aucune','combi.shorty':'Shorty','combi.3/2':'3/2','combi.4/3':'4/3','combi.5/4':'5/4 et plus',
      'foule.personne':'Personne','foule.quelques':'Quelques-uns','foule.monde':'Du monde','foule.bonde':'Bondé',
      'courant.aucun':'Aucun','courant.leger':'Léger','courant.fort':'Fort',
      note:'Ta session',noteAide:'De 1 à 5 vagues',pourNiveau:'Pour ton niveau','ressenti.cordes':'Dans mes cordes','ressenti.limite':'À ma limite','ressenti.trop':'Trop fort pour moi',
      points:'Points forts',alertes:'À savoir',troisMax:'3 au plus',
      'p.vagues_propres':'Vagues propres','p.longues_vagues':'Longues vagues','p.plusieurs_pics':'Plusieurs pics','p.vent_regulier':'Vent régulier','p.grand_plan_eau':'Grand plan d’eau',
      'p.eau_claire':'Eau claire','p.belle_faune':'Belle faune','p.beau_cadre':'Beau cadre','p.ambiance':'Ambiance sympa','p.peu_de_monde':'Peu de monde','p.acces_simple':'Accès simple','p.parking_proche':'Parking proche','p.snack_proche':'Snack proche',
      'a.courant_fort':'Courant fort','a.baine':'Baïne ou courant d’arrachement','a.rochers':'Rochers ou récif','a.oursins':'Oursins','a.meduses':'Méduses','a.foule_tendue':'Foule tendue','a.bateaux':'Bateaux ou jet-skis','a.eau_sale':'Eau sale après la pluie','a.vent_rafaleux':'Vent rafaleux','a.acces_difficile':'Accès difficile','a.parking_payant':'Parking payant',
      conseil:'Un conseil pour le prochain ?',conseilExemple:'Le parking du nord est gratuit avant 9 h.',facultatif:'facultatif',
      photos:'Photos',ajouterPhoto:'Ajouter',retirerPhoto:'Retirer la photo',photosAide:'Elles restent sur ton téléphone tant que tu ne partages pas.',
      garder:'Garder dans mon carnet',enregistre:'Session racontée, rangée dans ton carnet.',
      partager:'Partager avec la tribu',partageTitre:'Ils y étaient',partageSous:'Ton retour rejoint la fiche du spot, pour ceux qui y vont après toi.',
      age:'J’ai 15 ans ou plus et j’accepte les règles de la tribu.',regles:'Lire les règles',signer:'Signer avec mon pseudo « {0} »',signerAide:'Sinon : « {0} ».',
      anonyme:'Rider {0}',envoyer:'Partager',compteRequis:'Pour partager, connecte ton compte gratuit.',seConnecter:'Me connecter',
      envoye:'Partagé avec la tribu. Merci !',enFile:'Pas de réseau : ton retour partira tout seul.',photosVerif:'Tes photos s’afficheront après vérification.',conseilVerif:'Ton conseil s’affichera après relecture.',
      'err.deja_publie':'Déjà partagé pour ce jour.','err.conseil_refuse':'Ce conseil ne peut pas être publié : pas de lien, de numéro ni de mot blessant.',
      'err.retours_fermes':'Le partage est en pause. Ta session reste dans ton carnet.','err.rate_limited':'Trop d’envois d’un coup. Réessaie plus tard.',
      'err.compte_restreint':'Ton compte ne peut plus partager. Écris-nous.','err.regles_requises':'Coche la case pour partager.','err.compte':'Reconnecte ton compte pour partager.','err.pseudo_requis':'Choisis d’abord un pseudo dans ton profil.',
      'err.autre':'Le partage n’a pas marché. Ta session reste dans ton carnet.',
      raconter:'Raconter','carnet.prive':'Privée','carnet.file':'Envoi en attente','carnet.envoye':'Partagée','carnet.refuse':'Non publiée','carnet.masque':'Masquée',
      'err.retours_pleins':'Beaucoup de partages aujourd’hui. Ton retour partira tout seul plus tard.',conseilPrive:'Il reste dans ton carnet.',
      statutTitre:'Partagée avec la tribu',statutSous:'Ce que voient ceux qui ouvrent la fiche du spot.',chargement:'Chargement…',statutIndispo:'État indisponible pour l’instant.',
      'st.visible':'Visible sur la fiche du spot','st.masque':'Masquée : {0}','st.conseil.attente':'Conseil en relecture','st.conseil.publie':'Conseil publié',
      'st.conseil.refuse':'Conseil non publié : {0}','st.conseil.masque':'Conseil masqué : {0}','st.photos.validees':'Photos visibles : {0}','st.photos.attente':'Photos en vérification : {0}',
      'st.photos.refusee':'Photo non publiée : {0}',retirer:'Retirer de la tribu',retirerConfirmer:'Oui, retirer',retirerAide:'Il disparaît de la fiche du spot, photos comprises. Il reste dans ton carnet.',
      retire:'Retiré de la tribu. Il reste dans ton carnet.',
      'm.danger':'conseil jugé risqué','m.faux':'information fausse','m.insulte':'propos blessants','m.perso':'informations personnelles','m.pub':'publicité',
      'm.hors_sujet':'hors sujet','m.photo_personne':'une personne est reconnaissable','m.photo_qualite':'photo peu lisible','m.delai':'pas relu à temps',
      'm.signalements':'plusieurs signalements','m.autre':'contraire aux règles',
      maSession:'Ma session',aucunChoix:'Aucune condition notée'
    },
    en:{
      titre:'Tell us about your session',sous:'30 seconds, for your logbook.',etape:'{0} of 4',plusTard:'Later',continuer:'Continue',precedent:'Back',fermer:'Close',
      e1:'When and what',e2:'What you found',e2aide:'Skip what you don’t know.',e3:'How it felt',e4:'A tip, your photos',
      date:'Date',aujourdhui:'Today',hier:'Yesterday',autre:'Another day',moment:'Time of day',activite:'Activity',niveau:'Your level',
      'moment.matin':'Morning','moment.midi':'Midday','moment.soir':'Evening',
      'niveau.debutant':'Beginner','niveau.intermediaire':'Intermediate','niveau.expert':'Expert',
      'act.surf':'Surf','act.bodyboard':'Bodyboard','act.windsurf':'Windsurf','act.kitesurf':'Kitesurf','act.plongee':'Diving','act.snorkeling':'Snorkeling','act.baignade':'Swimming','act.kayak':'Kayak','act.paddle':'Paddleboard',
      'q.taille':'Waves','q.visibilite':'Visibility','q.surface':'Water surface','q.vent':'Wind','q.eau':'Water','q.combi':'Wetsuit','q.foule':'Crowd','q.courant':'Current',
      'taille.plat':'Flat','taille.genou':'Knee','taille.taille':'Waist','taille.epaule':'Shoulder','taille.tete':'Head','taille.plus':'Overhead',
      'visibilite.moins5':'Under 5 m','visibilite.5a10':'5 to 10 m','visibilite.10a20':'10 to 20 m','visibilite.plus20':'Over 20 m',
      'surface.lisse':'Glassy','surface.clapot':'Choppy','surface.agitee':'Rough',
      'vent.aucun':'None','vent.leger':'Light','vent.moyen':'Moderate','vent.fort':'Strong',
      'eau.froide':'Cold','eau.fraiche':'Cool','eau.bonne':'Nice','eau.chaude':'Warm',
      'combi.aucune':'None','combi.shorty':'Shorty','combi.3/2':'3/2','combi.4/3':'4/3','combi.5/4':'5/4 or more',
      'foule.personne':'Nobody','foule.quelques':'A few','foule.monde':'Busy','foule.bonde':'Packed',
      'courant.aucun':'None','courant.leger':'Light','courant.fort':'Strong',
      note:'Your session',noteAide:'From 1 to 5 waves',pourNiveau:'For your level','ressenti.cordes':'Within my limits','ressenti.limite':'At my limit','ressenti.trop':'Too much for me',
      points:'Highlights',alertes:'Good to know',troisMax:'3 at most',
      'p.vagues_propres':'Clean waves','p.longues_vagues':'Long rides','p.plusieurs_pics':'Several peaks','p.vent_regulier':'Steady wind','p.grand_plan_eau':'Lots of room',
      'p.eau_claire':'Clear water','p.belle_faune':'Great wildlife','p.beau_cadre':'Beautiful setting','p.ambiance':'Friendly vibe','p.peu_de_monde':'Few people','p.acces_simple':'Simple access','p.parking_proche':'Parking nearby','p.snack_proche':'Food nearby',
      'a.courant_fort':'Strong current','a.baine':'Rip current','a.rochers':'Rocks or reef','a.oursins':'Sea urchins','a.meduses':'Jellyfish','a.foule_tendue':'Tense line-up','a.bateaux':'Boats or jet skis','a.eau_sale':'Dirty water after rain','a.vent_rafaleux':'Gusty wind','a.acces_difficile':'Tricky access','a.parking_payant':'Paid parking',
      conseil:'A tip for the next person?',conseilExemple:'The north car park is free before 9 am.',facultatif:'optional',
      photos:'Photos',ajouterPhoto:'Add',retirerPhoto:'Remove photo',photosAide:'They stay on your phone unless you share.',
      garder:'Keep in my logbook',enregistre:'Session saved in your logbook.',
      partager:'Share with the tribe',partageTitre:'They were there',partageSous:'Your report goes on the spot page, for those who come after you.',
      age:'I am 15 or older and I accept the tribe rules.',regles:'Read the rules',signer:'Sign with my nickname “{0}”',signerAide:'Otherwise: “{0}”.',
      anonyme:'{0} rider',envoyer:'Share',compteRequis:'To share, sign in to your free account.',seConnecter:'Sign in',
      envoye:'Shared with the tribe. Thank you!',enFile:'No connection: your report will go out on its own.',photosVerif:'Your photos will appear once checked.',conseilVerif:'Your tip will appear once reviewed.',
      'err.deja_publie':'Already shared for that day.','err.conseil_refuse':'This tip can’t be published: no links, numbers or hurtful words.',
      'err.retours_fermes':'Sharing is paused. Your session stays in your logbook.','err.rate_limited':'Too many at once. Try again later.',
      'err.compte_restreint':'Your account can no longer share. Write to us.','err.regles_requises':'Tick the box to share.','err.compte':'Sign in again to share.','err.pseudo_requis':'Choose a nickname in your profile first.',
      'err.autre':'Sharing didn’t work. Your session stays in your logbook.',
      raconter:'Tell it','carnet.prive':'Private','carnet.file':'Waiting to send','carnet.envoye':'Shared','carnet.refuse':'Not published','carnet.masque':'Hidden',
      'err.retours_pleins':'Lots of shares today. Your report will go out by itself later.',conseilPrive:'It stays in your logbook.',
      statutTitre:'Shared with the tribe',statutSous:'What people see when they open the spot page.',chargement:'Loading…',statutIndispo:'Status unavailable for now.',
      'st.visible':'Visible on the spot page','st.masque':'Hidden: {0}','st.conseil.attente':'Tip being reviewed','st.conseil.publie':'Tip published',
      'st.conseil.refuse':'Tip not published: {0}','st.conseil.masque':'Tip hidden: {0}','st.photos.validees':'Photos visible: {0}','st.photos.attente':'Photos being checked: {0}',
      'st.photos.refusee':'Photo not published: {0}',retirer:'Remove from the tribe',retirerConfirmer:'Yes, remove it',retirerAide:'It leaves the spot page, photos included. It stays in your logbook.',
      retire:'Removed from the tribe. It stays in your logbook.',
      'm.danger':'tip judged risky','m.faux':'false information','m.insulte':'hurtful words','m.perso':'personal information','m.pub':'advertising',
      'm.hors_sujet':'off topic','m.photo_personne':'a person can be recognized','m.photo_qualite':'photo hard to read','m.delai':'not reviewed in time',
      'm.signalements':'several reports','m.autre':'against the rules',
      maSession:'My session',aucunChoix:'No conditions noted'
    },
    es:{
      titre:'Cuenta tu sesión',sous:'30 segundos, para tu cuaderno.',etape:'{0} de 4',plusTard:'Más tarde',continuer:'Continuar',precedent:'Atrás',fermer:'Cerrar',
      e1:'Cuándo y qué',e2:'Lo que viviste',e2aide:'Salta lo que no sepas.',e3:'Cómo te fue',e4:'Un consejo, tus fotos',
      date:'Fecha',aujourdhui:'Hoy',hier:'Ayer',autre:'Otro día',moment:'Momento',activite:'Actividad',niveau:'Tu nivel',
      'moment.matin':'Mañana','moment.midi':'Mediodía','moment.soir':'Tarde',
      'niveau.debutant':'Principiante','niveau.intermediaire':'Intermedio','niveau.expert':'Experto',
      'act.surf':'Surf','act.bodyboard':'Bodyboard','act.windsurf':'Windsurf','act.kitesurf':'Kitesurf','act.plongee':'Buceo','act.snorkeling':'Snorkel','act.baignade':'Baño','act.kayak':'Kayak','act.paddle':'Paddle surf',
      'q.taille':'Olas','q.visibilite':'Visibilidad','q.surface':'Superficie del agua','q.vent':'Viento','q.eau':'Agua','q.combi':'Neopreno','q.foule':'Gente','q.courant':'Corriente',
      'taille.plat':'Plano','taille.genou':'Rodilla','taille.taille':'Cintura','taille.epaule':'Hombro','taille.tete':'Cabeza','taille.plus':'Más alto',
      'visibilite.moins5':'Menos de 5 m','visibilite.5a10':'5 a 10 m','visibilite.10a20':'10 a 20 m','visibilite.plus20':'Más de 20 m',
      'surface.lisse':'Lisa','surface.clapot':'Picada','surface.agitee':'Agitada',
      'vent.aucun':'Nada','vent.leger':'Suave','vent.moyen':'Moderado','vent.fort':'Fuerte',
      'eau.froide':'Fría','eau.fraiche':'Fresca','eau.bonne':'Buena','eau.chaude':'Cálida',
      'combi.aucune':'Ninguno','combi.shorty':'Shorty','combi.3/2':'3/2','combi.4/3':'4/3','combi.5/4':'5/4 o más',
      'foule.personne':'Nadie','foule.quelques':'Algunos','foule.monde':'Bastante gente','foule.bonde':'Lleno',
      'courant.aucun':'Nada','courant.leger':'Suave','courant.fort':'Fuerte',
      note:'Tu sesión',noteAide:'De 1 a 5 olas',pourNiveau:'Para tu nivel','ressenti.cordes':'A mi alcance','ressenti.limite':'En mi límite','ressenti.trop':'Demasiado para mí',
      points:'Lo mejor',alertes:'A tener en cuenta',troisMax:'3 como máximo',
      'p.vagues_propres':'Olas limpias','p.longues_vagues':'Olas largas','p.plusieurs_pics':'Varios picos','p.vent_regulier':'Viento constante','p.grand_plan_eau':'Mucho espacio',
      'p.eau_claire':'Agua clara','p.belle_faune':'Mucha vida marina','p.beau_cadre':'Paisaje bonito','p.ambiance':'Buen ambiente','p.peu_de_monde':'Poca gente','p.acces_simple':'Acceso sencillo','p.parking_proche':'Aparcamiento cerca','p.snack_proche':'Comida cerca',
      'a.courant_fort':'Corriente fuerte','a.baine':'Corriente de resaca','a.rochers':'Rocas o arrecife','a.oursins':'Erizos','a.meduses':'Medusas','a.foule_tendue':'Pico tenso','a.bateaux':'Barcos o motos de agua','a.eau_sale':'Agua sucia tras la lluvia','a.vent_rafaleux':'Viento racheado','a.acces_difficile':'Acceso difícil','a.parking_payant':'Aparcamiento de pago',
      conseil:'¿Un consejo para el siguiente?',conseilExemple:'El aparcamiento norte es gratis antes de las 9.',facultatif:'opcional',
      photos:'Fotos',ajouterPhoto:'Añadir',retirerPhoto:'Quitar la foto',photosAide:'Se quedan en tu teléfono mientras no compartas.',
      garder:'Guardar en mi cuaderno',enregistre:'Sesión guardada en tu cuaderno.',
      partager:'Compartir con la tribu',partageTitre:'Estuvieron allí',partageSous:'Tu experiencia se suma a la ficha del spot, para quienes vengan después.',
      age:'Tengo 15 años o más y acepto las normas de la tribu.',regles:'Leer las normas',signer:'Firmar con mi apodo «{0}»',signerAide:'Si no: «{0}».',
      anonyme:'Rider {0}',envoyer:'Compartir',compteRequis:'Para compartir, conecta tu cuenta gratuita.',seConnecter:'Conectarme',
      envoye:'Compartido con la tribu. ¡Gracias!',enFile:'Sin conexión: tu experiencia se enviará sola.',photosVerif:'Tus fotos aparecerán tras revisarlas.',conseilVerif:'Tu consejo aparecerá tras revisarlo.',
      'err.deja_publie':'Ya compartido para ese día.','err.conseil_refuse':'Este consejo no se puede publicar: sin enlaces, números ni palabras hirientes.',
      'err.retours_fermes':'Compartir está en pausa. Tu sesión sigue en tu cuaderno.','err.rate_limited':'Demasiados envíos seguidos. Inténtalo más tarde.',
      'err.compte_restreint':'Tu cuenta ya no puede compartir. Escríbenos.','err.regles_requises':'Marca la casilla para compartir.','err.compte':'Vuelve a conectarte para compartir.','err.pseudo_requis':'Elige primero un apodo en tu perfil.',
      'err.autre':'No se pudo compartir. Tu sesión sigue en tu cuaderno.',
      raconter:'Contar','carnet.prive':'Privada','carnet.file':'Envío pendiente','carnet.envoye':'Compartida','carnet.refuse':'No publicada','carnet.masque':'Oculta',
      'err.retours_pleins':'Muchas publicaciones hoy. Tu experiencia saldrá sola más tarde.',conseilPrive:'Se queda en tu cuaderno.',
      statutTitre:'Compartida con la tribu',statutSous:'Lo que ven quienes abren la ficha del spot.',chargement:'Cargando…',statutIndispo:'Estado no disponible por ahora.',
      'st.visible':'Visible en la ficha del spot','st.masque':'Oculta: {0}','st.conseil.attente':'Consejo en revisión','st.conseil.publie':'Consejo publicado',
      'st.conseil.refuse':'Consejo no publicado: {0}','st.conseil.masque':'Consejo oculto: {0}','st.photos.validees':'Fotos visibles: {0}','st.photos.attente':'Fotos en revisión: {0}',
      'st.photos.refusee':'Foto no publicada: {0}',retirer:'Retirar de la tribu',retirerConfirmer:'Sí, retirar',retirerAide:'Desaparece de la ficha del spot, fotos incluidas. Se queda en tu cuaderno.',
      retire:'Retirada de la tribu. Se queda en tu cuaderno.',
      'm.danger':'consejo considerado arriesgado','m.faux':'información falsa','m.insulte':'palabras hirientes','m.perso':'datos personales','m.pub':'publicidad',
      'm.hors_sujet':'fuera de tema','m.photo_personne':'se reconoce a una persona','m.photo_qualite':'foto poco legible','m.delai':'no revisado a tiempo',
      'm.signalements':'varias denuncias','m.autre':'contrario a las normas',
      maSession:'Mi sesión',aucunChoix:'Sin condiciones anotadas'
    }
  };
  const LANGS=Object.keys(T);
  function t(lang,cle,...vals){
    const d=T[lang]||T.en;let s=d[cle];
    if(s==null)s=T.en[cle];
    if(s==null)return cle;
    return s.replace(/\{(\d)\}/g,(_,i)=>vals[+i]==null?'':String(vals[+i]));
  }
  /* Nom public d'un auteur qui ne signe pas : « Rider intermédiaire » (§ 1.2), dans la langue de l'écran. */
  function anonyme(lang,niveau){const n=t(lang,'niveau.'+niveau);return t(lang,'anonyme',lang==='fr'||lang==='es'?n.toLowerCase():n);}

  return {V,ACTIVITES,NIVEAUX,MOMENTS,RESSENTIS,QUESTIONS,POINTS,ALERTES,MOTS_RASSURANTS,MAX,REGLES_VERSION,AGE_MIN,LANGS,TEXTES:T,CHAMPS_ENVOI,
    questionsPour,pointsPour,alertesPour,jour,estJour,hier,jourValide,ecartJours,momentDe,nouvelId,jourSession,peutRaconter,etatCarnet,
    brouillon,nettoyerConseil,bascule,normaliser,manquants,valider,versServeur,lireReponse,lireMiens,appliquerStatut,MOTIFS,fileAjouter,fileRetirer,tailleCible,photosRestantes,t,anonyme};
});
