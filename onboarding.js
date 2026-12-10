/* Onboarding et réglages : les 4 écrans de #onb (activité, niveau, c'est parti), le choix rapide d'activité de l'accueil,
   « Mon sport et mon niveau » et la fenêtre Réglages. Sorti d'app.js le 8 déc. 2026 sans changer le comportement
   (lot 0a, DIRECTION.md § 9.1) ; propriétaire ensuite : lot H.
   Script classique chargé juste AVANT app.js : les fonctions restent globales, aux mêmes noms (onclick d'index.html :
   onbNext, pickSport, pickLevel, finishOnb, openSettings…). L'état qu'elles lisent et écrivent (onbStep, chosenSport,
   chosenLevel, quickGate, onbDone, activeSport, favs…) reste déclaré dans app.js, qui l'enregistre (saveState) : il n'est
   lu qu'à l'appel, jamais au chargement. Ce fichier ne pose au chargement que des déclarations (LEVELS, onbWatch). */
function hideOnb(){const o=document.getElementById('onb');o.classList.add('hide');document.body.classList.remove('onb-open');setTimeout(()=>o.style.display='none',560);}
/* ===== Réglages / personnalisation ===== */
function openSettings(section){renderMyChoice(true);try{window.OceanUnits?.syncSettings();}catch(e){}var i=document.getElementById('setName');if(i)i.value=shownName();var r=document.getElementById('setReduce');if(r)r.checked=document.body.classList.contains('reduce-motion');var a=window.OBKit&&OBKit.ambiance?OBKit.ambiance():'nuit';document.querySelectorAll('#settingsModal input[name=setAmb]').forEach(function(x){x.checked=x.value===a;});document.getElementById('settingsModal').classList.add('open');
  /* Depuis le profil : la section « Mon sport et mon niveau » s’affiche d’emblée. */
  if(section==='sport')requestAnimationFrame(()=>{const m=document.getElementById('setMine');if(m)m.scrollIntoView({block:'start'});});}
function closeSettings(){document.getElementById('settingsModal').classList.remove('open');}
function saveName(){var v=(document.getElementById('setName').value||'').trim();if(!v){toast('Entre un prénom 🐙');return;}/* Défaut enregistré sans changement : il reste le défaut (et suit la langue). */if(userName==='Explorateur'&&v===shownName())v='Explorateur';userName=v.slice(0,18);applyName();saveState();toast('Prénom enregistré ✅');closeSettings();}
function toggleReduceMotion(on){document.body.classList.toggle('reduce-motion',!!on);try{localStorage.setItem('oceanbuddy_reduce',on?'1':'0');}catch(e){}try{window.OceanTheme?.refresh?.();}catch(e){}}
async function resetProgress(){const q='Réinitialiser toute ta progression (XP, favoris, sessions, quiz) ?';if(!(await (window.OceanConfirm?OceanConfirm(q,{ok:'Réinitialiser',danger:true}):Promise.resolve(window.confirm(q)))))return;try{localStorage.removeItem(STORE_KEY);localStorage.removeItem('oceanbuddy_quiz_v1');localStorage.removeItem('oceanbuddy_progress_v1');localStorage.removeItem('oceanbuddy_badge_dates');localStorage.removeItem('oceanbuddy_daily');}catch(e){}await window.OceanMobile?.persist();location.reload();}
/* body.onb-open masque le bouton Retour de l’app : il doit tomber dès que #onb est refermé, quel que soit le chemin (finishOnb, Échap, « Retour à l’application »). */
function syncOnbOpen(){const o=document.getElementById('onb');if(!o||o.classList.contains('hide')||o.style.display==='none')document.body.classList.remove('onb-open');}
let onbWatch=false;
function openActivityGate(){
  quickGate=true;chosenSport=activeSport||'all';
  const o=document.getElementById('onb');o.style.display='';o.classList.remove('hide');document.body.classList.add('onb-open');
  if(!onbWatch&&typeof MutationObserver!=='undefined'){onbWatch=true;new MutationObserver(syncOnbOpen).observe(o,{attributes:true,attributeFilter:['style','class']});}
  const t=document.getElementById('sportStepTitle');if(t)t.textContent='Quelle activité aujourd\'hui ?';
  renderSportGuide();showStep(1);
  const sel=chosenSport;document.querySelectorAll('#sportGrid .sport-card').forEach(c=>c.classList.toggle('sel',c.dataset.sp===sel));
}
function renderSportGuide(){
  const g=document.getElementById('sportGrid');if(!g)return;
  let h=SPORTS.map(s=>`<div class="sport-card" data-sp="${s.id}" onclick="pickSport(this,'${s.id}')"><div class="se" style="background:linear-gradient(135deg,${s.color}33,${s.color}1a);box-shadow:inset 0 0 0 2px ${s.color}4d">${sportIcon(s.id)}</div><h4>${s.label}</h4><p>${s.desc}</p></div>`).join('');
  h+=`<div class="sport-card" data-sp="all" onclick="pickSport(this,'all')"><div class="se" style="background:linear-gradient(135deg,var(--t-tint),color-mix(in srgb,var(--t-tint) 40%,transparent));box-shadow:inset 0 0 0 2px var(--t-line)">${sportIcon('all')}</div><h4>Tout voir</h4><p>Tous les sports</p></div>`;
  g.innerHTML=h;
  window.OceanPoulpy?.decorateOnboarding();
}
function pickSport(el,id){document.querySelectorAll('#sportGrid .sport-card').forEach(c=>c.classList.remove('sel'));el.classList.add('sel');chosenSport=id;window.OceanTheme?.preview(id==='all'?null:id);rememberChoice();}
/* Sport ET niveau choisis pendant l’onboarding : enregistrés tout de suite, sans attendre « Plonger dans l’app ».
   Avant, rien n’était écrit avant ce dernier bouton : l’app fermée (ou tuée par iOS) sur l’écran « C’est parti »
   reposait les deux questions au lancement suivant. La porte rapide (quickGate) n’enregistre qu’à sa validation. */
