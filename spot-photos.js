/* One photograph order for the map, visit sheet and full-screen gallery. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanPhotos=api(root.SPOT_PHOTOS||{},root.SPOT_GALLERIES||{});})(typeof window!=='undefined'?window:globalThis,()=>function(main,galleries){
  function list(id,activity){
    const seen=new Set(),all=[main[id],...(galleries[id]||[])].filter(p=>p&&p.src&&!seen.has(p.src)&&seen.add(p.src));
    if(activity==='plongee'||activity==='snorkeling')return all.filter(p=>p.view==='underwater').sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)).concat(all.filter(p=>p.view!=='underwater'));
    return all;
  }
  /* Netteté des cartes : attribut srcset/sizes (précédé d’une espace) à poser sur une image dont src est la vignette.
     La vignette (640 px) reste l’image par défaut ; l’écran prend la photo entière quand la carte en a besoin
     (iPhone à 3 px par point : une carte de 230 pt demande 690 px). « sizes » = largeur utile, recadrage compris
     (une carte portrait rogne une photo paysage : c’est sa hauteur qui commande). Toujours avec loading=lazy.
     Photo sans vignette distincte : chaîne vide. */
  const q=v=>String(v).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),sp=String.fromCharCode(32);
  const srcW=p=>Math.max(641,Number(p.width||p.w)||1280);
  /* Version grand écran (photo.hd = {src, width, height}, assets/spots/hd/ : 2560 px pour les photos d’ouverture de
     l’accueil, 1920 px pour les couvertures des pays) : un candidat de plus, à sa largeur réelle, que le navigateur ne
     prend que si l’écran le demande. Jamais dans l’app native : scripts/build-mobile.cjs n’y met pas assets/spots/hd. */
  function native(){
    try{const d=typeof document!=='undefined'&&document.documentElement;return !!(d&&d.classList&&d.classList.contains('native-app'))||(typeof window!=='undefined'&&(!!window.Capacitor||window.location?.protocol==='capacitor:'));}catch(_){return false;}
  }
  function hdOf(p){
    const h=p&&p.hd;
    return h&&h.src&&Number(h.width)>srcW(p)&&!native()?h:null;
  }
  const hdPart=p=>{const h=hdOf(p);return h?','+q(h.src)+sp+Number(h.width)+'w':'';};
  function sharp(p,sizes){
    if(!p||!p.thumb||!p.src||p.thumb===p.src)return '';
    return sp+'srcset="'+q(p.thumb)+sp+'640w,'+q(p.src)+sp+srcW(p)+'w'+hdPart(p)+'"'+sp+'sizes="'+q(sizes)+'"';
  }
  /* Grande photo dont src est déjà la photo entière (ouverture de l’accueil, page d’un pays) : la photo et sa version
     grand écran. Sans version grand écran (ou dans l’app native) : chaîne vide, la photo seule. */
  function big(p,sizes){
    if(!p||!p.src||!hdOf(p))return '';
    return sp+'srcset="'+q(p.src)+sp+srcW(p)+'w'+hdPart(p)+'"'+sp+'sizes="'+q(sizes)+'"';
  }
  return {list,lead:(id,activity)=>list(id,activity)[0],sharp,big,hd:hdOf};
});
