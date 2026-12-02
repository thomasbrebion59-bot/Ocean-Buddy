/* Note App Store native (version 1.6.0) : règles pures (sans DOM ni réseau) du moment où l’app demande la fenêtre
   de note d’Apple. Utilisées par review-prompt.js, testées dans tests/review-prompt.test.js.
   - Un moment réussi « arme » la demande : la 2e session notée (« J’ai surfé ici »), un voyage qui atteint 2 spots,
     une fiche ouverte à partir du 5e jour d’usage. La demande part plus tard, à un moment calme, jamais dans le geste.
   - Jamais dans les 7 premiers jours, jamais au lancement, au plus 3 fois sur 365 jours et 120 jours au moins entre
     deux demandes (Apple plafonne aussi de son côté), jamais dans les 48 h qui suivent l’envoi d’un avis.
   - La décision ne dépend JAMAIS de la note donnée dans un avis (règle Apple 5.6.3) : aucune fonction ne la reçoit.
   État sur l’appareil seulement (clé ob_note_app_v1) : dates en millisecondes et un compteur de jours, rien d’autre. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReviewPromptModel=api;})(typeof window!=='undefined'?window:globalThis,()=>{
  'use strict';
  const H=3600e3,J=24*H;
  const KEY='ob_note_app_v1';
  const PREMIERS_JOURS_MS=7*J;
  const ECART_MIN_MS=120*J;
  const AN_MS=365*J,PAR_AN=3;
  const ARME_VALIDE_MS=72*H;
  const APRES_SUCCES_MS=20e3;
  const APRES_LANCEMENT_MS=30e3;
  const APRES_AVIS_MS=48*H;
  const CALME_MS=2500;
  const GESTE_MS=1500;
  const JOURS_FICHE=5,SESSIONS_MIN=2,ETAPES_MIN=2;
  const ECRANS_CALMES=Object.freeze(['home','spots','trips','profile']);
  const MOMENTS=Object.freeze(['session','voyage','fiche']);

  const date=v=>Number.isFinite(v)&&v>0?Math.floor(v):0;
  /* Jour local AAAA-MM-JJ : un « jour d’usage » suit le calendrier de la personne. */
  function jourLocal(ms){const d=new Date(ms),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
  function etatNeuf(now){return {v:1,debut:date(now),jours:0,jour:'',arme:null,demandes:[],avis:0};}
  /* Lecture tolérante : un stockage abîmé ou d’un autre format repart d’un état neuf (début = maintenant, donc
     7 jours d’attente de plus : on se trompe toujours dans le sens de ne pas demander). */
  function lire(raw,now){
    let d=null;try{d=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){d=null;}
    if(!d||typeof d!=='object'||Array.isArray(d)||d.v!==1||!date(d.debut))return etatNeuf(now);
    const arme=d.arme&&typeof d.arme==='object'&&MOMENTS.includes(d.arme.pourquoi)&&date(d.arme.le)?{pourquoi:d.arme.pourquoi,le:date(d.arme.le)}:null;
    const demandes=Array.isArray(d.demandes)?d.demandes.map(date).filter(Boolean).sort((a,b)=>a-b).slice(-PAR_AN):[];
    return {v:1,debut:Math.min(date(d.debut),date(now)||date(d.debut)),jours:Math.max(0,Math.min(100000,Math.floor(Number(d.jours)||0))),
      jour:typeof d.jour==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d.jour)?d.jour:'',arme,demandes,avis:date(d.avis)};
  }
  /* Ouverture de l’app (ou retour au premier plan) : compte un jour d’usage de plus si la date a changé. */
  function ouverture(s,now){const j=jourLocal(now);return s.jour===j?s:{...s,jour:j,jours:s.jours+1};}
  /* Un voyage actif vient d’atteindre ou de dépasser 2 spots (ajout, création avec plusieurs spots). Retirer une étape,
     archiver ou supprimer ne compte pas. */
  function voyagePret(avant,apres){
    const steps=t=>t&&Array.isArray(t.steps)?t.steps.length:0;
    const actif=t=>!!t&&typeof t==='object'&&!t.deleted&&!t.archived;
    const before=new Map((Array.isArray(avant)?avant:[]).filter(t=>t&&typeof t==='object').map(t=>[t.id,steps(t)]));
    return (Array.isArray(apres)?apres:[]).some(t=>actif(t)&&steps(t)>=ETAPES_MIN&&steps(t)>(before.get(t.id)||0));
  }
  /* Moment réussi : arme la demande (ou rafraîchit l’heure du moment). Seuls les champs listés sont lus dans « detail » :
     session {total}, voyage {avant, apres}, fiche (rien, le nombre de jours d’usage suffit). */
  function reussite(s,pourquoi,detail,now){
    const d=detail&&typeof detail==='object'?detail:{};
    const ok=pourquoi==='session'?Number(d.total)>=SESSIONS_MIN
      :pourquoi==='voyage'?voyagePret(d.avant,d.apres)
      :pourquoi==='fiche'?s.jours>=JOURS_FICHE:false;
    return ok?{...s,arme:{pourquoi,le:date(now)}}:s;
  }
  /* Un avis vient de partir : pas de demande de note dans les 48 h. Aucun argument : la note de l’avis n’entre jamais ici. */
  function avisEnvoye(s,now){return {...s,avis:date(now)};}
  const recentes=(s,now)=>s.demandes.filter(t=>now-t<AN_MS);
  /* Règles qui ne dépendent que de l’état : un moment armé, encore frais, et les plafonds de fréquence. */
  function pret(s,now){
    if(!s.arme)return {ok:false,raison:'pas_arme'};
    if(!Number.isFinite(now))return {ok:false,raison:'horloge'};
    if(now-s.arme.le>ARME_VALIDE_MS)return {ok:false,raison:'arme_perime'};
    if(now-s.arme.le<APRES_SUCCES_MS)return {ok:false,raison:'trop_tot_apres_succes'};
    if(now-s.debut<PREMIERS_JOURS_MS)return {ok:false,raison:'premiers_jours'};
    if(s.avis&&now-s.avis<APRES_AVIS_MS)return {ok:false,raison:'apres_avis'};
    const last=s.demandes.length?s.demandes[s.demandes.length-1]:0;
    if(last&&now-last<ECART_MIN_MS)return {ok:false,raison:'ecart_120j'};
    if(recentes(s,now).length>=PAR_AN)return {ok:false,raison:'trois_par_an'};
    return {ok:true,raison:'ok'};
  }
  /* Décision complète au moment calme. ctx : now, depuisLancementMs (depuis la levée du rideau), ecran (écran affiché),
     attendu (écran où le moment calme a été programmé), visible, calme (aucune fenêtre, saisie ni message à l’écran),
     depuisGesteMs (depuis le dernier toucher, clavier ou défilement). Tout ce qui n’est pas un booléen vrai compte comme non. */
  function decider(s,ctx){
    const c=ctx&&typeof ctx==='object'?ctx:{};
    const p=pret(s,c.now);if(!p.ok)return p;
    if(!(c.depuisLancementMs>=APRES_LANCEMENT_MS))return {ok:false,raison:'lancement'};
    if(!ECRANS_CALMES.includes(c.ecran)||c.ecran!==c.attendu)return {ok:false,raison:'ecran'};
    if(c.visible!==true)return {ok:false,raison:'cache'};
    if(c.calme!==true)return {ok:false,raison:'pas_calme'};
    if(!(c.depuisGesteMs>=GESTE_MS))return {ok:false,raison:'geste'};
    return {ok:true,raison:'ok'};
  }
  /* Raisons passagères : on réessaie un peu plus tard sur le même écran. Les autres attendent le prochain moment. */
  const PASSAGERES=Object.freeze(['pas_calme','geste','lancement']);
  /* Le système a reçu la demande : on la compte et le moment armé est consommé. */
  function demandeFaite(s,now){return {...s,arme:null,demandes:[...recentes(s,now),date(now)].slice(-PAR_AN)};}
  function desarmer(s){return s.arme?{...s,arme:null}:s;}
  return {KEY,PREMIERS_JOURS_MS,ECART_MIN_MS,AN_MS,PAR_AN,ARME_VALIDE_MS,APRES_SUCCES_MS,APRES_LANCEMENT_MS,APRES_AVIS_MS,
    CALME_MS,GESTE_MS,JOURS_FICHE,SESSIONS_MIN,ETAPES_MIN,ECRANS_CALMES,MOMENTS,PASSAGERES,
    jourLocal,etatNeuf,lire,ouverture,voyagePret,reussite,avisEnvoye,pret,decider,demandeFaite,desarmer};
});