function rememberChoice(){if(quickGate||!chosenSport||!chosenLevel)return;onbDone=true;saveState();}
function showStep(n){document.querySelectorAll('.onb-step').forEach(s=>s.classList.toggle('active',+s.dataset.step===n));onbStep=n;window.OceanPoulpy?.focusOnboarding();onbDecor.sync();}
function onbNext(){
  if(onbStep===1&&!chosenSport){toast('Choisis une activité');return;}
  if(quickGate&&onbStep===1){finishOnb();return;}
  if(onbStep===2&&!chosenLevel){toast('Choisis ton niveau');return;}
  showStep(Math.min(3,onbStep+1));
}
function pickLevel(el){document.querySelectorAll('#lvlCards .lvl-card').forEach(c=>c.classList.remove('sel'));el.classList.add('sel');chosenLevel=el.dataset.lvl;rememberChoice();}
/* « Passer » (DIRECTION.md § 7.10) : sans choix, tous les sports et le niveau intermédiaire. */
function skipOnb(){if(!chosenSport)chosenSport='all';if(!chosenLevel)chosenLevel='intermediaire';finishOnb();}
function finishOnb(){
  window.OceanNavigation?.begin();
  const o=document.getElementById('onb');o.classList.add('hide');document.body.classList.remove('onb-open');setTimeout(()=>o.style.display='none',560);
  /* Fin de l’onboarding complet ou du choix rapide d’activité : il ne reviendra plus au lancement. */
  quickGate=false;onbDone=true;saveState();
  /* A-02 : l’onboarding et le choix d’activité ouvert depuis l’accueil ramènent à l’accueil, pas à Explorer. */
  setSport(chosenSport==='all'?null:chosenSport,{stay:true});
  realHomeForecast();
}
/* ===== Mon sport et mon niveau : Réglages (mêmes cartes que l’onboarding) et résumé du profil =====
   Chaque choix est enregistré tout de suite (oceanbuddy_v1, copié côté natif) et l’interface prend la couleur
   de l’activité (fondu des jetons --t-*, sans scène de transition par-dessus les Réglages). */
const LEVELS=[{id:'debutant',label:'Débutant',desc:'Je découvre, je veux des conditions douces.'},
  {id:'intermediaire',label:'Intermédiaire',desc:'Je gère les bases, je progresse.'},
  {id:'expert',label:'Expert',desc:'Je suis expérimenté et j’adapte chaque sortie.'}];
