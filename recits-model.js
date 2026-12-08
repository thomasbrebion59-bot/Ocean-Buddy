/* Ocean Buddy : récits (« Raconte ta session » et « Ils y étaient »), modèle PUR de la façade window.OceanRecits (recits.js).
   Aucun accès au DOM, au réseau ni au stockage : chaque fonction reçoit ses données et rend une valeur neuve.
   Contrat de l'interface : docs/interface/CONTRAT-MOTEUR.md, partie M3. Contrat du serveur : server/ob-api/RETOURS-CONTRAT.md
   (§ 3 lecture, § 4 publier, § 5 signaler et masquer). Tests : tests/contrat-m3.test.js.
   Règles tenues ici :
   - fermé par défaut : seule une réponse qui dit exactement ouvert:true ouvre quelque chose ;
   - jamais d'exception sur une donnée de travers : on rend null, {etat:'ferme'}, {ok:false,…} ou une liste vide ;
   - un récit gardé est d'abord privé (« Moi seul ») ; rien n'est inventé, aucune liste vide n'est présentée comme réelle.
   Listes de valeurs : celles de spot-retours-model.js (mêmes que le serveur) ; issue d'un envoi : session-retour-model.js. */
(function(root,factory){
  const enNode=typeof module==='object'&&module.exports;
  const dep=()=>({
    SRM:enNode?require('./spot-retours-model.js'):root.OceanSpotRetoursModel,
    SR:enNode?require('./session-retour-model.js'):root.OceanSessionRetourModel
  });
  const api=factory(dep);
  if(enNode)module.exports=api;else root.OceanRecitsModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,(dep)=>{
  'use strict';
  /* Les modèles voisins sont lus au moment de l'appel (ordre de chargement des scripts libre). */
  let deps=null;
  const D=()=>{if(!deps||!deps.SRM||!deps.SR){try{deps=dep();}catch(_){deps={};}}return deps||{};};

  const V=1;
  const CLE='ob_recits_v1';                 /* même clé que le bouchon local du lot F (raconter-local.js) */
  const CLE_MASQUES='oceanbuddy_retours_masques_v1',CLE_ATTENTE='oceanbuddy_retours_masques_attente_v1'; /* celles de spot-retours.js */
  const CLES_ETAT=['ob_retours_ouvert_vue','ob_retours_ouvert']; /* dernières réponses de GET /retours/etat (sessionStorage) */
  const MAX={gardes:200,file:5,masques:500,attente:100,precision:300,conseilMin:3,conseil:140};
  const FRAIS_MS=3e5;                       /* une réponse de GET /retours/etat de moins de 5 minutes ne se relit pas */
  const MOTIFS=['danger','faux','insulte','perso','pub','autre'];
  const ACTIVITES=['surf','bodyboard','windsurf','kitesurf','plongee','snorkeling','baignade','kayak','paddle'];
  const NIVEAUX=['debutant','intermediaire','expert'];
  const MOMENTS=['matin','midi','soir'];
  const RESSENTIS=['cordes','limite','trop'];
  const CHOIX={
    taille:['plat','genou','taille','epaule','tete','plus'],visibilite:['moins5','5a10','10a20','plus20'],surface:['lisse','clapot','agitee'],
    vent:['aucun','leger','moyen','fort'],eau:['chaude','bonne','fraiche','froide'],combi:['aucune','shorty','3/2','4/3','5/4'],
    foule:['personne','quelques','monde','bonde'],courant:['aucun','leger','fort']
  };
  const POINTS=['vagues_propres','longues_vagues','plusieurs_pics','vent_regulier','grand_plan_eau','eau_claire','belle_faune','beau_cadre','ambiance','peu_de_monde','acces_simple','parking_proche','snack_proche'];
  const ALERTES=['courant_fort','baine','rochers','oursins','meduses','foule_tendue','bateaux','eau_sale','vent_rafaleux','acces_difficile','parking_payant'];
  const ETATS_ENVOI=['envoye','file','prive','refuse'];
  const RID=/^r_[a-z0-9]{16,32}$/,HID=/^[0-9a-f]{20}$/,SPOT=/^[a-z0-9][a-z0-9_-]{1,79}$/,JOUR=/^(\d{4})-(\d\d)-(\d\d)$/,RAISON=/^[a-z0-9_]{1,40}$/;
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const absent=v=>v===undefined||v===null;
  const ts=v=>Number.isFinite(v)&&v>0?v:0;

  function jourReel(s){
    const m=typeof s==='string'?JOUR.exec(s):null;if(!m)return false;
    const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
    return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3];
  }
  const nettoyer=t=>String(t??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
  const nonValide=champ=>({ok:false,erreur:'champ_invalide',champ});

  /* ---------- un récit, au format exact de POST /retours (§ 4) ----------
     {ok:true, recit} ou {ok:false, erreur:'champ_invalide', champ}. Mêmes règles que validerRetour du serveur, sauf la fenêtre
     des 30 jours : un récit gardé pour soi peut être plus ancien (le serveur refusera seulement son partage). */
  function normaliser(r){
    if(!isObj(r))return nonValide('forme');
    if(typeof r.id!=='string'||!RID.test(r.id))return nonValide('id');
    if(typeof r.spot!=='string'||!SPOT.test(r.spot))return nonValide('spot');
    if(!jourReel(r.date))return nonValide('date');
    if(!absent(r.moment)&&!MOMENTS.includes(r.moment))return nonValide('moment');
    if(!ACTIVITES.includes(r.activite))return nonValide('activite');
    if(!NIVEAUX.includes(r.niveau))return nonValide('niveau');
    if(!Number.isInteger(r.note)||r.note<1||r.note>5)return nonValide('note');
    if(!RESSENTIS.includes(r.ressenti))return nonValide('ressenti');
    const choix={};
    if(!absent(r.choix)){
      if(!isObj(r.choix))return nonValide('choix');
      for(const k of Object.keys(r.choix)){
        if(!Object.prototype.hasOwnProperty.call(CHOIX,k))return nonValide('choix');
        const v=r.choix[k];if(absent(v))continue;     /* « Je ne sais pas » */
        if(!CHOIX[k].includes(v))return nonValide('choix');
        choix[k]=v;
      }
    }
    const liste=(v,permis)=>{
      if(absent(v))return [];
      if(!Array.isArray(v)||v.length>3||new Set(v).size!==v.length||!v.every(x=>permis.includes(x)))return null;
      return v.slice();
    };
    const points=liste(r.points,POINTS);if(!points)return nonValide('points');
    const alertes=liste(r.alertes,ALERTES);if(!alertes)return nonValide('alertes');
    if(!absent(r.signe)&&typeof r.signe!=='boolean')return nonValide('signe');
    let conseil=null;
    if(!absent(r.conseil)){
      if(typeof r.conseil!=='string')return nonValide('conseil');
      const c=nettoyer(r.conseil);
      if(c&&(c.length<MAX.conseilMin||c.length>MAX.conseil))return nonValide('conseil');
      conseil=c||null;
    }
    return {ok:true,recit:{id:r.id,spot:r.spot,date:r.date,moment:absent(r.moment)?null:r.moment,activite:r.activite,niveau:r.niveau,
      choix,note:r.note,ressenti:r.ressenti,points,alertes,signe:r.signe===true,conseil}};
  }

  /* ---------- stock local (clé ob_recits_v1) : {v:1, recits:[recit…], envois:{[id]:{etat, raison?, le}}} ----------
     Lecture tolérante : texte JSON, objet, ou simple tableau de récits (forme du bouchon local). Ce qui est douteux est ignoré. */
  /* Compte d'un récit en file : la marque de session du compte connecté au moment de l'envoi (OceanAccount.state().sid),
     ou null sans compte. Une file n'est vidée que sous le même compte (voir aEnvoyer et isolerFile). */
  const COMPTE=/^[A-Za-z0-9_-]{8,64}$/;
  const compteValide=c=>typeof c==='string'&&COMPTE.test(c)?c:null;
  function lireEnvoi(e){
    if(!isObj(e)||!ETATS_ENVOI.includes(e.etat))return null;
    const out={etat:e.etat,le:ts(e.le)};
    if(typeof e.raison==='string'&&RAISON.test(e.raison))out.raison=e.raison;
    if(e.etat==='file')out.compte=compteValide(e.compte);
    return out;
  }
  function lireStock(brut){
    let d=brut;
    if(typeof d==='string'){try{d=JSON.parse(d);}catch(_){d=null;}}
    const tableau=Array.isArray(d)?d:isObj(d)&&Array.isArray(d.recits)?d.recits:[];
    const vus=new Set(),recits=[];
    for(const x of tableau.slice(-MAX.gardes*2)){
      const n=normaliser(isObj(x)&&isObj(x.recit)?x.recit:x);
      if(!n.ok)continue;
      if(vus.has(n.recit.id)){const i=recits.findIndex(r=>r.id===n.recit.id);recits.splice(i,1);}
      vus.add(n.recit.id);recits.push(n.recit);
    }
    const garde=recits.slice(-MAX.gardes);
    const envois={};
    if(isObj(d)&&isObj(d.envois))for(const r of garde){const e=lireEnvoi(d.envois[r.id]);if(e)envois[r.id]=e;}
    return {v:V,recits:garde,envois};
  }
  /* Ajoute (ou remplace) un récit ; le plus récent en dernier, 200 au plus. L'état d'envoi d'un récit déjà gardé reste. */
  function garderDans(stock,recit){
    const s=lireStock(stock);
    const n=normaliser(recit);if(!n.ok)return s;
    const recits=s.recits.filter(r=>r.id!==n.recit.id);recits.push(n.recit);
    const garde=recits.slice(-MAX.gardes),ids=new Set(garde.map(r=>r.id)),envois={};
    for(const id of Object.keys(s.envois))if(ids.has(id))envois[id]=s.envois[id];
    return {v:V,recits:garde,envois};
  }
  const trouver=(stock,id)=>lireStock(stock).recits.find(r=>r.id===id)||null;
  /* Range l'issue d'un envoi. File de 5 au plus : au-delà, le plus ancien sort de la file et redevient privé (« file_pleine »).
     compte : la marque du compte connecté (null sans compte), retenue pour un récit mis en file. */
  function marquerEnvoi(stock,id,issue,maintenant,compte){
    const s=lireStock(stock);
    if(!s.recits.some(r=>r.id===id)||!isObj(issue)||!ETATS_ENVOI.includes(issue.etat))return s;
    const envois={...s.envois};
    const e={etat:issue.etat,le:ts(maintenant)};
    if(typeof issue.raison==='string'&&RAISON.test(issue.raison))e.raison=issue.raison;
    if(e.etat==='file')e.compte=compteValide(compte);
    envois[id]=e;
    const file=Object.keys(envois).filter(k=>envois[k].etat==='file').sort((a,b)=>envois[a].le-envois[b].le||(a===id?1:b===id?-1:0));
    for(const k of file.slice(0,Math.max(0,file.length-MAX.file)))envois[k]={etat:'prive',raison:'file_pleine',le:ts(maintenant)};
    return {v:V,recits:s.recits,envois};
  }
  /* Récits en attente d'envoi sous ce compte (null : sans compte), du plus ancien au plus récent. Un récit mis en file sous
     un autre compte (ou sans compte) n'en fait jamais partie : il ne doit pas partir sous le nom d'une autre personne. */
  function aEnvoyer(stock,compte){
    const s=lireStock(stock),c=compteValide(compte);
    return s.recits.filter(r=>s.envois[r.id]&&s.envois[r.id].etat==='file'&&s.envois[r.id].compte===c).sort((a,b)=>s.envois[a.id].le-s.envois[b.id].le);
  }
  /* Les récits en file sous un autre compte que celui-ci sortent de la file : ils restent gardés, privés (« compte_change »).
     Fermé par défaut : l'auteur pourra les renvoyer lui-même, rien ne part à sa place. */
  function isolerFile(stock,compte,maintenant){
    const s=lireStock(stock),c=compteValide(compte),envois={...s.envois};
    for(const id of Object.keys(envois))if(envois[id].etat==='file'&&envois[id].compte!==c)envois[id]={etat:'prive',raison:'compte_change',le:ts(maintenant)};
    return {v:V,recits:s.recits,envois};
  }

  /* ---------- envoi : corps de POST /retours, puis lecture de la réponse ---------- */
  function corpsEnvoi(recit,regles){
    const n=normaliser(recit);if(!n.ok)return null;
    const b={...n.recit};
    if(typeof regles==='string'&&/^[A-Za-z0-9._-]{1,20}$/.test(regles))b.regles=regles;
    return b;
  }
  /* Même forme que OceanSessionRetourModel.lireReponse : {etat:'envoye'|'file'|'prive'|'refuse', raison?, detail?}. */
  function issueEnvoi(status,body){
    const SR=D().SR;
    let r=null;
    try{if(SR&&typeof SR.lireReponse==='function')r=SR.lireReponse(Number(status)||0,body);}catch(_){r=null;}
    if(!isObj(r)||!ETATS_ENVOI.includes(r.etat)){
      const s=Number(status)||0;
      r=s===200||s===201?{etat:'envoye'}:s===0||s>=500?{etat:'file',raison:'reseau'}:{etat:'refuse',raison:'http_'+s};
    }
    const out={etat:r.etat};
    if(typeof r.raison==='string')out.raison=r.raison;
    if(typeof r.detail==='string')out.detail=r.detail;
    return out;
  }

  /* ---------- lecture d'un spot : {etat:'ferme'} | {etat:'vide'} | {etat:'plein', recits, synthese, suite} ----------
     lecture : la sortie de OceanSpotRetoursModel.lireLecture (ou la réponse brute de GET /retours, relue ici).
     Spot fermé aux retours : {etat:'ferme', raison:'spot_ferme'}. Sans récit (ou tous masqués) : {etat:'vide'}. */
  function vueListe(lecture,masques){
    try{
      if(!isObj(lecture)||lecture.ouvert!==true)return {etat:'ferme'};
      if(lecture.ferme===true)return {etat:'ferme',raison:'spot_ferme'};
      const SRM=D().SRM;
      /* Sans le modèle des retours, rien ne peut être contrôlé : fermé (jamais un « vide » qui serait faux). */
      if(!SRM||typeof SRM.retourPublic!=='function')return {etat:'ferme'};
      const pub=r=>SRM.retourPublic(r);
      const m=new Set(Array.isArray(masques)?masques.filter(h=>typeof h==='string'):[]);
      const vus=new Set(),recits=[];
      for(const l of [lecture.recents24h,lecture.recents])for(const x of Array.isArray(l)?l:[]){
        const r=pub(x);if(!r||vus.has(r.id)||m.has(r.auteur.h))continue;
        vus.add(r.id);recits.push(r);
      }
      if(!recits.length)return {etat:'vide'};
      const out={etat:'plein',recits,synthese:isObj(lecture.synthese)?lecture.synthese:null,
        suite:typeof lecture.suite==='string'?lecture.suite:null};
      if(ts(lecture.horsLigne))out.horsLigne=lecture.horsLigne;
      return out;
    }catch(_){return {etat:'ferme'};}
  }

  /* ---------- signaler (§ 5) ---------- */
  const motifValide=m=>MOTIFS.includes(m);
  function corpsSignalement(id,motif,precision){
    if(typeof id!=='string'||!RID.test(id)||!motifValide(motif))return null;
    if(!absent(precision)&&typeof precision!=='string')return null;
    const p=nettoyer(precision).slice(0,MAX.precision);
    return p?{retour:id,motif,precision:p}:{retour:id,motif};
  }
  const code=body=>isObj(body)&&typeof body.error==='string'&&RAISON.test(body.error)?body.error:null;
  function erreurReseau(status,body){
    const s=Number(status)||0;
    if(s===0)return 'reseau';
    if(s===404)return 'introuvable';
    if(s===429)return 'rate_limited';
    if(s===401)return 'compte';
    if(s===503)return code(body)||'retours_fermes';
    if(s===400)return code(body)||'champ_invalide';
    return code(body)||'http_'+s;
  }
  function issueSignaler(status,body){
    const s=Number(status)||0;
    return s===200||s===202?{ok:true}:{ok:false,erreur:erreurReseau(s,body)};
  }

  /* ---------- masquer (§ 5) : un auteur (empreinte publique, 20 caractères) ou un récit (r_…) ----------
     carte : {[idRecit]: empreinte} des récits déjà lus, pour masquer tout de suite sur l'appareil. Rend {id, h} ou null. */
  function cibleMasque(x,carte){
    const c=isObj(carte)?carte:{};
    let id=null,h=null;
    if(typeof x==='string'){if(RID.test(x))id=x;else if(HID.test(x))h=x;}
    else if(isObj(x)){
      if(typeof x.id==='string'&&RID.test(x.id))id=x.id;
      const a=isObj(x.auteur)?x.auteur.h:x.h;
      if(typeof a==='string'&&HID.test(a))h=a;
    }
    if(id&&!h&&typeof c[id]==='string'&&HID.test(c[id]))h=c[id];
    return id||h?{id,h}:null;
  }
  const ajouterA=(liste,v,max,test)=>{
    const l=Array.isArray(liste)?liste.filter(test):[];
    return v&&test(v)?[...new Set([...l,v])].slice(-max):l;
  };
  const ajouterMasque=(liste,h)=>ajouterA(liste,h,MAX.masques,x=>typeof x==='string'&&HID.test(x));
  const ajouterAttente=(liste,id)=>ajouterA(liste,id,MAX.attente,x=>typeof x==='string'&&RID.test(x));
  /* POST /blocages : 200 = fait ; 404 = introuvable ; panne, limite ou compte à reconnecter = gardé pour plus tard. */
  function issueMasquer(status,body){
    const s=Number(status)||0;
    if(s===200)return {ok:true};
    if(s===404)return {ok:false,erreur:'introuvable'};
    if(s===400)return {ok:false,erreur:code(body)||'champ_invalide'};
    if(s===0||s===401||s===429||s>=500)return {ok:true,enAttente:true};
    return {ok:false,erreur:code(body)||'http_'+s};
  }

  /* ---------- état du service, lu de façon synchrone ----------
     reponses : [{t, v:{ouvert}} …] (mémoire de la façade, sessionStorage de spot-retours.js et de session-retour.js).
     La plus récente l'emporte. Rien de lisible : fermé. */
  function etatDepuis(reponses,maintenant){
    let best=null;
    for(const r of Array.isArray(reponses)?reponses:[]){
      let x=r;if(typeof x==='string'){try{x=JSON.parse(x);}catch(_){x=null;}}
      if(!isObj(x)||!ts(x.t)||!isObj(x.v))continue;
      if(!best||x.t>best.t)best=x;
    }
    if(!best)return {etat:'ferme',perime:true,t:0};
    return {etat:best.v.ouvert===true?'ouvert':'ferme',perime:!(ts(maintenant)-best.t<FRAIS_MS),t:best.t,regles:typeof best.v.regles==='string'?best.v.regles:undefined};
  }

  return {V,CLE,CLE_MASQUES,CLE_ATTENTE,CLES_ETAT,MAX,FRAIS_MS,MOTIFS,ACTIVITES,NIVEAUX,MOMENTS,RESSENTIS,CHOIX,POINTS,ALERTES,
    normaliser,lireStock,garderDans,trouver,marquerEnvoi,aEnvoyer,isolerFile,compteValide,corpsEnvoi,issueEnvoi,vueListe,motifValide,corpsSignalement,
    issueSignaler,cibleMasque,ajouterMasque,ajouterAttente,issueMasquer,etatDepuis};
});
