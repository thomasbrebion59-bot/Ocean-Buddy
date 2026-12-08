/* Ocean Buddy : « Ils y étaient », modèle PUR (aucun accès au DOM ni au réseau).
   Ce que voient les autres sur la fiche d'un spot : synthèse en grands chiffres et pastilles, retours récents filtrés par
   niveau, carte « Sur place ces dernières 24 h » dans Conditions, ligne d'alerte dans Sécurité, passeport public.
   Contrat du serveur : server/ob-api/RETOURS-CONTRAT.md (§ 0 règles, § 3 lecture, § 5 merci/signaler/masquer, § 7 passeport).
   Conception : Ocean-Buddy-orga-docs/prochaine-version/CONCEPTION-AVIS-SPOTS.md § 2 (ce que voient les autres) et § 3.
   Règles tenues ici, vérifiées par tests/spot-retours-model.test.js :
   - FERMÉ par défaut : toute réponse qui ne dit pas exactement ouvert:true donne « fermé » (rien de public ne s'affiche) ;
   - un retour ajoute de la prudence, jamais n'en retire : ce modèle ne produit ni niveau, ni jauge, ni verdict, ni
     classement ; le bandeau « Au-dessus de tes repères » ne se ferme pas, et sur un spot au-dessus des repères la
     prudence (« À savoir », ressenti des débutants) passe avant la moyenne et les points forts ;
   - pas de moyenne sous 5 retours, même si une réponse en contenait une ;
   - seul ce que le serveur renvoie s'affiche, champ par champ, après contrôle (rien d'inventé, aucun exemple ici) ;
   - photos : seulement les URL de photos validées du serveur (/api/v1/retours/photo?id=p_…), 3 au plus.
   Textes fr, en, es (repli anglais) ; les libellés des choix viennent de session-retour-model.js (mêmes mots partout). */