function levelLabel(id){const l=LEVELS.find(x=>x.id===id);return l?l.label:'';}
/* full : (re)construit les cartes des Réglages (à l’ouverture seulement : rien de plus au démarrage) ; sinon on ne fait
   que déplacer la sélection, sans réécrire les boutons (le focus clavier reste sur la carte touchée). */
function renderMyChoice(full){
  const cur=activeSport&&SPORTMAP[activeSport]?activeSport:'all',sp=SPORTMAP[cur];
  const v=document.getElementById('profSportVal');
  if(v)v.innerHTML=esc(sp?sp.label:'Tous les sports')+(chosenLevel?', '+esc(levelLabel(chosenLevel)):'');
  const pi=document.getElementById('profSportIc');if(pi&&pi.dataset.sp!==cur){pi.dataset.sp=cur;pi.innerHTML=sportIcon(cur).replace('<img ','<img style="width:32px;height:32px" ');}
  if(!full){
    document.querySelectorAll('#setSportGrid .sport-card').forEach(c=>{const on=c.dataset.sp===cur;c.classList.toggle('sel',on);c.setAttribute('aria-pressed',String(on));});
    document.querySelectorAll('#setLvlCards .lvl-card').forEach(c=>{const on=c.dataset.lvl===chosenLevel;c.classList.toggle('sel',on);c.setAttribute('aria-pressed',String(on));});
    return;
  }
  const g=document.getElementById('setSportGrid');
  /* Styles en ligne : les cartes de l’Explorer (spot-immersion.css) imposent 146 px de haut et des icônes de 84 px. */
  /* Tour 6 (H) : la vignette remplit sa tuile, coins à 22 %, sans disque ni fond derrière (plus de rond dans un carré). */
  const ic=(html,px)=>html.replace('<img ',`<img style="width:${px}px;height:${px}px;padding:0;background:none;border-radius:22%;object-fit:cover" `);
  if(g)g.innerHTML=SPORTS.map(s=>[s.id,s.label]).concat([['all','Tout voir']]).map(([id,label])=>
    `<button type="button" class="sport-card${id===cur?' sel':''}" data-sp="${id}" aria-pressed="${id===cur}" onclick="chooseMySport('${id}')" style="font:inherit;min-height:0;padding:8px 4px 9px;gap:4px;min-width:0">`
    +`<span class="se" style="width:46px;height:46px;margin:0 auto;border-radius:22%;overflow:hidden;background:none!important;box-shadow:none!important">${ic(sportIcon(id),46)}</span>`
    +`<h4 style="font-size:13px!important;line-height:1.15;margin:0;max-width:100%;overflow-wrap:break-word;hyphens:auto;-webkit-hyphens:auto">${esc(label)}</h4></button>`).join('');
  const l=document.getElementById('setLvlCards');
  if(l)l.innerHTML=LEVELS.map(x=>`<button type="button" class="lvl-card${x.id===chosenLevel?' sel':''}" data-lvl="${x.id}" aria-pressed="${x.id===chosenLevel}" onclick="chooseMyLevel('${x.id}')" style="font:inherit;width:100%;padding:10px 12px;gap:12px">`
    +`<span class="lc-ic" style="width:44px;height:44px;border-radius:22%;overflow:hidden">${ic(levelIcon(x.id),44)}</span><span><h4 style="font-size:15px;margin:0">${esc(x.label)}</h4><p style="font-size:12px;margin:2px 0 0">${esc(x.desc)}</p></span></button>`).join('');
}
function chooseMySport(id){
  if(id!=='all'&&!SPORTMAP[id])return;
  const next=id==='all'?null:id;
  onbDone=true;
  if(activeSport!==next||chosenSport!==(next||'all')){
    window.OceanTransition?.cancel?.();
    applySport(next,null,true);
    toast('Ton sport est enregistré ✅');
  }else saveState();
  renderMyChoice();
}
function chooseMyLevel(id){
  if(!LEVELS.some(x=>x.id===id))return;
  const changed=chosenLevel!==id;
  chosenLevel=id;onbDone=true;saveState();renderMyChoice();
  if(changed){toast('Ton niveau est enregistré ✅');try{document.dispatchEvent(new CustomEvent('ocean:level',{detail:id}));}catch(e){}}
}

