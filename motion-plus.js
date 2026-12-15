/* Motion, seconde couche (voir motion-plus.css) : ce script ne dessine rien, il pose la classe mp-go une fois quand un
   bloc arrive à l’écran, et fait monter les chiffres jusqu’à leur valeur. Sans IntersectionObserver ou en mouvement
   réduit, il ne fait rien : tout est déjà à sa place, avec ses vrais chiffres. Aucune boucle, aucune minuterie qui dure. */
(function(){
  'use strict';
  const root=document.documentElement;
  const calm=()=>{try{return document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(_){return true;}};
  if(typeof IntersectionObserver!=='function'||typeof MutationObserver!=='function')return;
  /* Blocs qui jouent une cascade en arrivant à l’écran, et chiffres qui montent. */
  const GO='.ac-rib,.ac-avent-days,.ac-wind-big,.ac-door,.ac-pays-n,.ac-wind-tag,.ac-quiz-pic,.ac-trip-box';
  const COUNT='.ac-wind-big>b,.ac-slide-sea>b,.hx-val,.pays-tour b,.pp-stat b,.exl-count-n';
  const UP_MS=720;
  const seen=new WeakSet();
  /* Le nombre affiché garde son écriture : virgule ou point, nombre de décimales, texte autour. */
  function parse(text){
    const m=/^(\D*?)(\d+)([.,](\d+))?(.*)$/s.exec(text||'');if(!m)return null;
    const dec=m[4]?m[4].length:0,val=parseFloat(m[2]+(dec?'.'+m[4]:''));
    if(!Number.isFinite(val)||val<=0||/\d/.test(m[5]))return null;
    return {pre:m[1],post:m[5],sep:m[3]?m[3][0]:'',dec,val};
  }
  function countUp(el){
    const node=[...el.childNodes].find(n=>n.nodeType===3&&/\d/.test(n.nodeValue));if(!node)return;
    const full=node.nodeValue,p=parse(full);if(!p)return;
    const write=v=>{const s=v.toFixed(p.dec);node.nodeValue=p.pre+(p.sep?s.replace('.',p.sep):s)+p.post;};
    const t0=performance.now();let last='';
    const step=now=>{
      /* Le texte a été remplacé entre-temps (relevé rafraîchi) : on laisse la vraie valeur. */
      if(!node.isConnected||(last&&node.nodeValue!==last))return;
      /* Max 0 : l’heure d’une image (rAF) peut précéder t0 ; un temps négatif écrivait « -0 °C » (revue du 14 déc.). */
      const t=Math.min(1,Math.max(0,(now-t0)/UP_MS)),e=1-Math.pow(1-t,3);
      if(t>=1){node.nodeValue=full;return;}
      write(p.val*e);last=node.nodeValue;requestAnimationFrame(step);
    };
    write(0);last=node.nodeValue;requestAnimationFrame(step);
  }
  const io=new IntersectionObserver(list=>{
    for(const en of list){
      if(!en.isIntersecting)continue;
      const el=en.target;io.unobserve(el);
      if(calm())continue;
      if(el.matches(COUNT))countUp(el);else el.classList.add('mp-go');
    }
  },{threshold:.6});
  /* Seul l’écran affiché est parcouru, et une seule fois après une rafale de changements (une fiche qui s’ouvre écrit
     des dizaines de blocs) : mesuré le 12 décembre, parcourir tout le document à chaque image coûtait 52 ms à l’ouverture
     d’une fiche. */
  const SCAN_MS=180;
  function scan(){
    if(calm())return;
    const scope=document.querySelector('#screenWrap>.screen.active')||document;
    for(const el of scope.querySelectorAll(GO+','+COUNT)){if(seen.has(el))continue;seen.add(el);io.observe(el);}
  }
  let timer=0;
  const later=()=>{if(timer)return;timer=setTimeout(()=>{timer=0;scan();},SCAN_MS);};
  function start(){
    const wrap=document.getElementById('screenWrap');if(!wrap)return;
    new MutationObserver(later).observe(wrap,{childList:true,subtree:true});
    /* Un écran qui devient l’écran affiché est parcouru à son tour (classe « active » posée par go()). */
    const shown=new MutationObserver(later);
    for(const sc of wrap.children)shown.observe(sc,{attributes:true,attributeFilter:['class']});
    scan();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
  window.OceanMotionPlus={scan,countUp};
})();
