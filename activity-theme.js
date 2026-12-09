/* Thème d’activité : pose html[data-act] (accent du sport, jetons de activity-theme.css) et la pastille de la barre
   du haut. OceanTheme.set(id) est appelé par setSport() quand l’écran est couvert par la transition, et au démarrage
   pour retrouver l’activité enregistrée. La couche d’ambiance #actAmb (rayons, vagues, particules) n’existe plus :
   boucle permanente sans lien avec un écran ni une donnée (DIRECTION.md § 2.4 et § 5.6). */
(() => {
  'use strict';
  /* Couleur de la barre d’état (meta theme-color) : --t-page de chaque palette (activity-theme.css). Le sport ne
     teinte plus le fond : c’est le sable de --ob-fond partout. Cette table sert aussi de liste des activités connues.
     tests/activity-palette.test.mjs vérifie l’égalité avec les palettes. */
  const COLORS={surf:'#fef9eb',bodyboard:'#fef9eb',baignade:'#fef9eb',paddle:'#fef9eb',kayak:'#fef9eb',snorkeling:'#fef9eb',plongee:'#fef9eb',kitesurf:'#fef9eb',windsurf:'#fef9eb'};
  let cur='';
  const root=document.documentElement;
  function chip(id){
    let c=document.getElementById('actChip');
    if(!c){
      const t=document.querySelector('.app-chrome .chrome-title');if(!t)return;
      c=document.createElement('button');c.id='actChip';c.type='button';c.className='act-chip';
      c.onclick=()=>{try{openActivityGate();}catch(_){}};
      t.after(c);
    }
    if(!id)return;
    const s=(typeof SPORTMAP!=='undefined'?SPORTMAP:{})[id];if(!s)return;
    c.innerHTML=`<img class="act-chip-ic" src="assets/pictos/sports/${id}.webp" alt="" width="24" height="24" decoding="async"><span>${s.label}</span>`;c.setAttribute('aria-label',`Activité : ${s.label}. Changer d’activité`);
  }
  function set(id){
    id=id&&COLORS[id]?id:'';
    const meta=document.querySelector('meta[name=theme-color]');
    if(id!==cur){
      cur=id;
      /* Écran couvert par la scène de transition (activity-transition.js) : la photo opaque cache tout, le fondu de
         0,4 s n’y serait pas vu mais recalculerait le style de tout le document à chaque image (≈ 24 fois).
         On pose les couleurs d’un coup sous la scène ; le fondu reste pour tout changement visible. */
      if(window.OceanTransition&&window.OceanTransition.covered){
        root.classList.add('act-instant');cancelAnimationFrame(set.i);
        set.i=requestAnimationFrame(()=>{set.i=requestAnimationFrame(()=>root.classList.remove('act-instant'));});
      }
      if(id){root.dataset.act=id;root.style.setProperty('--act-scene',`url("assets/transitions/${id}.webp?v=4")`);}
      else{delete root.dataset.act;root.style.removeProperty('--act-scene');}
      /* Ambiance posée (toujours, depuis le lot Ambiance) : la barre suit l'ambiance et le lieu (OBKit.ambiance.barre),
         jamais le crème du sport : sinon on écrasait le choix du rideau. */
      if(meta){if(root.hasAttribute('data-ambiance')){try{window.OBKit&&OBKit.ambiance&&OBKit.ambiance.barre&&OBKit.ambiance.barre();}catch(_){}}else meta.content=id?COLORS[id]:'#fef9eb';}
    }
    chip(id);
  }
  /* Aperçu dans le choix d’activité : le fond suit la carte touchée. */
  function preview(id){const o=document.getElementById('onb');if(!o)return;if(id&&COLORS[id]){o.dataset.act=id;o.style.setProperty('--act-scene',`url("assets/transitions/${id}.webp?v=4")`);}else{delete o.dataset.act;}}
  /* L’app native injecte les scripts après « load » : on applique alors l’activité tout de suite. */
  const initial=()=>{try{set(typeof activeSport!=='undefined'?activeSport:null);}catch(_){}};
  if(document.readyState==='complete')setTimeout(initial,0);else addEventListener('load',initial);
  /* Zoom de page bloqué (Safari iOS ignore user-scalable=no) ; les vues qui zooment elles-mêmes sont épargnées. */
  const ZOOMABLE='.omap,.og-canvas,.maplibregl-map,.leaflet-container,.spot-gallery,.voyage,.immersion-mode,[data-zoomable]';
  const own=e=>e.target&&e.target.closest&&e.target.closest(ZOOMABLE);
  ['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>{if(!own(e))e.preventDefault();},{passive:false}));
  document.addEventListener('touchmove',e=>{if(e.touches.length>1&&!own(e))e.preventDefault();},{passive:false});
  /* refresh : appelé par les Réglages quand « Réduire les animations » change. Le thème n’anime plus rien en
     continu : rien à arrêter ni à relancer (gardé pour les appelants). */
  function refresh(){}
  window.OceanTheme={set,preview,refresh,get current(){return cur;}};
})();