/* ===== Décor peint en couches (lot H, DIRECTION.md § 7.10) =====
   Un décor par écran (assets/onboarding/ecran<N>-…) : le fond est fixe, le milieu (écran 4) et l'avant glissent en
   parallaxe, pilotés par le glisser entre écrans et par l'inclinaison du téléphone (DeviceOrientation, seulement si
   l'accès est déjà permis : aucune demande n'est faite). Amplitude : 12 px au plus pour l'avant, 4 px pour le milieu.
   Les couches milieu et avant débordent de 16 px de peinture réelle sur chaque bord (toile de 1530 × 2720 contre
   1498 × 2688) : posées à -16 px de la même échelle, en pourcentage de la toile (onboarding.css).
   « Réduire les animations » : la scène complète, fixe, sans aucun écouteur.
   Le décor est en position fixe derrière les écrans : il ne pousse rien. Ses images ne se chargent que lorsque
   l'onboarding est vraiment affiché (après la levée du rideau), l'écran courant et le suivant seulement. */
/* Rien au chargement (ce fichier ne pose que des déclarations) : motion-media.js, chargé après app.js, appelle
   onbDecorDemarrer(). D'ici là, onbDecor.sync() ne fait rien. */
let onbDecor={sync(){}};
function onbDecorDemarrer(){
  if(onbDecor.pret)return;
  onbDecor=(()=>{
  const ECRANS=[['ecran0-ocean-appelle',['fond','avant']],['ecran1-activite',['fond','avant']],['ecran2-niveau',['fond','avant']],['ecran3-plonger',['fond','milieu','avant']]];
  const AVANT=12,MILIEU=4;
  const onb=document.getElementById('onb');
  let decor=null,pret=false,raf=0,ecoute=false;
  const cible={x:0,y:0},pos={x:0,y:0},drag={x:0},tilt={x:0,y:0,b0:null,g0:null};
  const reduit=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const visible=()=>!!onb&&!onb.classList.contains('hide')&&onb.style.display!=='none'&&!document.documentElement.classList.contains('ob-onboarded')&&getComputedStyle(onb).display!=='none';
  const etape=()=>{const a=onb.querySelector('.onb-step.active');return a?+a.dataset.step||0:0;};
  const borne=(v,m)=>Math.max(-m,Math.min(m,v));
  function poser(){
    if(!onb||decor)return;
    decor=document.createElement('div');decor.className='onb-decor';decor.setAttribute('aria-hidden','true');
    decor.innerHTML=ECRANS.map(([n,c],i)=>`<div class="onb-decor__ecran" data-step="${i}"><div class="onb-decor__toile">`+
      `<img class="onb-decor__scene" data-src="assets/onboarding/${n}-scene.webp" alt="" width="1080" height="1938" decoding="async">`+
      c.map(k=>`<img class="onb-decor__${k}" data-src="assets/onboarding/${n}-${k}.webp" alt="" decoding="async">`).join('')+'</div></div>').join('')+
      '<div class="onb-decor__voile"></div>';
    onb.prepend(decor);/* onb--decor et ob-immersion sont déjà dans index.html (mise en page dès le premier rendu, CLS 0). */onb.classList.add('onb--decor','ob-immersion');
  }
  function charger(i){
    const e=decor&&decor.querySelector(`.onb-decor__ecran[data-step="${i}"]`);if(!e)return;
    e.querySelectorAll('img[data-src]').forEach(im=>{const scene=im.classList.contains('onb-decor__scene');if(scene!==reduit())return;im.src=im.dataset.src;im.removeAttribute('data-src');});
  }
  function boucle(){
    raf=0;
    pos.x+=(cible.x-pos.x)*.2;pos.y+=(cible.y-pos.y)*.2;
    if(Math.abs(cible.x-pos.x)<.01&&Math.abs(cible.y-pos.y)<.01){pos.x=cible.x;pos.y=cible.y;}
    decor.style.setProperty('--onb-ax',(AVANT*pos.x).toFixed(2)+'px');decor.style.setProperty('--onb-ay',(AVANT*pos.y).toFixed(2)+'px');
    decor.style.setProperty('--onb-mx',(MILIEU*pos.x).toFixed(2)+'px');decor.style.setProperty('--onb-my',(MILIEU*pos.y).toFixed(2)+'px');
    if(pos.x!==cible.x||pos.y!==cible.y)raf=requestAnimationFrame(boucle);
  }
  function viser(){
    if(!decor||reduit()){cible.x=cible.y=0;}
    else{cible.x=borne(drag.x+tilt.x,1);cible.y=borne(tilt.y,1);}
    if(decor&&!raf)raf=requestAnimationFrame(boucle);
  }
  /* Inclinaison : écart à la première mesure, ±20° pour l'amplitude entière. */
  function incline(e){
    if(e.gamma==null||e.beta==null)return;
    if(tilt.g0==null){tilt.g0=e.gamma;tilt.b0=e.beta;}
    tilt.x=borne((e.gamma-tilt.g0)/20,1);tilt.y=borne((e.beta-tilt.b0)/20,1);viser();
  }
  function ecouter(oui){
    const permis=typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission!=='function';
    if(oui&&permis&&!ecoute){ecoute=true;tilt.g0=null;addEventListener('deviceorientation',incline);}
    if(!oui&&ecoute){ecoute=false;removeEventListener('deviceorientation',incline);tilt.x=tilt.y=0;}
  }
  /* Glisser entre écrans : le décor suit le doigt (parallaxe), puis l'écran change au-delà de 56 px. Un geste
     surtout vertical reste un défilement ; aucun glisser pendant le choix rapide d'activité (quickGate). */
  let geste=null;
  function gesteDebut(e){
    if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0)||(typeof quickGate!=='undefined'&&quickGate))return;
    geste={x:e.clientX,y:e.clientY,h:null};
  }
  function gesteBouge(e){
    if(!geste||!e.isPrimary)return;
    const dx=e.clientX-geste.x,dy=e.clientY-geste.y;
    if(geste.h==null&&(Math.abs(dx)>10||Math.abs(dy)>10))geste.h=Math.abs(dx)>Math.abs(dy)*1.3;
    if(geste.h&&!reduit()){drag.x=borne(dx/(innerWidth||390)*1.6,1);viser();}
  }
  function gesteFin(e){
    if(!geste)return;
    const g=geste;geste=null;drag.x=0;viser();
    if(!g.h||!e||e.type==='pointercancel')return;
    const dx=e.clientX-g.x,n=etape();
    /* Le clic qui suit un glisser ne choisit pas la carte touchée. */
    const bloque=ev=>{ev.stopPropagation();ev.preventDefault();};
    addEventListener('click',bloque,{capture:true,once:true});
    setTimeout(()=>removeEventListener('click',bloque,true),350);
    if(Math.abs(dx)<56)return;
    if(dx<0&&n<3)onbNext();else if(dx>0&&n>0)showStep(n-1);
  }
  function sync(){
    if(!onb)return;
    const passer=document.getElementById('onbPasser');
    if(passer)passer.hidden=typeof quickGate!=='undefined'&&quickGate;
    if(!pret||!visible()){ecouter(false);return;}
    poser();
    const n=etape(),fixe=reduit();
    decor.classList.toggle('onb-decor--fixe',fixe);
    decor.querySelectorAll('.onb-decor__ecran').forEach(e=>e.classList.toggle('onb-decor__ecran--actif',+e.dataset.step===n));
    charger(n);if(n<3)charger(n+1);
    ecouter(!fixe&&!document.hidden);
    viser();
  }
  function demarrer(){
    pret=true;
    if(!onb)return;
    new MutationObserver(sync).observe(onb,{attributes:true,attributeFilter:['class','style']});
    onb.addEventListener('pointerdown',gesteDebut,{passive:true});
    onb.addEventListener('pointermove',gesteBouge,{passive:true});
    onb.addEventListener('pointerup',gesteFin,{passive:true});
    onb.addEventListener('pointercancel',gesteFin,{passive:true});
    document.addEventListener('visibilitychange',sync);
    try{matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',sync);}catch(e){}
    sync();
  }
  /* Rien pendant le démarrage : l'onboarding peut paraître un instant avant qu'app.js ne le masque (membre connu). */
  if(onb){if(window.OceanBoot&&OceanBoot.after&&!OceanBoot.lifted)OceanBoot.after(demarrer);else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',demarrer);else setTimeout(demarrer,0);}
  return {pret:true,sync,_etat:()=>({pos:{...pos},cible:{...cible}}),_drag:v=>{drag.x=borne(v,1);viser();},_tilt:(x,y)=>{tilt.x=borne(x,1);tilt.y=borne(y,1);viser();}};
  })();
  window.OceanOnbDecor=onbDecor;
}