(function(root,factory){
  const SR=typeof module==='object'&&module.exports?require('./session-retour-model.js'):root.OceanSessionRetourModel;
  const api=factory(SR);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanSpotRetoursModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(SR)=>{
  'use strict';
  const ACTIVITES=['surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle'];
  const NIVEAUX=['debutant','intermediaire','expert'];
  const MOMENTS=['matin','midi','soir'];
  const RESSENTIS=['cordes','limite','trop'];
  /* Choix rapides : du plus calme au plus fort (l'ordre départage vers la prudence, comme le serveur). */
  const CHOIX={
    taille:['plat','genou','taille','epaule','tete','plus'],
    visibilite:['moins5','5a10','10a20','plus20'],
    surface:['lisse','clapot','agitee'],
    vent:['aucun','leger','moyen','fort'],
    eau:['chaude','bonne','fraiche','froide'],
    combi:['aucune','shorty','3/2','4/3','5/4'],
    foule:['personne','quelques','monde','bonde'],
    courant:['aucun','leger','fort']
  };
  const POINTS=['vagues_propres','longues_vagues','plusieurs_pics','vent_regulier','grand_plan_eau','eau_claire','belle_faune','beau_cadre','ambiance','peu_de_monde','acces_simple','parking_proche','snack_proche'];
  /* Seules ces alertes sont de la sécurité (couleur prudence, en tête) ; les autres sont des infos neutres. */
  const ALERTES_SECURITE=['courant_fort','baine','rochers','oursins','meduses','bateaux','eau_sale','vent_rafaleux'];
  const ALERTES=['courant_fort','baine','rochers','oursins','meduses','foule_tendue','bateaux','eau_sale','vent_rafaleux','acces_difficile','parking_payant'];
  const MOTIFS=['danger','faux','insulte','perso','pub','autre'];
  const NOTE_MIN=5;
  const PAGE=5;
  const VAGUES=['surf','bodyboard','kitesurf','windsurf'];
  const SOUS_EAU=['plongee','snorkeling'];
  const SURFACE=['baignade','paddle','kayak'];
  const RID=/^r_[a-z0-9]{16,32}$/,HID=/^[0-9a-f]{20}$/,PSEUDO=/^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/,SPOT=/^[a-z0-9][a-z0-9_-]{1,79}$/;
  const JOUR=/^\d{4}-\d{2}-\d{2}$/,PHOTO_URL=/^\/api\/v1\/retours\/photo\?id=p_[a-z0-9]{16,32}$/;
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const entier=(v,min=0,max=1e7)=>Number.isInteger(v)&&v>=min&&v<=max?v:null;
  const liste=(v,permis,max=3)=>Array.isArray(v)?[...new Set(v.filter(x=>permis.includes(x)))].slice(0,max):[];

  /* ---------- un retour public, contrôlé champ par champ ; null s'il n'a pas la bonne forme ---------- */
  function retourPublic(r){
    if(!isObj(r)||typeof r.id!=='string'||!RID.test(r.id))return null;
    const a=isObj(r.auteur)?r.auteur:{};
    if(typeof a.h!=='string'||!HID.test(a.h))return null;
    if(typeof r.date!=='string'||!JOUR.test(r.date))return null;
    if(!ACTIVITES.includes(r.activite)||!NIVEAUX.includes(a.niveau))return null;
    const note=entier(r.note,1,5);if(note===null||!RESSENTIS.includes(r.ressenti))return null;
    const pseudo=typeof a.pseudo==='string'&&PSEUDO.test(a.pseudo)?a.pseudo:null;
    const choix={};
    if(isObj(r.choix))for(const k of Object.keys(CHOIX))if(CHOIX[k].includes(r.choix[k]))choix[k]=r.choix[k];
    const conseil=typeof r.conseil==='string'&&r.conseil.trim()?r.conseil.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,140):null;
    const photos=Array.isArray(r.photos)?r.photos.filter(p=>isObj(p)&&typeof p.url==='string'&&PHOTO_URL.test(p.url)).slice(0,3).map(p=>({id:String(p.url.split('=')[1]),url:p.url})):[];
    return {id:r.id,auteur:{h:a.h,pseudo,niveau:a.niveau,fondateur:!!pseudo&&a.fondateur===true},date:r.date,
      moment:MOMENTS.includes(r.moment)?r.moment:null,activite:r.activite,choix,note,ressenti:r.ressenti,
      points:liste(r.points,POINTS),alertes:liste(r.alertes,ALERTES),conseil,photos,mercis:entier(r.mercis)||0};
  }
  function compte(c,valeurs){const out={};for(const v of valeurs)out[v]=isObj(c)?entier(c[v])||0:0;return out;}
  function synthese(s){
    if(!isObj(s))return null;
    const retours=entier(s.retours)||0;
    const note=retours>=NOTE_MIN&&typeof s.note==='number'&&s.note>=1&&s.note<=5?Math.round(s.note*10)/10:null;
    const ressenti={};for(const n of NIVEAUX)ressenti[n]=compte(isObj(s.ressenti)?s.ressenti[n]:null,RESSENTIS);
    const out={retours,auteurs:entier(s.auteurs)||0,note,ressenti};
    for(const k of Object.keys(CHOIX))if(k!=='combi')out[k]=compte(s[k],CHOIX[k]);
    out.combi=isObj(s.combi)&&CHOIX.combi.includes(s.combi.valeur)?{valeur:s.combi.valeur,n:entier(s.combi.n)||0,base:s.combi.base==='mois'?'mois':'annee'}:null;
    const paires=(l,permis)=>Array.isArray(l)?l.filter(x=>isObj(x)&&permis.includes(x.id)&&entier(x.n,1)).map(x=>({id:x.id,n:x.n})):[];
    out.alertes=paires(s.alertes,ALERTES);out.points=paires(s.points,POINTS);
    out.securite=isObj(s.securite)&&ALERTES.includes(s.securite.alerte)&&entier(s.securite.n,2)?{alerte:s.securite.alerte,n:s.securite.n}:null;
    const j=s.jour;
    out.jour=isObj(j)&&entier(j.n,1)?{n:j.n,taille:CHOIX.taille.includes(j.taille)?j.taille:null,foule:CHOIX.foule.includes(j.foule)?j.foule:null,alerte:ALERTES.includes(j.alerte)?j.alerte:null}:null;
    return out;
  }
  /* Réponse de GET /api/v1/retours. Tout ce qui n'est pas exactement « ouvert:true » est fermé. */
  function lireLecture(data){
    if(!isObj(data)||data.ouvert!==true)return {ouvert:false};
    if(data.ferme===true)return {ouvert:true,ferme:true,synthese:null,recents24h:[],recents:[],suite:null};
    const lire=l=>Array.isArray(l)?l.map(retourPublic).filter(Boolean):[];
    return {ouvert:true,ferme:false,synthese:synthese(data.synthese)||synthese({}),recents24h:lire(data.recents24h),recents:lire(data.recents),
      suite:typeof data.suite==='string'&&/^\d{4}-\d{2}-\d{2}\.r_[a-z0-9]{16,32}$/.test(data.suite)?data.suite:null,genere:entier(data.genere)||0};
  }
  /* GET /api/v1/retours/etat : {ouvert, photos, regles, ageMin…}. */
  function lireEtat(d){return isObj(d)&&d.ouvert===true?{ouvert:true,photos:d.photos===true,regles:typeof d.regles==='string'&&d.regles.length<=20?d.regles:'2026-12'}:{ouvert:false,photos:false};}

  /* ---------- ce que la personne a choisi de ne plus voir, et le filtre de niveau ---------- */
  const sansMasques=(l,masques)=>{const m=new Set(Array.isArray(masques)?masques:[]);return (l||[]).filter(r=>!m.has(r.auteur.h));};
  const parNiveau=(l,n)=>NIVEAUX.includes(n)?(l||[]).filter(r=>r.auteur.niveau===n):(l||[]).slice();
  function ajouterPage(avant,page){const vus=new Set((avant||[]).map(r=>r.id));return [...(avant||[]),...(page||[]).filter(r=>!vus.has(r.id))];}

  /* ---------- prudence ---------- */
  /* fitKind vient de SpotFitModel.fit (niveau du spot, jauge de danger, niveau de la personne) : rien n'est recalculé ici.
     Bandeau : « stretch » ou « above » ; il ne se ferme jamais. Ordre de prudence : spot « above », ou débutant sur un
     spot à 3 sur 4 et plus. */
  function prudence({fitKind,gaugeN,userLevel}){
    const g=Number.isFinite(gaugeN)?Math.max(1,Math.min(4,Math.round(gaugeN))):null;
    const bandeau=fitKind==='stretch'||fitKind==='above'?{kind:fitKind,danger:g,fermable:false}:null;
    const inverse=fitKind==='above'||(userLevel==='debutant'&&g!==null&&g>=3);
    return {bandeau,inverse,niveauRessenti:inverse?'debutant':(NIVEAUX.includes(userLevel)?userLevel:null)};
  }

  /* ---------- la synthèse en grands chiffres ---------- */
  /* Valeur la plus citée ; à égalité, la plus forte (la plus prudente). */
  function plusCite(c,ordre){let best=null,n=0;for(const v of ordre)if((c[v]||0)>0&&c[v]>=n){best=v;n=c[v];}return best?{valeur:best,n}:null;}
  function questionTaille(act){return SOUS_EAU.includes(act)?'visibilite':SURFACE.includes(act)?'surface':'taille';}
  function chiffres(s,act){
    if(!s||!s.retours)return [];
    const out=[{id:'retours',valeur:s.retours}];
    if(s.note!==null&&s.retours>=NOTE_MIN)out.push({id:'note',valeur:s.note});
    const q=questionTaille(act),t=plusCite(s[q]||{},CHOIX[q]);
    if(t)out.push({id:q,valeur:t.valeur,n:t.n});
    if(s.combi&&(VAGUES.includes(act)||act==='plongee'||!act))out.push({id:'combi',valeur:s.combi.valeur,base:s.combi.base});
    const f=plusCite(s.foule||{},CHOIX.foule);
    if(f)out.push({id:'foule',valeur:f.valeur,cran:CHOIX.foule.indexOf(f.valeur)+1});
    return out;
  }
  function ressentiDe(s,niveau){
    if(!s||!NIVEAUX.includes(niveau))return null;
    const c=s.ressenti[niveau],total=c.cordes+c.limite+c.trop;
    return total?{niveau,total,...c}:null;
  }
  /* Le chapitre tel qu'il s'affiche : blocs dans l'ordre, jamais d'écran vide. */
  function vueChapitre(lect,{fitKind,gaugeN,userLevel,filtre,masques,act}={}){
    if(!lect||!lect.ouvert)return {etat:'ferme'};
    const p=prudence({fitKind,gaugeN,userLevel});
    if(lect.ferme)return {etat:'spot_ferme',bandeau:p.bandeau};
    const s=lect.synthese,recents=parNiveau(sansMasques(lect.recents,masques),filtre);
    if(!s||!s.retours){
      return {etat:'vide',bandeau:p.bandeau,recents};
    }
    const blocs=p.inverse?['alertes','ressenti','chiffres','points']:['chiffres','alertes','points','ressenti'];
    return {etat:'plein',bandeau:p.bandeau,inverse:p.inverse,blocs,chiffres:chiffres(s,act),alertes:s.alertes,points:s.points,
      ressenti:ressentiDe(s,NIVEAUX.includes(filtre)?filtre:p.niveauRessenti),recents,suite:lect.suite};
  }
  /* Carte « Sur place ces dernières 24 h » : null sans retour frais (pas de case vide). */
  function carte24h(lect){
    if(!lect||!lect.ouvert||lect.ferme||!lect.synthese||!lect.synthese.jour)return null;
    const j=lect.synthese.jour;
    return {n:j.n,taille:j.taille,foule:j.foule,alerte:j.alerte};
  }
  /* Ligne ajoutée au chapitre Sécurité : une au plus, « Non vérifié ». */
  function ligneSecurite(lect){return lect&&lect.ouvert&&!lect.ferme&&lect.synthese&&lect.synthese.securite||null;}
  /* Filtre de niveau par défaut : celui de la personne, sinon « Tous ». */
  const filtreDefaut=userLevel=>NIVEAUX.includes(userLevel)?userLevel:'tous';

  /* ---------- « Merci, ça m'a aidé » ---------- */
  function basculerMerci(mes,id,oui){const s=new Set(Array.isArray(mes)?mes:[]);if(oui)s.add(id);else s.delete(id);return [...s].slice(-500);}

  /* ---------- passeport public (GET /api/v1/profil?pseudo=) et mon profil (GET/PUT /api/v1/profil/moi) ---------- */
  function lirePasseport(d){
    if(!isObj(d)||typeof d.pseudo!=='string'||!PSEUDO.test(d.pseudo))return null;
    return {pseudo:d.pseudo,activites:liste(d.activites,ACTIVITES,ACTIVITES.length),niveau:NIVEAUX.includes(d.niveau)?d.niveau:null,
      fondateur:d.fondateur===true,membreDepuis:typeof d.membreDepuis==='string'&&/^\d{4}-\d{2}$/.test(d.membreDepuis)?d.membreDepuis:null,
      retours:entier(d.retours)||0,mercis:entier(d.mercis)||0,
      spots:Array.isArray(d.spots)?d.spots.filter(x=>isObj(x)&&typeof x.id==='string'&&SPOT.test(x.id)&&entier(x.n,1)).slice(0,100).map(x=>({id:x.id,n:x.n,dernier:typeof x.dernier==='string'&&JOUR.test(x.dernier)?x.dernier:null})):[]};
  }
  function lireProfilMoi(d){
    if(!isObj(d))return null;
    const p=isObj(d.profil)?d.profil:null;
    return {ouvert:d.ouvert===true,aJour:d.aJour===true,regles:typeof d.regles==='string'?d.regles:'2026-12',
      profil:p?{pseudo:typeof p.pseudo==='string'&&PSEUDO.test(p.pseudo)?p.pseudo:null,activites:liste(p.activites,ACTIVITES,ACTIVITES.length),
        niveau:NIVEAUX.includes(p.niveau)?p.niveau:null,fondateur:p.fondateur===true,restreint:p.restreint===true}:null};
  }
  /* Corps de PUT /api/v1/profil/moi. La case « 15 ans et plus » et les règles sont exigées à la création. */
  function corpsProfil({pseudo,activites,niveau,cree,age,regles}){
    const p=String(pseudo??'').trim();
    const out={pseudo:p?p:null,activites:liste(activites,ACTIVITES,ACTIVITES.length),niveau:NIVEAUX.includes(niveau)?niveau:null};
    if(p&&!PSEUDO.test(p))return {ok:false,erreur:'pseudo_format'};
    if(!cree&&age!==true)return {ok:false,erreur:'age_requis'};
    if(age===true){out.age15=true;out.regles=String(regles||'2026-12');}
    return {ok:true,corps:out};
  }
  const pseudoValide=p=>typeof p==='string'&&PSEUDO.test(p);
  const ridValide=id=>typeof id==='string'&&RID.test(id);
  /* Une session du carnet sur ce spot, encore à raconter (30 jours) : « Sois le premier à raconter » l'ouvre. */
  function sessionARaconter(sessions,spotId,now){
    if(!Array.isArray(sessions)||!SR)return null;
    return sessions.find(s=>s&&s.id===spotId&&SR.peutRaconter(s,now))||null;
  }

  /* ---------- textes ---------- */
  const T={
    fr:{
      titre:'Ils y étaient',sur24:'Sur place ces dernières 24 h',mesure:'Ressenti, pas une mesure.',
      'n24.1':'1 membre ces dernières 24 h','n24.n':'{0} membres ces dernières 24 h',
      vide:'Sois le premier à raconter',videTexte:'Tes conditions du jour aideront ceux qui viennent après toi.',raconter:'Raconter ma session',
      spotFerme:'Les retours sont fermés sur ce spot.',
      'bandeau.titre':'Au-dessus de tes repères','bandeau.danger':'Danger {0} sur 4.','bandeau.texte':'Beaucoup de ces retours viennent de membres confirmés.',voirSecurite:'Voir la sécurité',
      'c.retours':'retours','c.retours1':'retour','c.note':'sur 5','note.ligne':'{0}/5 sur {1} retours','c.taille':'vagues','c.visibilite':'visibilité','c.surface':'surface','c.combi':'combi','c.combiAnnee':'combi sur l’année','c.foule':'au pic',
      alertes:'À savoir',points:'Points forts',
      'ressenti.titre':'Ressenti des {0}','ressenti.ligne':'{0} sur {1} : trop fort',
      'niv.tous':'Tous','pluriel.debutant':'débutants','pluriel.intermediaire':'intermédiaires','pluriel.expert':'experts',
      voirPlus:'Voir plus',filtreNiveau:'Filtrer par niveau',aucunNiveau:'Pas encore de retour à ce niveau.',
      pied:'Le ressenti d’une personne, un jour donné. Ni une prévision, ni un drapeau de baignade.',probleme:'Un problème ?',ecris:'Écris-nous.',
      'res.cordes':'Dans ses cordes','res.limite':'À sa limite','res.trop':'Trop fort pour son niveau',
      membre:'Un membre',fondateur:'Membre fondateur',fondateurCourt:'Fondateur',merci:'Merci, ça m’a aidé',options:'Plus d’options',signaler:'Signaler',masquer:'Masquer cet auteur',
      'motif.danger':'Conseil dangereux','motif.faux':'Faux ou trompeur','motif.insulte':'Insulte ou harcèlement','motif.perso':'Donnée personnelle','motif.pub':'Pub ou spam','motif.autre':'Autre',
      signalerTitre:'Signaler ce retour',signalerSous:'Choisis ce qui ne va pas. Ton signalement est lu par une personne.',precision:'Une précision ? (facultatif)',envoyer:'Envoyer',annuler:'Annuler',
      signale:'Merci, on regarde ça.',masque:'Tu ne verras plus les retours de ce membre.',compteRequis:'Connecte ton compte gratuit pour ça.',erreur:'Ça n’a pas marché. Réessaie plus tard.',
      'sec.ligne':'Signalé par des membres ce mois-ci : {0}.','sec.nonVerifie':'Non vérifié.',
      'jour.aujourdhui':'Aujourd’hui','jour.hier':'Hier','jour.il':'Il y a {0} jours',
      'moment.matin':'le matin','moment.midi':'à midi','moment.soir':'le soir',
      passeport:'Passeport',membreDepuis:'Membre depuis {0}',pRetours:'retours',pSpots:'spots',pMercis:'mercis reçus',tampons:'Ses spots',passeportVide:'Pas encore de spot raconté.',introuvable:'Ce profil n’est pas disponible.',
      monProfil:'Mon profil public',monProfilSous:'Ce que les autres voient quand tu signes.',pseudo:'Pseudo',pseudoAide:'3 à 20 caractères : lettres, chiffres, point, tiret.',sansPseudo:'Sans pseudo, tes retours restent anonymes.',
      activites:'Mes activités',niveau:'Mon niveau',age:'J’ai 15 ans ou plus et j’accepte les règles de la tribu.',regles:'Lire les règles',enregistrer:'Enregistrer',enregistre:'Profil enregistré.',
      creer:'Créer mon profil public',compteTexte:'Pour avoir un profil public, connecte ton compte gratuit.',seConnecter:'Me connecter',
      masques:'Membres masqués : {0}',toutReafficher:'Tout réafficher',reaffiches:'Les retours masqués sont de nouveau visibles.',voirMonPasseport:'Voir mon passeport',
      'err.pseudo_pris':'Ce pseudo est déjà pris.','err.pseudo_refuse':'Ce pseudo n’est pas accepté.','err.pseudo_format':'3 à 20 caractères : lettres sans accent, chiffres, point, tiret.','err.age_requis':'Coche la case pour continuer.','err.compte_restreint':'Ton compte ne peut plus publier. Écris-nous.',
      fermer:'Fermer',chargement:'Chargement'
    },
    en:{
      titre:'They were there',sur24:'On site in the last 24 h',mesure:'How it felt, not a measurement.',
      'n24.1':'1 member in the last 24 h','n24.n':'{0} members in the last 24 h',
      vide:'Be the first to tell',videTexte:'Your conditions of the day will help those who come after you.',raconter:'Tell my session',
      spotFerme:'Reports are closed on this spot.',
      'bandeau.titre':'Above your comfort zone','bandeau.danger':'Danger {0} out of 4.','bandeau.texte':'Many of these reports come from experienced members.',voirSecurite:'See safety',
      'c.retours':'reports','c.retours1':'report','c.note':'out of 5','note.ligne':'{0}/5 from {1} reports','c.taille':'waves','c.visibilite':'visibility','c.surface':'surface','c.combi':'wetsuit','c.combiAnnee':'wetsuit over the year','c.foule':'in the water',
      alertes:'Good to know',points:'Highlights',
      'ressenti.titre':'How {0} felt','ressenti.ligne':'{0} of {1}: too much',
      'niv.tous':'All','pluriel.debutant':'beginners','pluriel.intermediaire':'intermediates','pluriel.expert':'experts',
      voirPlus:'See more',filtreNiveau:'Filter by level',aucunNiveau:'No report at this level yet.',
      pied:'How one person felt on a given day. Not a forecast, not a swimming flag.',probleme:'A problem?',ecris:'Write to us.',
      'res.cordes':'Within their limits','res.limite':'At their limit','res.trop':'Too much for their level',
      membre:'A member',fondateur:'Founding member',fondateurCourt:'Founder',merci:'Thanks, this helped',options:'More options',signaler:'Report',masquer:'Hide this author',
      'motif.danger':'Dangerous tip','motif.faux':'False or misleading','motif.insulte':'Insult or harassment','motif.perso':'Personal data','motif.pub':'Ad or spam','motif.autre':'Other',
      signalerTitre:'Report this',signalerSous:'Choose what is wrong. A person reads every report.',precision:'Any detail? (optional)',envoyer:'Send',annuler:'Cancel',
      signale:'Thanks, we will look into it.',masque:'You will no longer see this member’s reports.',compteRequis:'Sign in to your free account for this.',erreur:'That didn’t work. Try again later.',
      'sec.ligne':'Reported by members this month: {0}.','sec.nonVerifie':'Not verified.',
      'jour.aujourdhui':'Today','jour.hier':'Yesterday','jour.il':'{0} days ago',
      'moment.matin':'in the morning','moment.midi':'at midday','moment.soir':'in the evening',
      passeport:'Passport',membreDepuis:'Member since {0}',pRetours:'reports',pSpots:'spots',pMercis:'thanks received',tampons:'Their spots',passeportVide:'No spot told yet.',introuvable:'This profile is not available.',
      monProfil:'My public profile',monProfilSous:'What others see when you sign.',pseudo:'Nickname',pseudoAide:'3 to 20 characters: letters, numbers, dot, dash.',sansPseudo:'Without a nickname, your reports stay anonymous.',
      activites:'My activities',niveau:'My level',age:'I am 15 or older and I accept the tribe rules.',regles:'Read the rules',enregistrer:'Save',enregistre:'Profile saved.',
      creer:'Create my public profile',compteTexte:'To have a public profile, sign in to your free account.',seConnecter:'Sign in',
      masques:'Hidden members: {0}',toutReafficher:'Show all again',reaffiches:'Hidden reports are visible again.',voirMonPasseport:'See my passport',
      'err.pseudo_pris':'This nickname is taken.','err.pseudo_refuse':'This nickname is not accepted.','err.pseudo_format':'3 to 20 characters: letters without accents, numbers, dot, dash.','err.age_requis':'Tick the box to continue.','err.compte_restreint':'Your account can no longer post. Write to us.',
      fermer:'Close',chargement:'Loading'
    },
    es:{
      titre:'Estuvieron allí',sur24:'En el lugar en las últimas 24 h',mesure:'Sensación, no una medición.',
      'n24.1':'1 miembro en las últimas 24 h','n24.n':'{0} miembros en las últimas 24 h',
      vide:'Sé el primero en contarlo',videTexte:'Tus condiciones del día ayudarán a quienes vengan después.',raconter:'Contar mi sesión',
      spotFerme:'Las experiencias están cerradas en este spot.',
      'bandeau.titre':'Por encima de tus referencias','bandeau.danger':'Peligro {0} de 4.','bandeau.texte':'Muchas de estas experiencias vienen de miembros con experiencia.',voirSecurite:'Ver la seguridad',
      'c.retours':'experiencias','c.retours1':'experiencia','c.note':'de 5','note.ligne':'{0}/5 en {1} experiencias','c.taille':'olas','c.visibilite':'visibilidad','c.surface':'superficie','c.combi':'neopreno','c.combiAnnee':'neopreno en el año','c.foule':'en el agua',
      alertes:'A tener en cuenta',points:'Lo mejor',
      'ressenti.titre':'Sensación de los {0}','ressenti.ligne':'{0} de {1}: demasiado',
      'niv.tous':'Todos','pluriel.debutant':'principiantes','pluriel.intermediaire':'intermedios','pluriel.expert':'expertos',
      voirPlus:'Ver más',filtreNiveau:'Filtrar por nivel',aucunNiveau:'Aún no hay experiencias de este nivel.',
      pied:'La sensación de una persona, un día concreto. Ni una previsión, ni una bandera de baño.',probleme:'¿Un problema?',ecris:'Escríbenos.',
      'res.cordes':'A su alcance','res.limite':'En su límite','res.trop':'Demasiado para su nivel',
      membre:'Un miembro',fondateur:'Miembro fundador',fondateurCourt:'Fundador',merci:'Gracias, me ayudó',options:'Más opciones',signaler:'Denunciar',masquer:'Ocultar a este autor',
      'motif.danger':'Consejo peligroso','motif.faux':'Falso o engañoso','motif.insulte':'Insulto o acoso','motif.perso':'Dato personal','motif.pub':'Publicidad o spam','motif.autre':'Otro',
      signalerTitre:'Denunciar esta experiencia',signalerSous:'Elige qué falla. Una persona lee cada denuncia.',precision:'¿Algún detalle? (opcional)',envoyer:'Enviar',annuler:'Cancelar',
      signale:'Gracias, lo revisamos.',masque:'Ya no verás las experiencias de este miembro.',compteRequis:'Conecta tu cuenta gratuita para esto.',erreur:'No funcionó. Inténtalo más tarde.',
      'sec.ligne':'Señalado por miembros este mes: {0}.','sec.nonVerifie':'No verificado.',
      'jour.aujourdhui':'Hoy','jour.hier':'Ayer','jour.il':'Hace {0} días',
      'moment.matin':'por la mañana','moment.midi':'a mediodía','moment.soir':'por la tarde',
      passeport:'Pasaporte',membreDepuis:'Miembro desde {0}',pRetours:'experiencias',pSpots:'spots',pMercis:'gracias recibidas',tampons:'Sus spots',passeportVide:'Aún no ha contado ningún spot.',introuvable:'Este perfil no está disponible.',
      monProfil:'Mi perfil público',monProfilSous:'Lo que ven los demás cuando firmas.',pseudo:'Apodo',pseudoAide:'De 3 a 20 caracteres: letras, números, punto, guion.',sansPseudo:'Sin apodo, tus experiencias son anónimas.',
      activites:'Mis actividades',niveau:'Mi nivel',age:'Tengo 15 años o más y acepto las normas de la tribu.',regles:'Leer las normas',enregistrer:'Guardar',enregistre:'Perfil guardado.',
      creer:'Crear mi perfil público',compteTexte:'Para tener un perfil público, conecta tu cuenta gratuita.',seConnecter:'Conectarme',
      masques:'Miembros ocultos: {0}',toutReafficher:'Mostrar todo de nuevo',reaffiches:'Las experiencias ocultas vuelven a verse.',voirMonPasseport:'Ver mi pasaporte',
      'err.pseudo_pris':'Este apodo ya está en uso.','err.pseudo_refuse':'Este apodo no se acepta.','err.pseudo_format':'De 3 a 20 caracteres: letras sin tilde, números, punto, guion.','err.age_requis':'Marca la casilla para continuar.','err.compte_restreint':'Tu cuenta ya no puede publicar. Escríbenos.',
      fermer:'Cerrar',chargement:'Cargando'
    }
  };
  const LANGS=Object.keys(T);
  /* Clé de ce module, sinon libellé partagé de session-retour-model.js (choix, pastilles, niveaux, activités). */
  function t(lang,cle,...vals){
    const d=T[lang]||T.en;let s=d[cle];
    if(s==null)s=T.en[cle];
    if(s==null&&SR){const v=SR.t(LANGS.includes(lang)?lang:'en',cle,...vals);if(v!==cle)return v;}
    if(s==null)return cle;
    return s.replace(/\{(\d)\}/g,(_,i)=>vals[+i]==null?'':String(vals[+i]));
  }
  /* Libellé d'une valeur de choix rapide (« taille.epaule » → « Épaule »). */
  const valeur=(lang,q,v)=>t(lang,q+'.'+v);
  /* « Aujourd'hui le matin », « Hier », « Il y a 3 jours », puis la date courte. */
  function quand(lang,date,moment,now){
    const d=new Date(date+'T12:00:00');if(isNaN(d))return '';
    const n=new Date(now);const jours=Math.round((Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())-Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);
    const loc={fr:'fr-FR',en:'en-US',es:'es-ES'}[lang]||'en-US';
    let j=jours<=0?t(lang,'jour.aujourdhui'):jours===1?t(lang,'jour.hier'):jours<7?t(lang,'jour.il',jours)
      :d.toLocaleDateString(loc,{day:'numeric',month:'short',year:d.getFullYear()===n.getFullYear()?undefined:'numeric'});
    return moment&&MOMENTS.includes(moment)?j+' '+t(lang,'moment.'+moment):j;
  }
  /* Nombre décimal dans la langue (4,3 en français et en espagnol, 4.3 en anglais). */
  const nombre=(lang,n)=>lang==='en'?String(n):String(n).replace('.',',');

  return {ACTIVITES,NIVEAUX,MOMENTS,RESSENTIS,CHOIX,POINTS,ALERTES,ALERTES_SECURITE,MOTIFS,NOTE_MIN,PAGE,LANGS,TEXTES:T,
    retourPublic,lireLecture,lireEtat,synthese,sansMasques,parNiveau,ajouterPage,prudence,plusCite,questionTaille,chiffres,ressentiDe,
    vueChapitre,carte24h,ligneSecurite,filtreDefaut,basculerMerci,lirePasseport,lireProfilMoi,corpsProfil,pseudoValide,ridValide,sessionARaconter,
    t,valeur,quand,nombre};
});
