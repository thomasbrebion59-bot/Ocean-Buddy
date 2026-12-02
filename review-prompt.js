/* Note App Store native (version 1.6.0) : demande la fenêtre de note d’Apple au bon moment, rien d’autre.
   N’existe que dans l’app iPhone avec le plugin Swift OceanReview (ios/App/App/OceanReview.swift) : sur le site, sur
   Android et dans les apps 1.4 et 1.5 qui reçoivent ce code par mise à jour directe, ce fichier s’arrête tout de suite.
   - Les règles sont dans review-prompt-model.js. Ici : la lecture de l’écran (fenêtre ouverte, saisie, geste récent)
     et l’appel au plugin, toujours dans une minuterie après un changement d’écran, jamais dans le geste lui-même.
   - S’appuie sur window.OceanDemandes (une seule sollicitation par jour, toutes demandes confondues) : sans lui, rien.
   - Moments réussis : OceanNoteApp.reussite('session', {total}) et OceanNoteApp.reussite('voyage', {avant, apres}),
     posés dans app.js et trips.js ; la fiche ouverte à partir du 5e jour d’usage est vue ici (événement ocean:navigate).
   - OceanNoteApp.avisEnvoye() après l’envoi d’un avis : pas de demande de note dans les 48 h. Ne reçoit jamais la note.
   Rien ne part sur le réseau ; l’état reste sur l’appareil (clé ob_note_app_v1). */
(() => {
  'use strict';
  const M=window.ReviewPromptModel,cap=window.Capacitor;
  if(!M||!cap||typeof cap.isNativePlatform!=='function'||!cap.isNativePlatform()||cap.getPlatform?.()!=='ios')return;
  if(typeof cap.isPluginAvailable!=='function'||!cap.isPluginAvailable('OceanReview'))return;
  const plugin=cap.Plugins?.OceanReview||cap.registerPlugin?.('OceanReview');
  if(!plugin)return;

  const demandes=()=>{const D=window.OceanDemandes;return D&&typeof D.peutDemander==='function'&&typeof D.noter==='function'?D:null;};
  const read=()=>{let raw=null;try{raw=localStorage.getItem(M.KEY);}catch(_){}return M.lire(raw,Date.now());};
  const write=s=>{try{localStorage.setItem(M.KEY,JSON.stringify(s));}catch(_){}return s;};
  /* Chaque changement relit le stockage : un autre onglet, l’effacement des données ou une restauration passent avant. */
  const change=fn=>{if(!demandes())return;try{write(fn(read(),Date.now()));}catch(_){}};

  /* Fenêtres et feuilles connues de l’app (même liste que account-sync.js, plus Nouveautés, feuille d’avis, trophée,
     Poulpy, jeu, voyage plein écran, plan, liste d’Explorer), saisie en cours, message à l’écran, première ouverture. */
  const OPEN='.oba,.as-confirm,.as-news,.avis-wrap,.quiz-modal.open,.aqi.open,.app-update,.tb-cele,.tb-sheet-wrap,dialog[open],#chatSheet.open,#toast.show';
  function calm(){
    const d=document,b=d.body,a=d.activeElement;
    if(!b||d.querySelector(OPEN))return false;
    if(b.classList.contains('onb-open')||b.classList.contains('tb-celebrating')||d.documentElement.classList.contains('voyage-open'))return false;
    const onb=d.getElementById('onb');if(onb&&!onb.classList.contains('hide')&&onb.style.display!=='none')return false;
    if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'||a.isContentEditable))return false;
    try{if(window.OceanPlan?.isOpen?.()||window.OceanExploreList?.sheetOpen?.()||window.OceanSurf?.isOpen?.())return false;}catch(_){return false;}
    return true;
  }

  let liftedAt=0,lastGesture=0,timer=0,tries=0,busy=false;
  const gesture=()=>{lastGesture=Date.now();};
  for(const type of ['pointerdown','touchstart','keydown','wheel'])addEventListener(type,gesture,{capture:true,passive:true});
  document.addEventListener('scroll',gesture,{capture:true,passive:true});
  const cancel=()=>{clearTimeout(timer);timer=0;tries=0;};

  function check(expected){
    timer=0;
    if(busy||!liftedAt)return;
    const D=demandes();if(!D)return;
    const now=Date.now(),s=read();
    const d=M.decider(s,{now,depuisLancementMs:now-liftedAt,ecran:document.body?.dataset.screen,attendu:expected,
      visible:!document.hidden,calme:calm(),depuisGesteMs:now-lastGesture});
    if(!d.ok){if(M.PASSAGERES.includes(d.raison)&&tries++<4)timer=setTimeout(()=>check(expected),3000);return;}
    busy=true;
    Promise.resolve().then(()=>D.peutDemander('note')).then(allowed=>{
      if(allowed!==true)return;
      return Promise.resolve(plugin.request()).then(r=>{
        if(!r||r.demande!==true)return;
        write(M.demandeFaite(read(),Date.now()));
        try{D.noter('note');}catch(_){}
      },()=>{write(M.desarmer(read()));});
    }).catch(()=>{}).finally(()=>{busy=false;});
  }
  /* Moment calme : l’arrivée sur un écran principal, puis 2,5 s sans rien de plus. La fiche (écran « detail ») compte
     comme moment réussi à partir du 5e jour d’usage ; tout autre écran annule l’attente. */
  addEventListener('ocean:navigate',e=>{
    const screen=e&&e.detail;cancel();
    if(screen==='detail'){change((s,now)=>M.reussite(s,'fiche',null,now));return;}
    if(liftedAt&&M.ECRANS_CALMES.includes(screen)&&demandes()&&M.pret(read(),Date.now()).ok)timer=setTimeout(()=>check(screen),M.CALME_MS);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();else change(M.ouverture);});

  window.OceanNoteApp=Object.freeze({
    reussite(pourquoi,detail){if(M.MOMENTS.includes(pourquoi)&&pourquoi!=='fiche')change((s,now)=>M.reussite(s,pourquoi,detail,now));},
    avisEnvoye(){change(M.avisEnvoye);}
  });

  /* Démarrage : rien avant la levée du rideau (AGENTS.md) ; un jour d’usage est compté, aucune demande ici. */
  const start=()=>{liftedAt=Date.now();change(M.ouverture);};
  if(window.OceanBoot&&typeof OceanBoot.after==='function')OceanBoot.after(start);else addEventListener('ocean:home-ready',start,{once:true});
})();
