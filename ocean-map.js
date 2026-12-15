/* Carte des spots : moteur MapLibre local chargé à l’ouverture, fond de carte calme
   aux couleurs de l’app, un point par spot à chaque zoom, filtres et liste de la zone visible.
   Les petites cartes (fiche du spot, voyage) réutilisent le même moteur et le même style. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const M=window.OceanMapModel;
  const total=n=>n>1?`${n} spots`:`${n} spot`;
  /* Noms de pays d’une liste jointe (« France, Espagne, Portugal ») : traduits un par un, la chaîne jointe n’étant pas une clé. */
  const trCountry=c=>{try{return typeof window.obT==='function'?window.obT(c):c;}catch(_){return c;}};
  /* Couleurs d’interface de la carte (pastilles de regroupement, tracé) : suivent l’activité choisie. MapLibre veut
     des couleurs littérales : on lit la variable CSS, et on repeint après la transition des couleurs (400 ms). */
  const themeColor=(v,fallback)=>{try{return getComputedStyle(document.documentElement).getPropertyValue(v).trim()||fallback;}catch(e){return fallback;}};
  document.addEventListener('ocean:sport',()=>{clearTimeout(themeColor.t);themeColor.t=setTimeout(()=>{try{if(map&&map.getLayer&&map.getLayer("clusters"))map.setPaintProperty('clusters','circle-color',themeColor('--t-deep','#06303e'));}catch(e){}},520);});
  /* Palette du fond de carte (thème crème) : un seul endroit pour toutes les couleurs du style clair.
     Étiquettes vérifiées en AA (4,5:1 mini) sur terre, sable, parcs, bâtiments et eau (contrast.mjs du chantier) ;
     les frontières sont des traits (3:1). Les photos satellite et le globe ne sont pas recolorés. */
  const P={
    land:'#f8f1df',sand:'#f3e6c6',park:'#e3e9d2',wood:'#dde5c9',water:'#c6dfe3',waterFar:'#bfd9de',waterNear:'#cde4e7',building:'#efe6d2',buildingEdge:'#e0d4b9',urban:'#f1e9d6',
    road:'#fffdf7',roadMajorFar:'#ebe3cf',ice:'#fffdf7',border:'#7f8c88',borderRegion:'#a8b3ae',
    country:'#10262e',city:'#2b3f46',place:'#4a5a5f',sea:'#2f6470',halo:'#fef9eb',seaHalo:'#c6dfe3',
    sky:'#fef9eb',skyHorizon:'#fef9eb',fog:'#fef9eb',
    card:'#fffdf7',scrim:'#04141b'
  };
  /* Couleurs d’activité (identité) : lues dans --a-* (activity-theme.css), valeurs d’origine en repli. */
  const COLORS_FALLBACK={surf:'#1f55e0',bodyboard:'#4f8df7',baignade:'#0e9fc4',paddle:'#0f9e86',kayak:'#5c9e2c',snorkeling:'#f0a20c',plongee:'#0b2d7a',kitesurf:'#ff6a4d',windsurf:'#9d5be6'};
  const COLORS_CACHE={};
  const color=id=>{const k=COLORS_FALLBACK[id]?id:'surf';return COLORS_CACHE[k]||(COLORS_CACHE[k]=themeColor('--a-'+k,COLORS_FALLBACK[k]));};
  /* Grandes régions de la liste en vue monde ; la France rejoint l’Europe. */
  const REGIONS=[
    {id:'eu',worlds:['fr','eu'],lab:'Europe',at:[14,50]},
    {id:'af',worlds:['af'],lab:'Afrique',at:[21,3]},
    {id:'na',worlds:['na'],lab:'Amérique du Nord',at:[-94,42]},
    {id:'sa',worlds:['sa'],lab:'Amérique du Sud',at:[-61,-15]},
    {id:'as',worlds:['as'],lab:'Asie',at:[110,18]},
    {id:'oc',worlds:['oc'],lab:'Océanie',at:[148,-26]}
  ];
  const TILES='https://tiles.openfreemap.org/planet',GLYPHS='https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
  let rows=[],built=false,wrap=null,stage=null,panel=null,list=null,card=null,filters=null,empty=null,status=null,tip=null;
  let map=null,engine=null,starting=null,selectedMarker=null,hovered=null,userDot=null,selected=null,worldOn=null,fitKey='',needFit=true,listTimer=0,sheetOpen=false,lastData='';
  let terrainMap=null,terrainOverlay=null,terrainTarget=null,terrainGeneration=0;
  let terrainOpener=null,terrainUnderlying=[];
  /* Globe 3D (ocean-globe.js) pour la vue d’ensemble ; la carte MapLibre prend le relais en « plongée »
     sous DIVE_KM de large et rend la main au globe au-delà de RISE_KM (écart pour éviter les allers-retours). */
  /* Téléphone : la texture du globe y est en 4K, la carte satellite prend donc le relais plus tôt (images plus nettes). */
  const coarse=matchMedia('(pointer:coarse)').matches;
  /* La carte satellite (nette jusqu’au zoom 8) prend le relais tôt : la planète reste belle de loin, et le zoom est net. */
  const DIVE_KM=coarse?3200:2200,RISE_KM=coarse?4600:3200,WORLD_KM=7000,HOME={lat:30,lon:-8};
  let planet=null,planetStarting=null,planetFailed=false,planetTries=0,mode='globe',modeTimer=0,diving=false;
  const useGlobe=()=>!planetFailed&&!!window.OceanGlobe?.supported();
  /* Perte du contexte WebGL (mémoire GPU sur iPhone) : restoreAt garde la caméra pour reconstruire la carte au même endroit. */
  let mapLost=false,restoreAt=null,lossTimer=0,planetTimer=0,planetView=null,mapLosses=[],planetLosses=[];
  let tileErrors=[],tileOk=0,tileWarned=false,tileTimer=0,noteKind='';
  const LOSS_GRACE=700;

  function candidates(){const found=typeof exploreSpots==='function'?exploreSpots(currentFilter,{sport:null}):SPOTS.filter(s=>inWorld(s));return found.filter(s=>COORDS[s.id]&&Number.isFinite(COORDS[s.id].lat)&&Number.isFinite(COORDS[s.id].lon));}
  const shortName=s=>window.SpotName?SpotName.short(s.name):String(s.name||'').split(' — ')[0];
  /* Les étiquettes dessinées par la carte et la planète échappent au traducteur de page : le nom court y est déjà traduit. */
  const spotLabel=s=>window.SpotName?.label?SpotName.label(s.name):shortName(s);
  /* Nom sur deux lignes, sans le tiret long (spot-name.js) ; les sports de la feuille de région : trois pictogrammes
     au lieu des mots (« Plongée, Snorkeling, Surf » était coupé par « … »), les noms restent lus par l’étiquette. */
  const nameHtml=s=>window.SpotName?SpotName.html(s.name):esc(s.name);
  const sportsHtml=ids=>{
    const list=ids.slice(0,3).filter(id=>SPORTMAP[id]);if(!list.length)return '';
    const label=list.map(id=>(typeof window.obT==='function'?window.obT(SPORTMAP[id].label):SPORTMAP[id].label)).join(', ');
    const icons=typeof sportIcon==='function'&&window.PoulpyIcons?list.map(id=>sportIcon(id)).join(''):'';
    return icons?`<span class="omap-sports" role="img" aria-label="${esc(label)}" translate="no" data-no-i18n>${icons}</span>`:`, ${esc(label)}`;
  };
  /* Nom d’un spot sur une ligne, sans le tiret long (« Hossegor, La Gravière »). */
  const terrainName=n=>{if(!window.SpotName)return String(n||'').split(' — ').join(', ');const p=SpotName.parts(n);return p.sub?p.main+', '+p.sub:p.main;};
  const regionOf=s=>REGIONS.find(r=>r.worlds.includes(s.world||SPOT_WORLD?.[s.id]));
  const primary=s=>activeSport&&spotSports(s).includes(activeSport)?activeSport:spotSports(s)[0];
  const photoOf=s=>(typeof spotPhotoUrl==='function'&&spotPhotoUrl(s.id,480))||(typeof spotIllustration==='function'?spotIllustration(s.id):'assets/poulpy/adulte/voyageur.webp');
  /* Crédit de la grande photo de l’aperçu (jury n° 2) : la photo montrée par photoOf (même choix : la photo de tête pour
     l’activité), son auteur et sa licence ; rien pour une illustration ou une photo sans auteur. Vue seulement quand la
     photo est en grand (ocean-map.css, .omap-card-credit). */
  const cardCredit=s=>{
    const raw=(typeof spotPhotoUrl==='function'&&spotPhotoUrl(s.id,480))?(window.OceanPhotos?.lead?.(s.id,typeof activeSport!=='undefined'?activeSport:null)||window.SPOT_PHOTOS?.[s.id]):null;
    const by=String(raw?.author||'').replace(/\[\S+\s+([^\]]+)\]/g,'$1').trim();
    return by?`<span class="omap-card-credit">${esc(`Photo : ${[by,raw.license].filter(Boolean).join(', ')}`)}</span>`:'';
  };
  const levelOf=s=>['debutant','intermediaire','expert'].includes(s.level)?s.level:'variable';
  const regionsMode=()=>spotWorld==='all'&&!spotCountry&&!currentSearch&&!favOnly;
  const mapVisible=()=>$('#mapView')?.style.display!=='none';
  /* 959 px : le même seuil que la coque de l’app (app-shell.css). Entre 760 et 959 px, la carte gardait son panneau
     d’ordinateur sous la barre du téléphone : panneau coupé, planète petite (14 déc. 2026). */
  const mobile=()=>matchMedia('(max-width:959px)').matches;
  /* Sur un écran en hauteur, le globe montre le monde lisiblement ; en largeur, le planisphère montre tout. */
  const globe=()=>matchMedia('(max-aspect-ratio:1/1)').matches;

  /* ---------- Chargement paresseux des moteurs ---------- */
  /* Dans l’app iOS (page en capacitor://), MapLibre ne déduit l’adresse de son worker que d’une page http(s) : sans
     adresse explicite, il lance new Worker(""), qui échoue, et aucune carte n’atteint « load » (abandon au bout de 20 s :
     ni plongée vers la carte détaillée, ni petite carte de la fiche, ni relief). Ses workers sont gardés pour toute la vie
     de la page : l’adresse est posée dès le chargement du moteur, avant la première carte. Site (http/https) : inchangé. */
  function workerUrl(ml){
    try{if(!/^https?:$/.test(location.protocol)&&typeof ml?.setWorkerUrl==='function'&&!ml.getWorkerUrl?.())ml.setWorkerUrl(new URL('vendor/maplibre/maplibre-gl-worker.mjs',document.baseURI).href);}catch(_){}
    return ml;
  }
  /* Sources de la carte : repliées derrière le bouton « i » à l’ouverture, jamais retirées (un toucher les déplie).
     MapLibre ne rend la version compacte qu’à l’arrivée des sources, après le style, et la déplie à ce moment-là (il ne la
     replie qu’au premier glissé) : la replier juste après addControl ne servait à rien. On la replie une fois, dès qu’elle
     devient compacte. */
  function foldAttribution(m){
    const fold=()=>{
      const a=m.getContainer().querySelector('.maplibregl-ctrl-attrib.maplibregl-compact');if(!a)return;
      a.classList.remove('maplibregl-compact-show');a.removeAttribute('open');
      m.off('styledata',fold);m.off('sourcedata',fold);m.off('idle',fold);
    };
    m.on('styledata',fold);m.on('sourcedata',fold);m.on('idle',fold);fold();
  }
  function loadEngine(){
    if(!engine){
      if(!document.querySelector('link[data-terrain-style]')){const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='vendor/maplibre/maplibre-gl.css';sheet.dataset.terrainStyle='';document.head.append(sheet);}
      engine=import(new URL('vendor/maplibre/maplibre-gl.mjs',document.baseURI).href).then(workerUrl).catch(error=>{engine=null;throw error;});
    }
    return engine;
  }
  /* ---------- Fond de carte : clair, peu de détails, noms dans la langue choisie ---------- */
  function labelName(){
    const lang=String(window.OB_I18N?.lang||'fr');
    const code={nb:'no'}[lang]||lang;
    const latinSafe=/^(fr|en|es|it|pt|de|nl|ca|ro|sv|da|no|fi|pl|cs|sk|sl|hr|hu|tr|id|vi|ru|uk|el|bg|et|lv|lt|ja|ko|zh-Hans|zh-Hant|zh)$/.test(code);
    return latinSafe?['coalesce',['get','name:'+code],['get','name:latin'],['get','name']]:['coalesce',['get','name:latin'],['get','name']];
  }
  /* Thème Lagon (par défaut depuis le 15 déc. 2026) et teintes b, c : le fond clair prend les jetons calculés, lus à la
     création du style. Seul l’ancien crème (?teinte=0, en local) garde la palette P d’origine, écrite pour lui. Sable,
     parcs, bois, eau et frontières gardent leurs couleurs naturelles. */
  function tintPalette(){
    if(document.documentElement.dataset.teinte==='0')return;
    const page=themeColor('--t-page',P.halo),card=themeColor('--t-card',P.card),tint=themeColor('--t-tint',P.urban),line=themeColor('--t-line',P.buildingEdge);
    Object.assign(P,{halo:page,sky:page,skyHorizon:page,fog:page,card,road:card,ice:card,land:themeColor('--t-bar',P.land),urban:tint,building:tint,
      buildingEdge:line,roadMajorFar:line,country:themeColor('--t-ink',P.country),place:themeColor('--t-ink2',P.place)});
  }
  function style(projection){
    tintPalette();
    const name=labelName(),cls=['get','class'],src='omt';
    const text=(size,extra={})=>Object.assign({'text-field':name,'text-font':['Noto Sans Regular'],'text-size':size,'text-max-width':7},extra);
    return {version:8,glyphs:GLYPHS,projection:{type:projection||'mercator'},sky:{'sky-color':P.sky,'horizon-color':P.skyHorizon,'fog-color':P.fog,'sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':1,'atmosphere-blend':['interpolate',['linear'],['zoom'],0,.9,4,.6,6,0]},sources:{omt:{type:'vector',url:TILES}},layers:[
      {id:'land',type:'background',paint:{'background-color':P.land}},
      {id:'ice',type:'fill',source:src,'source-layer':'landcover',filter:['==',cls,'ice'],paint:{'fill-color':P.ice,'fill-opacity':.9}},
      {id:'wood',type:'fill',source:src,'source-layer':'landcover',minzoom:5,filter:['match',cls,['wood','forest'],true,false],paint:{'fill-color':P.wood,'fill-opacity':['interpolate',['linear'],['zoom'],5,0,8,.7]}},
      {id:'sand',type:'fill',source:src,'source-layer':'landcover',minzoom:9,filter:['==',cls,'sand'],paint:{'fill-color':P.sand}},
      {id:'park',type:'fill',source:src,'source-layer':'park',minzoom:8,paint:{'fill-color':P.park,'fill-opacity':.7}},
      {id:'urban',type:'fill',source:src,'source-layer':'landuse',minzoom:9,filter:['match',cls,['residential','suburb','neighbourhood','commercial','industrial'],true,false],paint:{'fill-color':P.urban}},
      {id:'water',type:'fill',source:src,'source-layer':'water',filter:['!=',['get','brunnel'],'tunnel'],paint:{'fill-color':['interpolate',['linear'],['zoom'],0,P.waterFar,6,P.water,12,P.waterNear]}},
      {id:'river',type:'line',source:src,'source-layer':'waterway',minzoom:7,paint:{'line-color':P.water,'line-width':['interpolate',['linear'],['zoom'],7,.6,14,2.5]}},
      {id:'building',type:'fill',source:src,'source-layer':'building',minzoom:14,paint:{'fill-color':P.building,'fill-outline-color':P.buildingEdge}},
      {id:'road-minor',type:'line',source:src,'source-layer':'transportation',minzoom:10,filter:['match',cls,['secondary','tertiary','minor','service'],true,false],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':P.road,'line-width':['interpolate',['linear'],['zoom'],10,.5,16,6]}},
      {id:'road-major',type:'line',source:src,'source-layer':'transportation',minzoom:6,filter:['match',cls,['motorway','trunk','primary'],true,false],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['interpolate',['linear'],['zoom'],6,P.roadMajorFar,10,P.road],'line-width':['interpolate',['linear'],['zoom'],6,.5,10,1.6,16,9]}},
      {id:'border-region',type:'line',source:src,'source-layer':'boundary',minzoom:4,filter:['all',['match',['get','admin_level'],[3,4],true,false],['!=',['get','maritime'],1]],paint:{'line-color':P.borderRegion,'line-width':.6,'line-dasharray':[3,2]}},
      {id:'border-country',type:'line',source:src,'source-layer':'boundary',filter:['all',['==',['get','admin_level'],2],['!=',['get','maritime'],1]],layout:{'line-join':'round'},paint:{'line-color':P.border,'line-width':['interpolate',['linear'],['zoom'],1,.45,5,.9,10,1.4],'line-dasharray':['case',['==',['get','disputed'],1],['literal',[2,2]],['literal',[1,0]]]}},
      {id:'sea-name',type:'symbol',source:src,'source-layer':'water_name',maxzoom:9,filter:['all',['match',cls,['ocean','sea','gulf','bay'],true,false],['match',['geometry-type'],['Point','MultiPoint'],true,false]],layout:text(['interpolate',['linear'],['zoom'],0,10,3,12,8,13.5],{'text-font':['Noto Sans Italic'],'text-letter-spacing':.14,'text-max-width':6,'text-padding':8}),paint:{'text-color':P.sea,'text-halo-color':P.seaHalo,'text-halo-width':1}},
      {id:'country-major',type:'symbol',source:src,'source-layer':'place',minzoom:2,maxzoom:8,filter:['all',['==',cls,'country'],['<=',['get','rank'],2]],layout:text(['interpolate',['linear'],['zoom'],2,10,6,15],{'text-transform':'uppercase','text-letter-spacing':.08,'text-font':['Noto Sans Bold']}),paint:{'text-color':P.country,'text-halo-color':P.halo,'text-halo-width':1.3}},
      {id:'country',type:'symbol',source:src,'source-layer':'place',minzoom:3.2,maxzoom:8,filter:['all',['==',cls,'country'],['>',['get','rank'],2]],layout:text(['interpolate',['linear'],['zoom'],3,9,7,13],{'text-transform':'uppercase','text-letter-spacing':.06,'text-font':['Noto Sans Bold']}),paint:{'text-color':P.country,'text-halo-color':P.halo,'text-halo-width':1.3}},
      {id:'state',type:'symbol',source:src,'source-layer':'place',minzoom:5.5,maxzoom:8.5,filter:['==',cls,'state'],layout:text(10,{'text-transform':'uppercase','text-letter-spacing':.08}),paint:{'text-color':P.place,'text-halo-color':P.halo,'text-halo-width':1}},
      {id:'city-major',type:'symbol',source:src,'source-layer':'place',minzoom:4.5,maxzoom:7,filter:['all',['==',cls,'city'],['<=',['coalesce',['get','rank'],99],3]],layout:text(['interpolate',['linear'],['zoom'],5,10.5,7,12]),paint:{'text-color':P.city,'text-halo-color':P.halo,'text-halo-width':1.4}},
      {id:'city',type:'symbol',source:src,'source-layer':'place',minzoom:7,filter:['==',cls,'city'],layout:text(['interpolate',['linear'],['zoom'],7,11.5,12,14]),paint:{'text-color':P.city,'text-halo-color':P.halo,'text-halo-width':1.4}},
      {id:'town',type:'symbol',source:src,'source-layer':'place',minzoom:10,filter:['==',cls,'town'],layout:text(['interpolate',['linear'],['zoom'],10,10,14,12.5]),paint:{'text-color':P.place,'text-halo-color':P.halo,'text-halo-width':1.3}},
      {id:'village',type:'symbol',source:src,'source-layer':'place',minzoom:12.5,filter:['match',cls,['village','suburb'],true,false],layout:text(10.5),paint:{'text-color':P.place,'text-halo-color':P.halo,'text-halo-width':1.2}}
    ]};
  }

  /* Plongée depuis le globe : la carte démarre sur la même image satellite que la planète
     (NASA Blue Marble, service GIBS, domaine public), puis passe en deux niveaux de zoom
     au style clair habituel, plus lisible de près. */
  const GIBS='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg';
  function diveStyle(st,z0){
    /* Images satellite nettes jusqu’au zoom 8 (500 m) ; le style clair prend le relais entre 8,2 et 9,2. */
    const za=Math.max(z0+.5,8.2),z1=za+1,Z=(dark,light)=>['interpolate-hcl',['linear'],['zoom'],za,dark,z1,light];
    const set=(id,prop,value)=>{const layer=st.layers.find(l=>l.id===id);if(layer)layer.paint[prop]=value;};
    st.sources.nasa={type:'raster',tiles:[GIBS],tileSize:256,maxzoom:8,attribution:'Images satellite : NASA Blue Marble (GIBS)'};
    const at=st.layers.findIndex(l=>l.id==='building');
    /* L’océan du globe est bleui par l’atmosphère : un voile bleu sur l’eau garde la même teinte à la plongée. */
    st.layers.splice(at<0?st.layers.length:at,0,{id:'nasa',type:'raster',source:'nasa',paint:{'raster-opacity':['interpolate',['linear'],['zoom'],za,1,z1,0],'raster-fade-duration':0,'raster-resampling':'linear'}},
      {id:'nasa-sea',type:'fill',source:'omt','source-layer':'water',filter:['!=',['get','brunnel'],'tunnel'],paint:{'fill-color':'#2a5fc4','fill-opacity':['interpolate',['linear'],['zoom'],za,.3,z1,0]}});
    /* Sous les images satellite, la terre et l’eau du fond clair prennent des tons sombres : une tuile satellite
       pas encore arrivée (plongée ou remontée rapide) laisse voir un fond proche, jamais un carré clair. */
    set('land','background-color',Z('#2f3a2a',P.land));set('water','fill-color',Z('#020416',P.water));set('wood','fill-color',Z('#2c4530',P.wood));set('ice','fill-color',Z('#dfe6ea',P.ice));
    set('sea-name','text-color',Z('#E6F4F8',P.sea));set('sea-name','text-halo-color',Z('rgba(2,10,30,.55)',P.seaHalo));
    for(const id of ['country-major','country','state','city-major','city']){set(id,'text-color',Z('#F4F7FF',id==='city-major'||id==='city'?P.city:id==='state'?P.place:P.country));set(id,'text-halo-color',Z('rgba(2,10,30,.6)',P.halo));}
    set('border-country','line-color',Z('rgba(255,255,255,.45)',P.border));
    set('border-region','line-color',Z('rgba(255,255,255,.25)',P.borderRegion));
    set('road-major','line-color',Z('rgba(255,255,255,.35)',P.road));
    return st;
  }

  /* ---------- Interface : panneau, filtres, commandes ---------- */
  const ICONS={
    plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
    locate:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/><circle cx="12" cy="12" r="7.2"/>',
    world:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 3 4 5.9 4 9s-1.4 6-4 9c-2.6-3-4-5.9-4-9s1.4-6 4-9z"/>',
    close:'<path d="M6 6l12 12M18 6 6 18"/>',arrow:'<path d="M5 12h13"/><path d="M12.5 6 19 12l-6.5 6"/>',
    trip:'<path d="M12 5v14M5 12h14"/>',relief:'<path d="m3 19 6.5-11 4 6.5 2.5-3.5L21 19z"/>',chevron:'<path d="m6 15 6-6 6 6"/>',
    expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',shrink:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'
  };
  const icon=(k,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
  function build(){
    if(built)return true;
    wrap=$('#spotMapWrap');const host=$('#spotMap');if(!wrap||!host)return false;
    built=true;wrap.classList.add('omap');host.removeAttribute('style');
    wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Carte des spots');
    panel=document.createElement('aside');panel.className='omap-panel';panel.setAttribute('aria-label','Spots dans cette zone');
    panel.innerHTML=`<button type="button" class="omap-sheet-head" aria-expanded="false" aria-controls="omapList"><span class="omap-grip" aria-hidden="true"></span><span class="omap-head-text"><b class="omap-title"></b><small class="omap-sub"></small></span><span class="omap-sheet-toggle"><span class="omap-sheet-label">Voir la liste</span>${icon('chevron','omap-chev')}</span></button><div class="omap-list" id="omapList"></div>`;
    stage=document.createElement('div');stage.className='omap-stage';
    filters=document.createElement('div');filters.className='omap-filters';filters.setAttribute('role','toolbar');filters.setAttribute('aria-label','Filtres de la carte');
    const ctrls=document.createElement('div');ctrls.className='omap-ctrls';
    ctrls.innerHTML=`<div class="omap-zoom"><button type="button" data-omap="in" aria-label="Zoom avant" title="Zoom avant">${icon('plus')}</button><button type="button" data-omap="out" aria-label="Zoom arrière" title="Zoom arrière">${icon('minus')}</button></div><button type="button" data-omap="locate" aria-label="Me localiser" title="Me localiser">${icon('locate')}</button><button type="button" data-omap="world" aria-label="Revenir à la vue du monde" title="Vue du monde">${icon('world')}</button>`;
    const fs=$('#mapFsBtn');if(fs)ctrls.append(fs);
    card=document.createElement('article');card.className='omap-card';card.hidden=true;card.setAttribute('aria-live','polite');
    empty=document.createElement('div');empty.className='omap-empty';empty.hidden=true;
    status=document.createElement('p');status.className='omap-status';status.setAttribute('role','status');status.textContent='Chargement de la carte…';
    const planetHost=document.createElement('div');planetHost.className='omap-globe';
    const credit=document.createElement('p');credit.className='omap-credit';credit.textContent='Images : NASA Blue Marble, Black Marble et ciel SVS';
    host.before(stage);stage.append(host,planetHost,credit,filters,ctrls,card,empty,status);wrap.prepend(panel);
    wrap.classList.toggle('is-globe',useGlobe());
    list=panel.querySelector('.omap-list');
    $('#mapBar')?.remove();
    panel.querySelector('.omap-sheet-head').addEventListener('click',()=>setSheet(!sheetOpen));
    panel.addEventListener('click',onPanelClick);
    filters.addEventListener('click',e=>{
      const b=e.target.closest('[data-map-sport]');if(b){choose(b.dataset.mapSport||null);return;}
      /* « En saison » et « Nouveautés » s’ajoutent au niveau choisi (même filtre que la liste d’Explorer). */
      const t=e.target.closest('[data-map-filter]');if(!t)return;
      const part=t.dataset.mapFilter;setFilter(window.SpotRank?window.SpotRank.toggleFilter(currentFilter,part):part);
      filters.querySelector(`[data-map-filter="${part}"]`)?.focus({preventScroll:true});
    });
    /* Le menu ne choisit que le niveau : la saison et les nouveautés déjà actives restent. */
    filters.addEventListener('change',e=>{if(!e.target.matches('[data-map-level]'))return;
      const v=e.target.value,R=window.SpotRank;if(v==='multi')return;
      setFilter(R?R.formatFilter({...R.parseFilter(currentFilter),levels:v==='all'?[]:[v]}):v);
      filters.querySelector('select')?.focus({preventScroll:true});});
    ctrls.addEventListener('click',e=>{
      const b=e.target.closest('[data-omap]');if(!b)return;const k=b.dataset.omap,onGlobe=mode==='globe'&&planet;
      if(!onGlobe&&!map)return;
      if(k==='in'){if(onGlobe)planet.zoomIn();else map.zoomIn();}
      if(k==='out'){if(onGlobe)planet.zoomOut();else if(planet&&mapWidthKm(map.getZoom()-1)>RISE_KM)rise({animateOut:true});else map.zoomOut();}
      if(k==='world')overview(true);
      if(k==='locate')locate();
    });
    card.addEventListener('click',onCardClick);
    /* Tiroir posé ou redimensionné (plein écran sur téléphone) : la planète recalcule sa marge basse. */
    if('ResizeObserver' in window)new ResizeObserver(()=>{if(immersive())repad();}).observe(panel);
    /* Un geste sur la planète ou la carte interrompt une plongée en cours. */
    const cut=e=>{if(flight&&e.target.closest?.('.omap-globe,#spotMap'))endFlight(true);};
    stage.addEventListener('pointerdown',cut,true);stage.addEventListener('wheel',cut,{capture:true,passive:true});
    let downAt=null;
    stage.addEventListener('pointerdown',e=>{downAt=e.target.closest?.('.omap-globe,#spotMap')?[e.clientX,e.clientY]:null;},true);
    stage.addEventListener('pointermove',e=>{if(downAt&&Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])>10){downAt=null;dropRegion();}},true);
    stage.addEventListener('pointerup',()=>{downAt=null;},true);
    stage.addEventListener('wheel',e=>{if(e.target.closest?.('.omap-globe,#spotMap'))dropRegion();},{capture:true,passive:true});
    wrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&!card.hidden&&!terrainOverlay){e.stopPropagation();closeCard();}});
    addEventListener('resize',()=>{if(!mapVisible())return;syncMode();size();cream();planet?.setPadding(planetPad());map?.resize();mapBudget();updateMinZoom();revealActivity();});
    return true;
  }
  /* Explorer en grand écran (lot C, 14 déc. 2026) : la ligne « 774 spots dans le monde » du panneau flottant ouvre et
     ferme la liste, comme le tiroir du téléphone ; les puces de filtres font doublon avec les tuiles (masquées, CSS) ;
     la Terre entière prend 86 % du petit côté de la zone libre. */
  function syncMode(){
    const head=panel?.querySelector('.omap-sheet-head'),m=mobile(),w=wide();if(!head)return;head.disabled=!(m||w);
    if(m&&filters.parentNode!==stage)stage.prepend(filters);
    if(!m&&filters.parentNode!==panel)panel.prepend(filters);
    if(!m&&!w&&sheetOpen)setSheet(false);
    if(planet&&wideFill!==w){wideFill=w;planet.setFill?.(w?.86:null);}
  }
  function setSheet(open){
    const w=wide(),was=sheetOpen;
    sheetOpen=!!open&&(mobile()||w);wrap?.classList.toggle('sheet-open',sheetOpen);
    const head=panel?.querySelector('.omap-sheet-head');if(!head)return;
    head.setAttribute('aria-expanded',String(sheetOpen));head.querySelector('.omap-sheet-label').textContent=sheetOpen?'Voir la carte':'Voir la liste';
    /* Grand écran : ouvrir la liste ne retire pas le spot choisi (la planète reste visible à côté). */
    if(sheetOpen&&!w)deselect();
    /* La liste se déroule (transform et opacité, 220 ms), jamais en mouvement réduit. */
    if(w&&sheetOpen&&!was&&!calm()&&list?.animate)list.animate([{opacity:0,transform:'translate3d(0,-10px,0)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.8,.3,1)'});
  }
  function renderFilters(){
    const base=candidates(),count=id=>id?base.filter(s=>spotSports(s).includes(id)).length:base.length;
    const scroll=filters.querySelector('.omap-acts')?.scrollLeft||0;
    /* Niveau dans le menu ; « En saison » et « Nouveautés » en interrupteurs à côté : les trois se combinent. */
    const levels=[['all','Tous les niveaux'],['debutant','Débutant'],['intermediaire','Intermédiaire'],['expert','Expert'],['variable','Niveau à évaluer']];
    const toggles=[['season','En saison'],['new','Nouveautés']];
    const R=window.SpotRank,p=R?R.parseFilter(currentFilter):{levels:levels.some(([v])=>v===currentFilter&&v!=='all')?[currentFilter]:[],season:currentFilter==='season',fresh:currentFilter==='new'};
    const lv=p.levels.length>1?'multi':p.levels[0]||'all',on={season:p.season,new:p.fresh};
    filters.innerHTML=`<div class="omap-filt-main">${window.OceanPlan?.button()||''}<label class="omap-level"><span class="omap-sr">Niveau</span><select data-map-level aria-label="Niveau">${levels.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}${lv==='multi'?'<option value="multi">Plusieurs niveaux</option>':''}</select></label>${toggles.map(([v,l])=>`<button type="button" class="omap-toggle" data-map-filter="${v}" aria-pressed="${on[v]}">${l}</button>`).join('')}</div><div class="omap-acts" role="group" aria-label="Activités">${[{id:'',label:'Tout explorer'},...SPORTS].map(s=>{const n=count(s.id);return `<button type="button" data-map-sport="${s.id}" aria-pressed="${(activeSport||'')===s.id}" ${n||!s.id?'':'disabled'} style="--c:${s.id?color(s.id):'var(--t-deep,#0b2d7a)'}"><i aria-hidden="true"></i><span>${esc(s.label)}</span><small>${n}</small></button>`;}).join('')}</div>`;
    filters.querySelector('select').value=lv;filters.querySelector('.omap-acts').scrollLeft=scroll;
    revealActivity();
  }
  function revealActivity(){
    const bar=filters?.querySelector('.omap-acts'),on=bar?.querySelector('[aria-pressed=true]');
    if(!bar?.clientWidth||!on)return;
    /* Sur mobile, la puce reste aussi en dehors du fondu au bord du défileur. */
    const a=on.getBoundingClientRect(),b=bar.getBoundingClientRect(),rtl=getComputedStyle(bar).direction==='rtl',edge=mobile()?28:2;
    const left=b.left+(rtl?edge:2),right=b.right-(rtl?2:edge);
    /* La rangée commence à son début (« Tout explorer » entier) tant que la puce active y est visible ; on ne fait défiler que si elle est hors champ. */
    const x0=rtl?0:a.left-b.left+bar.scrollLeft,x1=x0+a.width;
    if(!rtl&&x0>=2&&x1<=bar.clientWidth-(edge-2)){bar.scrollLeft=0;return;}
    if(a.left<left)bar.scrollLeft-=left-a.left;else if(a.right>right)bar.scrollLeft+=a.right-right;
  }
  function choose(id){
    window.OceanNavigation?.begin();activeSport=id&&SPORTMAP[id]?id:null;chosenSport=activeSport||'all';
    renderSportFilters();renderWorlds();renderSpots();render(false);saveState();renderHome();
    filters.querySelector(`[data-map-sport="${id||''}"]`)?.focus({preventScroll:true});
  }
  function setFilter(f){window.OceanNavigation?.begin();currentFilter=f;if(typeof syncFilterChips==='function')syncFilterChips();renderSpots();render(false);}
  function reset(){window.OceanNavigation?.begin();currentFilter='all';currentSearch='';favOnly=false;$('#spotSearch').value='';if(window.OceanPlan?.active?.())window.OceanPlan.set(null);window.OceanCollections?.clear();const ex=document.querySelector('#spotMapWrap .ex-top input');if(ex){ex.value='';const c=ex.parentNode?.querySelector('[data-ex=clear]');if(c)c.hidden=true;}$('#favChip')?.classList.remove('active');if(typeof syncFilterChips==='function')syncFilterChips();choose(null);}

  /* Hauteur : la carte occupe l’écran restant, sans passer sous la barre d’onglets. */
  function size(){
    if(!wrap||wrap.classList.contains('full'))return;
    /* Grand écran : la scène prend toute la zone de contenu (app-shell.css, height:100%) ; plus de hauteur calculée. */
    if(wide()){wrap.classList.remove('is-narrow');wrap.style.removeProperty('--omap-h');return;}
    const scr=$('#screenWrap');if(!scr)return;
    const s=scr.getBoundingClientRect(),top=wrap.getBoundingClientRect().top-s.top+scr.scrollTop;
    let bottom=innerHeight;const nav=document.querySelector('.nav');if(nav){const r=nav.getBoundingClientRect();if(r.top>innerHeight*.5)bottom=r.top;}
    wrap.classList.toggle('is-narrow',(stage?.clientWidth||innerWidth)<700);
    wrap.style.setProperty('--omap-h',Math.round(Math.max(440,Math.min(bottom-s.top-top-12,1100)))+'px');
  }

  /* ---------- Carte ---------- */
  /* Test unique de WebGL 2 (le même que le globe) : chaque getContext() crée un vrai contexte, et en créer un à chaque
     déplacement faisait perdre ceux du globe et de la carte (limite de 16 contextes actifs, écran bleu uni sur iPhone). */
  let webgl2=null;
  function webgl(){
    if(window.OceanGlobe?.supported)return window.OceanGlobe.supported();
    if(webgl2===null){webgl2=false;try{const c=document.createElement('canvas');c.width=c.height=1;const gl=c.getContext('webgl2');webgl2=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch(_){}}
    return webgl2;
  }
  /* Mémoire graphique courte : dès qu’un contexte WebGL a été retiré par le système, les canevas suivants (carte, globe,
     relief, petites cartes) repassent à ×2 au plus sur téléphone, jusqu’à la fermeture de l’onglet ou de l’app. */
  let gpuTight=false;try{gpuTight=sessionStorage.getItem('oceanbuddy_gpu_tight')==='1';}catch(_){}
  function tighten(){if(gpuTight)return;gpuTight=true;try{sessionStorage.setItem('oceanbuddy_gpu_tight','1');}catch(_){}}
  const DPR=()=>M.pixelRatio(window.devicePixelRatio,coarse,gpuTight);
  /* Carte détaillée : même plafond de mémoire que le globe (6 millions de pixels de tampon, M.budgetRatio), sur la taille
     réelle de son conteneur ; reposé au redimensionnement quand la valeur change. Jamais sous ×1 (écran 4K à 100 %). */
  const mapDpr=()=>{const c=$('#spotMap');return Math.min(DPR(),Math.max(1,M.budgetRatio(c?.clientWidth,c?.clientHeight)));};
  function mapBudget(){if(!map||!map.setPixelRatio)return;const r=mapDpr();if(Math.abs((map.getPixelRatio?.()||0)-r)>.01)map.setPixelRatio(r);}
  /* Style lisible : la carte existe, son contexte n’est pas perdu et son style est en place (MapLibre le détruit à la perte). */
  const styled=()=>!!map&&!mapLost&&!!map.style;
  /* warmAt : vue de départ imposée par le préchauffage sous le globe ; sinon la vue du globe, ou le monde. */
  let warmAt=null;
  function ensureMap(){
    if(map)return Promise.resolve(map);
    if(starting)return starting;
    let m=null;
    starting=(async()=>{
      if(!webgl())throw Error('webgl');
      const ml=await loadEngine();
      const dive=useGlobe(),at=restoreAt,v=warmAt||(dive&&planet?planet.view():null);warmAt=null;restoreAt=null;
      m=new ml.Map({container:$('#spotMap'),style:dive?diveStyle(style('mercator'),M.mapZoom(DIVE_KM/side(),40)):style(globe()?'globe':'mercator'),center:at?at.center:v?[v.lon,v.lat]:[10,22],zoom:at?at.zoom:v?M.mapZoom(v.kmPerPx,v.lat):1.2,pixelRatio:mapDpr(),minZoom:0,maxZoom:17,renderWorldCopies:true,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,fadeDuration:180,maxTileCacheSize:M.tileCache(coarse),locale:{'Map.Title':'Carte des spots','NavigationControl.ZoomIn':'Zoom avant','NavigationControl.ZoomOut':'Zoom arrière','AttributionControl.ToggleAttribution':'Afficher les sources de la carte'}});
      m.touchZoomRotate.disableRotation();m.keyboard.disableRotation?.();
      m.addControl(new ml.AttributionControl({compact:true}),'bottom-right');foldAttribution(m);
      m.getCanvas().setAttribute('aria-label','Carte interactive des spots. Utilise les flèches pour te déplacer, plus et moins pour zoomer.');
      const made=m;made.on('webglcontextlost',()=>onMapLost(made));
      /* Contexte perdu avant même le premier rendu : échec immédiat plutôt que 20 s d’attente. */
      await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('timeout')),20000);m.once('load',()=>{clearTimeout(t);resolve();});m.once('webglcontextlost',()=>{clearTimeout(t);reject(Error('webglcontextlost'));});});
      map=m;mapLost=false;engineReady(ml);return m;
    })();
    starting.catch(()=>{try{m?.remove();}catch(_){}m=null;starting=null;});
    return starting;
  }
  /* Pendant une plongée, les points et groupes de la carte restent invisibles ; ils reviennent en fondu à l’arrivée. */
  const FADE={duration:380,delay:0},DOT_OPACITY=['interpolate',['linear'],['zoom'],0,.88,6,.95,10,1],DOT_STROKE=['interpolate',['linear'],['zoom'],0,.85,6,1];
  function spotLayers(on){
    if(!styled()||!map.getLayer('dots'))return;
    try{
      map.setPaintProperty('clusters','circle-opacity',on?.94:0);map.setPaintProperty('clusters','circle-stroke-opacity',on?1:0);
      map.setPaintProperty('cluster-count','text-opacity',on?1:0);map.setPaintProperty('spot-label','text-opacity',on?1:0);
      map.setPaintProperty('dots','circle-opacity',on?DOT_OPACITY:0);map.setPaintProperty('dots','circle-stroke-opacity',on?DOT_STROKE:0);
    }catch(_){}
  }
  function engineReady(ml){
    /* Spots regroupés de loin (comme sur le globe), séparés à partir du zoom 9. */
    map.addSource('spots',{type:'geojson',data:{type:'FeatureCollection',features:[]},promoteId:'id',buffer:32,cluster:true,clusterMaxZoom:8,clusterRadius:44});
    map.addLayer({id:'clusters',type:'circle',source:'spots',filter:['has','point_count'],paint:{
      'circle-color':themeColor('--t-deep','#06303e'),'circle-opacity':.94,'circle-opacity-transition':FADE,'circle-stroke-opacity':1,'circle-stroke-opacity-transition':FADE,'circle-stroke-color':P.card,'circle-stroke-width':2.5,
      'circle-radius':['interpolate',['linear'],['get','point_count'],2,15,10,18,40,22,150,27]}});
    map.addLayer({id:'cluster-count',type:'symbol',source:'spots',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-font':['Noto Sans Bold'],'text-size':13,'text-allow-overlap':true},paint:{'text-color':themeColor('--t-on-main','#fef9eb'),'text-opacity':1,'text-opacity-transition':FADE}});
    const H=['boolean',['feature-state','hover'],false];
    /* Un point net par spot, coloré par activité, liseré blanc ; il grossit avec le zoom. */
    map.addLayer({id:'dots',type:'circle',source:'spots',filter:['!',['has','point_count']],layout:{'circle-sort-key':['get','k']},paint:{
            'circle-radius':['interpolate',['linear'],['zoom'],0,['case',H,5.2,3],2,['case',H,5.7,3.5],5,['case',H,6.7,4.5],8,['case',H,8.0,5.8],12,['case',H,9.4,7.2],16,['case',H,10.4,8.2]],
      'circle-color':['get','c'],
      'circle-stroke-color':P.card,
      'circle-stroke-width':['interpolate',['linear'],['zoom'],0,.9,6,1.4,12,2],
      'circle-opacity':DOT_OPACITY,'circle-opacity-transition':FADE,
      'circle-stroke-opacity':DOT_STROKE,'circle-stroke-opacity-transition':FADE,
      'circle-pitch-alignment':'map'}});
    map.addLayer({id:'spot-label',type:'symbol',source:'spots',minzoom:8.5,filter:['!',['has','point_count']],layout:{'text-field':['get','n'],'text-font':['Noto Sans Bold'],'text-size':['interpolate',['linear'],['zoom'],8.5,11,14,12.5],'text-variable-anchor':['left','right','top','bottom'],'text-radial-offset':.85,'text-justify':'auto','text-max-width':9,'text-padding':3,'symbol-sort-key':['get','k']},paint:{'text-color':P.country,'text-halo-color':P.halo,'text-halo-width':1.6,'text-opacity':1,'text-opacity-transition':FADE}});
    selectedMarker=new ml.Marker({element:Object.assign(document.createElement('div'),{className:'omap-selected'}),anchor:'bottom'});
    userDot=new ml.Marker({element:Object.assign(document.createElement('div'),{className:'omap-user'}),anchor:'center'});
    tip=new ml.Popup({closeButton:false,closeOnClick:false,className:'omap-tip',offset:12,maxWidth:'240px'});
    map.on('click',onMapClick);
    map.on('mousemove',e=>{const f=pick(e.point)[0];map.getCanvas().style.cursor=f?'pointer':'';hover(f);if(f&&matchMedia('(hover:hover)').matches&&f.properties.id!==selected){tip.setLngLat(f.geometry.coordinates).setText(f.properties.n).addTo(map);}else tip.remove();});
    map.on('mouseout',()=>{tip.remove();hover(null);});
    map.on('zoom',()=>worldState());
    map.on('moveend',()=>{if(mode!=='map'||flight)return;clearTimeout(listTimer);listTimer=setTimeout(updateList,80);updateMinZoom();});
    /* En dézoomant (geste de l’utilisateur), la carte rend la main au globe. */
    let userZoom=false;
    map.on('zoomstart',e=>{userZoom=!!e.originalEvent;});
    map.on('zoomend',()=>{if(userZoom&&mode==='map'&&planet&&!diving&&mapWidthKm()>RISE_KM*.98)rise();userZoom=false;});
    /* Tuiles ou style en échec : pas de fond vide sans explication. */
    map.on('error',e=>{if(/glyph|font/i.test(String(e?.error?.message||'')))return;if(e?.sourceId||e?.tile)tileTrouble();});
    map.on('sourcedata',e=>{if(e.tile)tileOk=Date.now();});
    map.on('idle',()=>{if(tileWarned&&!M.tilesFailing(tileErrors,tileOk,Date.now()))clearNote('tiles');});
    status.hidden=true;
    updateMinZoom();
  }
  function hover(f){
    if(!styled())return;
    const id=f?.properties.id??null;if(id===hovered)return;
    if(hovered!==null)map.setFeatureState({source:'spots',id:hovered},{hover:false});
    hovered=id;if(id!==null)map.setFeatureState({source:'spots',id},{hover:true});
  }
  /* Spots sous le doigt, du plus proche au plus lointain. */
  function pick(point,d=mobile()?15:9){
    if(!styled()||!map.getLayer('dots'))return [];
    const found=map.queryRenderedFeatures([[point.x-d,point.y-d],[point.x+d,point.y+d]],{layers:['dots']});
    const seen=new Set(),at=f=>{const p=map.project(f.geometry.coordinates);return Math.hypot(p.x-point.x,p.y-point.y);};
    return found.filter(f=>!seen.has(f.properties.id)&&seen.add(f.properties.id)).sort((a,b)=>at(a)-at(b));
  }
  function onMapClick(e){
    if(!styled())return;
    /* Groupe de spots : on zoome jusqu’à ce qu’il s’ouvre. */
    const cl=map.queryRenderedFeatures([[e.point.x-14,e.point.y-14],[e.point.x+14,e.point.y+14]],{layers:['clusters']})[0];
    if(cl){const src=map.getSource('spots'),id=cl.properties.cluster_id;Promise.resolve(src.getClusterExpansionZoom(id)).then(z=>{map.easeTo({center:cl.geometry.coordinates,zoom:Math.min(z+.3,12),duration:650});}).catch(()=>{map.easeTo({center:cl.geometry.coordinates,zoom:map.getZoom()+2,duration:650});});return;}
    const found=pick(e.point);
    if(!found.length){deselect();return;}
    const near=found[0],p=map.project(near.geometry.coordinates);
    if(found.length===1||Math.hypot(p.x-e.point.x,p.y-e.point.y)<3.5){select(near.properties.id);return;}
    /* Zone très dense vue de loin : on s’approche ; sinon, petite liste pour choisir. */
    if(found.length>12&&map.getZoom()<9){map.easeTo({center:e.lngLat,zoom:Math.min(map.getZoom()+2.5,12),duration:600});return;}
    showStack(found.map(f=>f.properties.id));
  }
  /* Explorer en plein écran (app-shell.js) : recherche et filtres en haut, tiroir et onglets en bas. */
  const immersive=()=>document.body.classList.contains('explore-immersive');
  /* Grand écran (960 px et plus), vue Planète : scène bord à bord, panneau flottant à gauche (app-shell.js, explore-wide). */
  const wide=()=>document.body.classList.contains('explore-wide');
  let wideFill=false;
  /* Marge gauche de la zone libre : le panneau d’Explorer (en-tête et liste, même largeur) et 16 px de chaque côté ; rien
     quand il est replié en pastille. Plein écran : l’en-tête est sous la carte, seule la liste flotte. */
  /* Scène étroite (fenêtre de 960 à 1200 px, revue du 14 déc.) : le panneau ouvert ne réduit plus la planète à 290 px. La
     zone libre garde au moins les trois quarts de la hauteur de la scène ; la planète passe alors en partie sous le
     panneau, qui flotte dessus, au lieu d’être coincée dans les 340 px restants. */
  const wideLeft=()=>{if(document.body.classList.contains('explore-folded'))return 0;const h=wrap?.classList.contains('full')?panel:document.querySelector('#spots>.exl-head');const w=h?.offsetWidth||0;if(!w)return 0;
    const W=stage?.clientWidth||0,H=stage?.clientHeight||0;if(pickRegion)return w+32;return W&&H?Math.max(0,Math.min(w+32,Math.round(W-74-H*.75))):w+32;};
  /* Hauteur de l’aperçu du spot affiché (pas celui qui attend la fin d’une plongée). */
  const cardH=()=>card&&!card.hidden&&!card.classList.contains('is-waiting')?card.offsetHeight:0;
  let topProbe=null;
  const safeTop=()=>{if(!topProbe){topProbe=document.createElement('div');topProbe.style.cssText='position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';document.body.append(topProbe);}return topProbe.offsetHeight||0;};
  /* Paysage téléphone : les marges verticales fixes ne doivent jamais manger plus de 55 % de la hauteur. */
  /* Téléphone en hauteur (en-tête d’Explorer en haut, tiroir en bas, 29 nov. 2026) : jusqu’à 72 %. */
  function capV(top,bottom){const h=stage?.clientHeight||innerHeight,w=stage?.clientWidth||innerWidth,max=Math.round(h*(h>w*1.4?.72:.55)),t=Math.min(top,max);return {top:t,bottom:Math.min(bottom,max-t)};}
  function pad(){
    if(immersive()){const card2=card&&!card.hidden?card.offsetHeight+20:0;return {...capV(headBottom()+10,Math.max(card2,150)+90),left:24,right:64};}
    if(wide()){const l=wideLeft(),c=cardH();return {top:24,bottom:c?c+40:30,left:l?l+16:24,right:84};}
    const m=mobile(),w=stage?.clientWidth||0,top=m?(filters?.offsetHeight||40)+26:30;
    return {top:Math.min(top,120),bottom:m?(card&&!card.hidden?card.offsetHeight+80:80):(card&&!card.hidden?40:30),left:m?24:(card&&!card.hidden&&w>900?440:48),right:m?60:84};
  }
  /* Marges du globe : sur mobile, filtres en haut et tiroir de liste en bas. */
  /* Plein écran : le haut libre commence sous l’en-tête d’Explorer (explore-list.js, --exl-head-h sur <body>) ; le bas, au
     tiroir des continents. */
  const headBottom=()=>{const v=parseFloat(document.body.style.getPropertyValue('--exl-head-h'));return v>0?v+6:safeTop()+110;};
  /* Tiroir replié : marge fixée sur son en-tête (jamais sur la liste dessous), pour que la hauteur du tiroir ne change pas la largeur de la vue, donc le titre « monde / zone » (revue du 2 déc. 2026). */
  const panelTop=()=>{const h=stage?.clientHeight||innerHeight;if(!panel||!panel.offsetHeight||wrap?.classList.contains('has-card'))return 200;const r=panel.getBoundingClientRect(),s=stage.getBoundingClientRect(),hd=panel.querySelector('.omap-sheet-head'),tall=wrap?.classList.contains('sheet-open')||!hd?r.top:r.bottom-Math.max(hd.offsetHeight,58)-(hd.offsetTop||0);return Math.max(160,Math.round(s.top+h-tall+12));};
  function planetPad(){if(immersive())return {...capV(headBottom(),panelTop()),left:0,right:0};if(wide()){const c=cardH();return {top:0,bottom:c?c+40:0,left:wideLeft(),right:74};}return mobile()?{top:Math.min((filters?.offsetHeight||40)+18,110),bottom:64,left:0,right:0}:{top:0,bottom:0,left:0,right:0};}
  /* Petit côté de la zone utile : la même mesure relie les km du globe et le zoom de la carte. */
  function side(){const p=planetPad(),w=stage?.clientWidth||innerWidth,h=stage?.clientHeight||innerHeight;return Math.max(1,Math.min(w-p.left-p.right,h-p.top-p.bottom));}
  const clampLat=lat=>Math.max(-70,Math.min(70,lat));
  function mapWidthKm(zoom=map.getZoom()){return M.kmPerPx(zoom,clampLat(map.getCenter().lat))*side();}
  /* Centre de la vue courante, globe ou carte. */
  function viewCenter(){
    if(mode==='globe'&&planet){const v=planet.view();return {lat:v.lat,lon:v.lon};}
    const c=map?.getCenter();return c?{lat:c.lat,lon:c.lng}:{...HOME};
  }

  /* ---------- Globe ⇄ carte détaillée ---------- */
  function ensurePlanet(){
    if(planet)return Promise.resolve(planet);
    if(planetStarting)return planetStarting;
    const host=stage.querySelector('.omap-globe');
    let prefs={};try{prefs=JSON.parse(localStorage.getItem('oceanbuddy_globe')||'{}')||{};}catch(_){}
    let made=null;
    planetStarting=window.OceanGlobe.create(host,{
      onContextLost:()=>{if(made&&made===planet)onPlanetLost();},
      minWidthKm:DIVE_KM,lighting:prefs.light,clouds:prefs.clouds===true,tight:gpuTight,
      onSelect:id=>select(id),
      onEmpty:()=>deselect(),
      onView:()=>{if(mode!=='globe')return;worldState();clearTimeout(listTimer);listTimer=setTimeout(updateList,90);},
      onDive:v=>dive(v),
      /* Emblème d’un pays : on vole vers ses spots. */
      onCountry:name=>{const pts=rows.filter(s=>s.country===name).map(s=>COORDS[s.id]);if(pts.length&&planet){deselect();planet.fit(pts,{minWidthKm:planet.minWidthKm,maxWidthKm:WORLD_KM*.8});}}
    }).then(p=>{
      planet=made=p;planet.setPadding(planetPad());wideFill=wide();planet.setFill?.(wideFill?.86:null);cream();requestAnimationFrame(()=>requestAnimationFrame(repad));
      wrap.classList.toggle('is-planet',mode==='globe');
      /* La carte détaillée se prépare en arrière-plan : la première plongée est plus rapide. */
      if(!host.dataset.watched){host.dataset.watched='1';watchGestures(host);}
      setTimeout(()=>{loadEngine().then(()=>scheduleWarm(0)).catch(()=>{});},2500);
      return p;
    });
    /* Un échec ponctuel (réseau, cache) ne condamne pas le globe : on réessaie une fois avant la carte à plat. */
    /* Globe créé mais mise en place interrompue : on le détruit, sinon le nouvel essai reprendrait un globe sans canevas. */
    planetStarting.catch(e=>{console.warn('Globe 3D :',e);planetStarting=null;if(planet){const p=planet;planet=null;try{p.destroy();}catch(_){}}host.replaceChildren();if(++planetTries>=2){planetFailed=true;wrap?.classList.remove('is-globe','is-planet');}});
    return planetStarting;
  }
  /* Préchauffage : la carte détaillée (contexte WebGL, puis compilation des shaders au premier rendu, 0,5 à 1 s
     sous ralentissement CPU) se crée cachée sous le globe, quand le globe est au repos. La première plongée
     ne fige plus le geste. Jamais pendant un geste, un vol du globe, une scène d’activité ou hors de l’écran. */
  let warmTimer=0,warmIdle=0,warmView=null,lastGesture=0,pointersDown=0,warmTries=0;
  function watchGestures(host){
    const down=()=>{pointersDown++;lastGesture=performance.now();},up=()=>{pointersDown=Math.max(0,pointersDown-1);lastGesture=performance.now();};
    host.addEventListener('pointerdown',down,true);
    for(const t of ['pointerup','pointercancel'])host.addEventListener(t,up,true);
    host.addEventListener('wheel',()=>{lastGesture=performance.now();},{capture:true,passive:true});
  }
  /* Globe immobile entre deux relevés. Seule exception : la lente rotation d’ambiance de la vue du monde
     (longitude seule, 0,0016° par ms dans ocean-globe.js), qui ne s’arrête jamais d’elle-même. */
  function still(a,b){
    if(!a)return false;
    const dLon=Math.abs(((b.lon-a.lon)%360+540)%360-180);
    return Math.abs(b.lat-a.lat)<1e-3&&Math.abs(b.w-a.w)<=b.w*1e-3&&dLon<=.002*(b.t-a.t)+1e-3;
  }
  function scheduleWarm(delay){
    clearTimeout(warmTimer);if(warmIdle&&window.cancelIdleCallback)cancelIdleCallback(warmIdle);warmIdle=0;
    if(map||starting||!planet||planetFailed||warmTries>=2)return;
    warmTimer=setTimeout(()=>{
      if(window.requestIdleCallback)warmIdle=requestIdleCallback(()=>{warmIdle=0;warm();},{timeout:2000});else warm();
    },delay);
  }
  function warm(){
    if(map||starting||!planet)return;
    /* Le globe doit être visible et immobile : même vue à deux relevés successifs, aucun doigt posé depuis 1 s. */
    const shown=mode==='globe'&&!diving&&!globeFrozen&&!document.hidden&&!terrainOverlay&&mapVisible()&&(stage?.clientWidth||0)>0&&(stage?.clientHeight||0)>0;
    if(!shown){warmView=null;scheduleWarm(3000);return;}
    const now=performance.now(),v=planet.view(),was=warmView,quiet=now-lastGesture;
    warmView={lat:v.lat,lon:v.lon,w:v.widthKm,t:now};
    if(pointersDown&&quiet>10000)pointersDown=0;/* relâchement perdu (élément retiré pendant le geste) */
    if(pointersDown||quiet<1000||!still(was,warmView)){scheduleWarm(pointersDown?600:Math.max(350,1000-quiet));return;}
    /* Même centre que le globe, à l’échelle de la plongée : tuiles et shaders utiles à la première plongée. */
    warmAt={lat:v.lat,lon:v.lon,kmPerPx:DIVE_KM/side()};
    warmTries++;
    ensureMap().then(()=>{setData();}).catch(()=>{scheduleWarm(8000);});
  }
  function setMode(next){
    mode=next;clearTimeout(modeTimer);
    wrap.classList.toggle('is-map',next==='map');
    wrap.classList.toggle('is-planet',next==='globe'&&!!planet);
    if(next==='globe'){planet?.setActive(true);tip?.remove();if(map)hover(null);}
    else modeTimer=setTimeout(()=>{if(mode==='map')planet?.setActive(false,{release:true});},420);
    worldState(true);
  }
  /* Scène d’activité à l’écran : le globe se fige (une seule scène GPU animée), puis reprend. */
  let globeFrozen=false;
  const resumeGlobe=()=>{
    if(globeFrozen){globeFrozen=false;if(planet&&mode==='globe')planet.setActive(true);}
  };
  document.addEventListener('ocean:transition',e=>{
    if(e.detail){if(planet&&mode==='globe'){globeFrozen=true;planet.setActive(false);}return;}
    resumeGlobe();
  });
  /* Le canevas masqué par setActive(false) revient avant les deux images de préparation du fondu. */
  document.addEventListener('ocean:transition-ready',resumeGlobe);
  /* Plongée : la carte reprend le centre et l’échelle exacts du globe, puis poursuit le zoom. */
  function dive(v,target){
    if(diving||!planet)return;
    /* Groupe de spots serré : un seul vol continu jusqu’à la carte rapprochée. */
    if(v.direct)return flyToPose(v);
    diving=true;
    const slow=setTimeout(()=>{status.hidden=false;status.classList.add('is-soft');status.textContent='Plongée vers la carte détaillée…';},250);
    ensureMap().then(m=>{
      m.resize();
      m.jumpTo({center:[v.lon,v.lat],zoom:M.mapZoom(v.kmPerPx,v.lat),padding:planetPad()});
      updateMinZoom();setData();
      if(selected){const s=SPOTS.find(x=>x.id===selected);if(s)placeSelected(s);}
      if(typeof userPos!=='undefined'&&userPos&&userDot)userDot.setLngLat([userPos.lon,userPos.lat]).addTo(m);
      let shown=false;
      const reveal=()=>{
        if(shown)return;shown=true;clearTimeout(slow);status.hidden=true;status.classList.remove('is-soft');
        setMode('map');diving=false;
        if(target)m.flyTo({...target,padding:pad(),duration:1100});
        else if(v.reason!=='cluster')m.easeTo({zoom:m.getZoom()+.8,duration:450});
        updateList();
      };
      if(m.areTilesLoaded?.())reveal();else{m.once('idle',reveal);setTimeout(reveal,900);}
    }).catch(()=>{
      clearTimeout(slow);diving=false;status.hidden=true;status.classList.remove('is-soft');
      if(typeof toast==='function')toast('Carte détaillée indisponible pour le moment.');
    });
  }
  /* Remontée : le globe reprend là où la carte en est. */
  function rise({animateOut=false}={}){
    if(!planet||mode==='globe'||flight)return;
    if(!map){tip?.remove();setMode('globe');updateList();return;}
    const c=map.getCenter();
    planet.jumpTo({lat:Math.max(-78,Math.min(78,c.lat)),lon:c.lng,widthKm:Math.max(mapWidthKm(),planet.minWidthKm)});
    tip?.remove();
    setMode('globe');
    if(animateOut)planet.zoomOut();
    if(selected)planet.setSelected(selected);
    updateList();
  }

  /* ---------- Plongée cinématique vers un spot ----------
     Toucher un spot depuis le globe lance un seul vol continu (plan de vol : OceanMapModel.divePlan) : la planète
     tourne vers le spot par le plus court chemin, la caméra descend, le globe s’efface en fondu sur la carte
     satellite qui suit exactement la même caméra, puis la carte rapprochée arrive et l’aperçu du spot monte du bas.
     La remontée lit le même plan à l’envers. Un geste interrompt le vol là où il en est. Aucun contexte WebGL
     n’est créé : le globe et la carte existants sont simplement pilotés ensemble, image par image. */
  const ARRIVE_ZOOM=10.6;
  let flight=null,diveOrigin=null,lastFlight=null;
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion');
  const globeHost=()=>stage?.querySelector('.omap-globe');
  const lerpPad=(a,b,t)=>({top:a.top+(b.top-a.top)*t,bottom:a.bottom+(b.bottom-a.bottom)*t,left:a.left+(b.left-a.left)*t,right:a.right+(b.right-a.right)*t});
  function flightPlan(globePose,mapPose){
    const sd=side();
    return M.divePlan(globePose,mapPose,{side:sd,handHi:DIVE_KM/sd,handLo:DIVE_KM/sd/2.6,worldKpp:planet.maxWidthKm/sd});
  }
  function revealCard(){
    if(!card||card.hidden||!card.classList.contains('is-waiting'))return;
    card.classList.remove('is-waiting');card.classList.add('is-landing');
  }
  /* Plongée vers un spot ; false si elle ne peut pas partir (pas de globe, déjà en vol…). */
  function plunge(id){
    const s=SPOTS.find(x=>x.id===id),c=s&&COORDS[s.id];
    if(!s||!c||!planet||planet.lost||mode!=='globe'||diving||terrainOverlay||!stage?.clientWidth)return false;
    const v=planet.view();
    selected=id;tip?.remove();planet.setSelected(id);if(!wide())setSheet(false);
    renderCard(s,true);
    list?.querySelectorAll('.omap-item').forEach(b=>b.classList.toggle('is-on',b.dataset.spot===id));
    diveOrigin={lat:v.lat,lon:v.lon,kmPerPx:v.kmPerPx,spot:id};
    const to={lat:c.lat,lon:c.lon,kmPerPx:M.kmPerPx(ARRIVE_ZOOM,clampLat(c.lat))};
    if(calm()){jumpToSpot(s,c);return true;}
    startFlight({plan:flightPlan({lat:v.lat,lon:v.lon,kmPerPx:v.kmPerPx},to),dir:1,spot:s,padA:planetPad(),padB:pad()});
    return true;
  }
  /* Mouvement réduit (ou repli) : saut direct sur la carte rapprochée, avec un simple fondu. */
  function jumpToSpot(s,c){
    diving=true;
    ensureMap().then(m=>{
      diving=false;if(selected!==s.id)return;
      m.resize();m.jumpTo({center:[c.lon,c.lat],zoom:ARRIVE_ZOOM,pitch:0,padding:pad()});
      updateMinZoom();setData();placeSelected(s);
      wrap.classList.add('is-jump');setTimeout(()=>wrap?.classList.remove('is-jump'),420);
      setMode('map');revealCard();updateList();
    }).catch(()=>{diving=false;revealCard();});
  }
  /* Vol vers une pose de carte sans spot choisi (groupe de spots ouvert depuis le globe). */
  function flyToPose(v){
    if(!planet||planet.lost||mode!=='globe'||diving||calm())return false;
    const g=planet.view(),lat=clampLat(v.lat);
    const kpp=Math.max(v.kmPerPx,M.kmPerPx(12,lat));
    diveOrigin=null;
    startFlight({plan:flightPlan({lat:g.lat,lon:g.lon,kmPerPx:g.kmPerPx},{lat:v.lat,lon:v.lon,kmPerPx:kpp}),dir:1,spot:null,padA:planetPad(),padB:pad()});
    return true;
  }
  /* Remontée vers le globe : même plan, lu à l’envers. target : pose du globe à l’arrivée (par défaut au-dessus
     de la carte, à l’altitude d’où l’on avait plongé). */
  function ascend(target,{overview:toOverview=false}={}){
    if(!planet||planet.lost||!styled()||mode!=='map'||diving||terrainOverlay)return false;
    const c=map.getCenter(),sd=side(),world=planet.maxWidthKm/sd;
    const here={lat:c.lat,lon:c.lng,kmPerPx:M.kmPerPx(map.getZoom(),clampLat(c.lat))};
    /* Carte déjà presque à l’échelle du globe : le relais simple suffit. */
    if(here.kmPerPx>DIVE_KM/sd/2.8)return false;
    const g=target||{lat:Math.max(-78,Math.min(78,c.lat)),lon:c.lng,kmPerPx:Math.max(RISE_KM*1.2/sd,Math.min(world,diveOrigin?.kmPerPx||world))};
    /* Mouvement réduit : retour direct au globe, sans vol. */
    if(calm()){deselect();rise();planet.jumpTo({lat:g.lat,lon:g.lon,widthKm:g.kmPerPx*sd});if(toOverview)planet.overview({lat:g.lat,lon:g.lon},false);
      wrap.classList.add('is-jump');setTimeout(()=>wrap?.classList.remove('is-jump'),420);return true;}
    const padB=map.getPadding?.()||pad();
    deselect();
    startFlight({plan:flightPlan(g,here),dir:-1,spot:null,padA:planetPad(),padB,overview:toOverview?{lat:g.lat,lon:g.lon}:null});
    return true;
  }
  function startFlight(f){
    const now=performance.now();
    const me=flight={...f,start:now,t0:now,last:now,ready:false,failed:false,swapped:false,held:0,stage:0,pose:null,raf:0,hand:1,rate:1,restAt:0,tOk:0};
    /* Instant où le globe commence à s’effacer : la carte cachée se prépare avant. */
    me.handPose=me.plan.to;for(let i=0;i<=120;i++){const q=M.diveAt(me.plan,M.diveProgress(i/120,1));if(q.globe<1){me.hand=i/120;me.handPose=q;break;}}
    diving=true;clearTimeout(modeTimer);
    wrap.classList.add('is-flying');status.hidden=true;
    planet.setFlying(true);
    if(me.dir>0){
      ensureMap().then(m=>{
        if(flight!==me)return;
        m.stop();m.resize();m.setMinZoom(0);setData();spotLayers(false);selectedMarker?.remove();
        me.ready=true;
      }).catch(()=>{if(flight===me)me.failed=true;});
    }else{
      map.stop();map.setMinZoom(0);spotLayers(false);
      planet.setActive(true);planet.setSelected(null);
      me.ready=true;
    }
    me.raf=requestAnimationFrame(flightStep);
  }
  function flightStep(now){
    const f=flight;if(!f)return;f.raf=0;
    if(!planet||planet.lost||(f.ready&&!styled())){endFlight(true);return;}
    const dt=now-f.last;f.last=now;
    /* Image très en retard (onglet masqué, à-coup) : le vol reprend où il en était, sans saut. */
    if(dt>140)f.t0+=dt-34;
    const host=globeHost(),plan=f.plan,toMap=f.dir>0,step=Math.min(dt,34);
    let t=Math.min(1,(now-f.t0)/plan.ms),aim=1;
    if(toMap&&!f.swapped&&!f.go){
      /* Carte indisponible : on reste sur le globe, au-dessus du spot. */
      if(f.failed||f.held>5000){endFlight(true);if(typeof toast==='function')toast('Carte détaillée indisponible pour le moment.');return;}
      /* Le globe ne s’efface que sur une carte prête (jamais d’écran vide). Si elle ne l’est pas encore à l’approche du
         relais, la chute ralentit en douceur et plane juste au-dessus, au lieu de se figer d’un coup en pleine vitesse ;
         elle reprend son élan progressivement dès que la carte est là (ou après 330 ms perdues : avec le ralentissement
         et la reprise, l’attente totale reste d’environ 450 ms, comme avant). */
      const loaded=f.ready&&f.stage>=3&&now-f.restAt>50&&map.areTilesLoaded?.()!==false;
      if(loaded||(f.ready&&f.held>=330))f.go=true;
      else aim=M.diveBrake(t,f.hand);
    }
    /* Allure du vol (1 = temps réel) : elle rejoint sa cible sans à-coup, plus vite pour freiner que pour repartir. */
    f.rate+=(aim-f.rate)*(1-Math.exp(-step/(aim<f.rate?60:130)));
    if(f.rate>.999)f.rate=1;
    else{const lost=step*(1-f.rate);f.t0+=lost;f.held+=lost;t=Math.min(1,(now-f.t0)/plan.ms);}
    let p=M.diveAt(plan,M.diveProgress(t,f.dir));
    /* Dernier garde-fou : au seuil du relais sans carte prête, le vol attend à cette altitude. */
    if(toMap&&!f.swapped&&!f.go&&p.globe<1){
      f.held+=step*f.rate;f.rate=0;t=f.tOk;f.t0=now-t*plan.ms;p=M.diveAt(plan,M.diveProgress(t,f.dir));
      if(p.globe<1)p={...p,globe:1};
    }else if(p.globe>=1)f.tOk=t;
    f.pose=p;
    wrap.classList.toggle('is-handover',p.globe<1);
    if(p.globe>0){planet.pose(p);host.style.opacity=p.globe<1?p.globe.toFixed(3):'1';}
    if(f.ready){
      const follow=()=>map.jumpTo({center:[p.lon,p.lat],zoom:M.mapZoom(p.kmPerPx,clampLat(p.lat)),pitch:p.pitch,padding:lerpPad(f.padA,f.padB,p.low*p.low*(3-2*p.low))});
      if(p.globe<1)follow();
      else if(toMap){
        /* Carte cachée sous le globe : elle charge d’abord la vue exacte du relais, puis celle de l’arrivée, et revient
           attendre au relais (tuiles déjà en mémoire) un peu avant que le globe ne s’efface : quand tout est prêt, le
           feu vert tombe avant la zone de freinage et la chute ne ralentit pas du tout. */
        const to=plan.to,h=f.handPose,rest=()=>{f.restAt=now;map.jumpTo({center:[h.lon,h.lat],zoom:M.mapZoom(h.kmPerPx,clampLat(h.lat)),pitch:0,padding:f.padA});};
        if(f.stage===0){f.stage=1;rest();}
        else if(f.stage===1&&f.spot&&t<f.hand-.2&&map.areTilesLoaded?.()){f.stage=2;map.jumpTo({center:[to.lon,to.lat],zoom:M.mapZoom(to.kmPerPx,clampLat(to.lat)),pitch:0,padding:f.padB});}
        else if(f.stage<3&&t>f.hand-.11){f.stage=3;rest();}
      }
    }
    if(toMap){
      if(p.globe<=0&&!f.swapped){f.swapped=true;host.style.opacity='0';if(f.spot)placeSelected(f.spot);setMode('map');}
      if(f.spot&&t>=plan.cardAt)revealCard();
    }else if(p.globe>=1&&!f.swapped){f.swapped=true;setMode('globe');}
    if(t>=1){endFlight(false);return;}
    f.raf=requestAnimationFrame(flightStep);
  }
  /* Fin du vol (arrivée, interruption par un geste, ou abandon) : chaque moteur retrouve son état normal. */
  function endFlight(interrupted){
    const f=flight;if(!f)return;
    cancelAnimationFrame(f.raf);flight=null;diving=false;
    lastFlight={dir:f.dir,held:Math.round(f.held),ms:Math.round(performance.now()-f.start),planMs:f.plan.ms,interrupted:!!interrupted};
    wrap.classList.remove('is-flying','is-handover');
    /* Carte pas encore prête : on reste sur le globe, même s’il vient de perdre son contexte (la reprise le reconstruit
       en mode globe) ; sinon l’écran restait vide, ni globe ni carte, avec « Reprise de la carte… » affiché. */
    const usable=f.ready&&styled(),host=globeHost(),p=f.pose,onGlobe=!usable||(!planet?.lost&&(interrupted?(p?p.globe>=.5:f.dir>0):f.dir<0));
    if(host)host.style.opacity='';
    if(onGlobe){
      if(mode!=='globe')setMode('globe');
      if(planet&&!planet.lost){planet.setActive(true);planet.settle();if(!interrupted&&f.overview)planet.overview(f.overview,false);}
      if(styled()){if(map.getPitch())map.jumpTo({pitch:0});updateMinZoom();spotLayers(true);}
    }else{
      planet?.setFlying(false);
      if(f.spot&&mode!=='map')placeSelected(f.spot);
      setMode('map');
      if(interrupted)levelMap();
      else if(f.dir>0){const to=f.plan.to;map.jumpTo({center:[to.lon,to.lat],zoom:M.mapZoom(to.kmPerPx,clampLat(to.lat)),pitch:0,padding:f.padB});}
      updateMinZoom();spotLayers(true);
    }
    if(f.dir>0)revealCard();
    updateList();
  }
  /* Carte laissée inclinée par un vol interrompu : elle se remet à plat dès que le geste la relâche. */
  function levelMap(){
    if(!styled()||flight)return;
    if(map.getPitch()<.5)return;
    /* Le geste qui a interrompu le vol peut aussi arrêter ce redressement : on vérifie de nouveau à chaque fin de mouvement. */
    if(!map.isMoving())map.easeTo({pitch:0,duration:300});
    map.once('moveend',()=>setTimeout(levelMap,0));
  }
  /* Fermer l’aperçu juste après une plongée : on remonte vers le globe ; sinon l’aperçu se ferme simplement. */
  function closeCard(){
    const o=diveOrigin,id=selected,c=id&&COORDS[id];
    if(o&&c&&o.spot===id&&mode==='map'&&styled()&&!diving){
      const at=map.getCenter(),near=Math.abs(at.lat-c.lat)<.25&&Math.abs(M.wrapLon(at.lng-c.lon))<.35&&Math.abs(map.getZoom()-ARRIVE_ZOOM)<1.2;
      if(near&&ascend()){diveOrigin=null;return;}
    }
    deselect(true);
  }

  /* ---------- Récupération après perte du contexte WebGL ----------
     iOS retire un contexte WebGL quand la mémoire GPU manque : le canevas reste vide et seul le fond bleu du cadre
     se voit. On affiche un état clair, puis on reconstruit la carte ou le globe à la même caméra, sans recharger la page.
     Pertes répétées (plus de 3 en une minute) : bouton « Recharger la carte ». */
  function note(kind,html,{error=false,soft=false}={}){
    if(!status)return;noteKind=kind;status.hidden=false;
    status.classList.toggle('is-error',error);status.classList.toggle('is-soft',soft);
    status.innerHTML=html;wrap?.classList.toggle('is-recovering',kind==='recover');
  }
  function clearNote(kind){
    if(kind==='tiles')tileWarned=false;
    if(!status||noteKind!==kind)return;
    noteKind='';status.hidden=true;status.classList.remove('is-error','is-soft');status.textContent='';wrap?.classList.remove('is-recovering');
  }
  function recovering(){note('recover','<span class="omap-spin" aria-hidden="true"></span>Reprise de la carte…');}
  function recoveryFailed(){
    wrap?.classList.remove('is-recovering');
    note('failed','<b>La carte s’est interrompue.</b><span>Le téléphone a manqué de mémoire graphique.</span><button type="button" data-omap-reload>Recharger la carte</button>',{error:true});
    status.querySelector('[data-omap-reload]').onclick=()=>{mapLosses=[];planetLosses=[];noteKind='';reloadAll();};
  }
  /* Bouton « Recharger la carte » : reconstruit ce qui manque, sans recharger la page. */
  function reloadAll(){
    recovering();
    if(useGlobe()&&(!planet||planet.lost))rebuildPlanet();
    if(mode==='map'||!useGlobe())rebuildMap();else clearNote('recover');
  }
  /* Carte détaillée sans contexte : on l’abandonne (sa caméra est gardée pour la suivante). */
  function dropMap(){
    const m=map;clearTimeout(lossTimer);
    if(m){try{const c=m.getCenter();restoreAt={center:[c.lng,c.lat],zoom:m.getZoom()};}catch(_){}}
    map=null;starting=null;mapLost=false;lastData='';hovered=null;
    selectedMarker=null;userDot=null;try{tip?.remove();}catch(_){}tip=null;
    if(m){try{m.remove();}catch(_){}}
  }
  function onMapLost(m){
    if(m!==map)return;
    mapLost=true;clearTimeout(lossTimer);tighten();
    /* Carte cachée sous le globe : on la libère, la prochaine plongée en créera une neuve. */
    if(mode!=='map'&&planet&&!planet.lost){dropMap();restoreAt=null;return;}
    const plan=M.recovery([...mapLosses,Date.now()],Date.now());mapLosses=plan.recent;
    if(!plan.auto){dropMap();recoveryFailed();return;}
    recovering();
    /* Court délai : le système libère la mémoire avant qu’on demande un nouveau contexte. */
    lossTimer=setTimeout(()=>{if(m===map)rebuildMap();},LOSS_GRACE);
  }
  function rebuildMap(){
    if(map&&!mapLost&&noteKind==='recover'){clearNote('recover');return;}
    if(map)dropMap();
    recovering();
    ensureMap().then(m=>{
      m.resize();updateMinZoom();setData();
      if(selected){const s=SPOTS.find(x=>x.id===selected);if(s)placeSelected(s);}
      if(typeof userPos!=='undefined'&&userPos&&userDot)userDot.setLngLat([userPos.lon,userPos.lat]).addTo(m);
      clearNote('recover');if(mode==='map'||!planet)updateList();
    }).catch(()=>{recoveryFailed();});
  }
  function onPlanetLost(){
    const p=planet;if(!p)return;
    tighten();
    try{const v=p.view();planetView={lat:v.lat,lon:v.lon,widthKm:v.widthKm};}catch(_){}
    const plan=M.recovery([...planetLosses,Date.now()],Date.now());planetLosses=plan.recent;
    clearTimeout(planetTimer);
    if(!plan.auto){if(mode==='globe')recoveryFailed();return;}
    if(mode==='globe')recovering();
    planetTimer=setTimeout(rebuildPlanet,LOSS_GRACE);
  }
  function rebuildPlanet(){
    clearTimeout(planetTimer);
    const p=planet;planet=null;planetStarting=null;planetData='';
    if(p){try{p.destroy();}catch(_){}}
    stage?.querySelector('.omap-globe')?.replaceChildren();
    ensurePlanet().then(np=>{
      if(planetView)np.jumpTo(planetView);
      planetTries=0;
      np.setPadding(planetPad());wideFill=wide();np.setFill?.(wideFill?.86:null);setData();
      if(selected)np.setSelected(selected);
      if(typeof userPos!=='undefined'&&userPos)np.setUser?.(userPos);
      wrap.classList.toggle('is-planet',mode==='globe');
      if(mode==='globe'){np.setActive(true);clearNote('recover');worldState(true);updateList();}
      /* Globe perdu pendant une plongée qui s’est posée sur la carte : la carte marche, le message de reprise s’en va. */
      else{np.setActive(false,{release:true});if(map&&!mapLost)clearNote('recover');}
    }).catch(()=>{
      /* Deux échecs : le globe est abandonné, la carte à plat prend tout le rôle (comme sans WebGL 2). */
      if(planetFailed){clearNote('recover');if(mode==='globe'){mode='map';wrap.classList.remove('is-globe','is-planet','is-map');render(true);}}
      else if(mode==='globe')recoveryFailed();
      else if(map&&!mapLost)clearNote('recover');
    });
  }
  /* Tuiles en échec répété sans aucune réussite : message discret au lieu d’un fond muet. */
  function tileTrouble(){
    const now=Date.now();tileErrors=[...tileErrors.filter(t=>now-t<4000),now];
    clearTimeout(tileTimer);
    tileTimer=setTimeout(()=>{
      if(noteKind&&noteKind!=='tiles')return;
      if(M.tilesFailing(tileErrors,tileOk,Date.now())){tileWarned=true;note('tiles',navigator.onLine===false?'Hors connexion : le fond de carte ne se charge pas.':'Le fond de carte se charge mal. Vérifie ta connexion.',{soft:true});}
    },1200);
  }

  /* Projection selon la forme de l’écran ; la vue monde est recalculée à chaque changement. */
  function updateMinZoom(){
    if(!styled()||flight)return;
    if(useGlobe()){
      /* Avec le globe, la carte ne sert qu’en détail : toujours à plat, jamais plus large que la remontée. */
      if(map.getProjection?.()?.type!=='mercator')map.setProjection({type:'mercator'});
      map.setMinZoom(Math.max(0,M.mapZoom(RISE_KM*1.3/side(),clampLat(map.getCenter().lat))));
      return;
    }
    const want=globe()?'globe':'mercator';
    if(map.getProjection?.()?.type!==want){map.setProjection({type:want});needFit=true;}
    const h=map.getContainer().clientHeight||500;
    map.setMinZoom(want==='globe'?0:Math.max(0,Math.log2(h/512)-.2));
  }
  /* Globe : il remplit la largeur. Planisphère : tous les spots dans le cadre. */
  function overviewZoom(){
    const c=map.getContainer(),w=c.clientWidth,h=c.clientHeight-(mobile()?140:0);
    if(globe())return Math.log2(Math.min(w*.98,h*.92)*Math.PI/512);
    return Math.max(map.getMinZoom(),Math.min(1.9,Math.log2((w-40)/512)));
  }
  const worldZoom=()=>overviewZoom()+(globe()?1.1:.9);
  function overview(animate){
    pickRegion=null;
    if(planet){
      deselect();
      const pts=rows.map(s=>COORDS[s.id]),c=M.cap(pts);
      if(regionsMode()||!c){
        if(mode==='map'&&animate&&ascend({lat:HOME.lat,lon:HOME.lon,kmPerPx:planet.maxWidthKm/side()},{overview:true}))return;
        if(mode==='map')rise();planet.overview(HOME,animate);return;}
      /* Sélection resserrée déjà visible sur la carte détaillée : on y reste. */
      if(mode==='map'&&map&&c.radius*M.EARTH_KM*2.5+300<RISE_KM){
        const b=M.bounds(pts);map.fitBounds(b,{padding:pad(),maxZoom:11,animate:!!animate,duration:animate?900:0});return;
      }
      if(mode==='map')rise();
      planet.fit(pts,{animate,minWidthKm:planet.minWidthKm});
      return;
    }
    if(!map)return;deselect();
    if(regionsMode()||!rows.length){
      const opts=animate?{duration:900}:{};
      if(globe()){map[animate?'flyTo':'jumpTo']({center:[-18,24],zoom:overviewZoom(),padding:{top:mobile()?60:0,bottom:mobile()?70:0,left:0,right:0},...opts});return;}
      const b=M.bounds(rows.map(s=>COORDS[s.id]));
      const cam=b&&map.cameraForBounds(b,{padding:{top:40,bottom:30,left:30,right:70}});
      map[animate?'flyTo':'jumpTo']({center:cam?.center||[12,20],zoom:Math.max(map.getMinZoom(),Math.min(cam?.zoom??overviewZoom(),2.2)),padding:{top:0,bottom:0,left:0,right:0},...opts});
      return;
    }
    const b=M.bounds(rows.map(s=>COORDS[s.id]));
    if(!b)return;
    const small=Math.abs(b[1][0]-b[0][0])<.02&&Math.abs(b[1][1]-b[0][1])<.02;
    if(small)map[animate?'flyTo':'jumpTo']({center:b[0],zoom:11,padding:pad()});
    else map.fitBounds(b,{padding:pad(),maxZoom:11,animate:!!animate,duration:animate?900:0});
  }
  function zoomRegion(id){
    const r=REGIONS.find(x=>x.id===id);if(!r)return;
    pickRegion=id;
    const inside=rows.filter(s=>regionOf(s)?.id===id);
    if(planet){
      /* Jury n° 2 : sur téléphone, la feuille se refermait après le calcul du cadrage ; la zone libre grandissait ensuite
         et l’Europe restait vue de trop loin (10 400 km, donc « vue du monde » : la région ne s’ouvrait pas). La feuille se
         ferme et la planète prend ses nouvelles marges AVANT le cadrage. */
      if(!wide()&&sheetOpen){setSheet(false);repad();}if(mode==='map')rise();
      if(!inside.length){planet.flyTo({lat:r.at[1],lon:r.at[0],widthKm:6000});return;}
      /* Jury n° 3 : en grand écran, la région se cadre dans la zone libre entière (à droite du panneau, sans le
         chevauchement permis pour la vue du monde, wideLeft) et n’est plus bridée à 6 300 km : l’Afrique débordait en
         haut, en bas et sous le panneau. La région choisie n’est jamais prise pour la vue du monde (isWorld). */
      if(wide())repad();
      planet.fit(inside.map(s=>COORDS[s.id]),{maxWidthKm:wide()?Infinity:WORLD_KM*.9});
      return;
    }
    if(!map)return;
    const b=M.bounds(inside.map(s=>COORDS[s.id]));
    if(!b){map.flyTo({center:r.at,zoom:3.2});return;}
    if(!wide())setSheet(false);
    const cam=map.cameraForBounds(b,{padding:pad(),maxZoom:9})||{center:r.at,zoom:3};
    map.flyTo({...cam,zoom:Math.max(cam.zoom,worldZoom()+.35),duration:1000});
  }
  /* Région choisie dans la liste (revue du 14 déc.) : le panneau dit « Europe · 238 spots » (le même nombre que la carte
     de la région, et non le nombre variable des spots à l’écran) et propose de revenir aux régions. Un geste qui déplace
     la planète (glisser, molette) ou le retour à la vue du monde l’oublie. */
  let pickRegion=null;
  function dropRegion(){if(!pickRegion)return;pickRegion=null;clearTimeout(listTimer);listTimer=setTimeout(updateList,60);}
  /* Vue du monde : le panneau propose les grandes régions. */
  function isWorld(){
    if(!regionsMode())return false;
    if(pickRegion&&wide())return false;
    if(planet)return mode==='globe'&&planet.view().widthKm>WORLD_KM;
    return !!map&&map.getZoom()<worldZoom();
  }
  function worldState(force){
    if(!wrap||(!map&&!planet))return;
    const world=isWorld();
    if(!force&&world===worldOn)return;
    const changed=world!==worldOn;worldOn=world;
    wrap.classList.toggle('is-world',world);
    /* Jury n° 5 : une liste de spots est ouverte (région, zone, recherche) ; en grand écran, les tuiles des sports se
       rangent sur une seule ligne qui défile (ui-listes.css, body.exl-spots) pour laisser la hauteur à la liste. */
    document.body.classList.toggle('exl-spots',!world);
    if(changed&&force!==true)updateList();
  }
  let planetData='';
  function setData(){
    const key=activeSport+'|'+rows.map(s=>s.id).join(',');
    /* Spots de la saison (data/seasons.json, mois en cours) : mis en avant sobrement sur le globe. */
    const seasons=window.OCEAN_SEASONS||null,month=new Date().getMonth(),pKey=key+'|'+(seasons?month:'');
    if(planet&&pKey!==planetData){
      planetData=pKey;
      planet.setSpots(rows.map(s=>{const c=COORDS[s.id];return {id:s.id,lat:c.lat,lon:c.lon,name:spotLabel(s),act:primary(s)||'surf',country:s.country,season:!!seasons?.[s.id]?.includes(month)};}));
      if(selected)planet.setSelected(selected);
    }
    if(styled()&&map.getSource('spots')&&key!==lastData){
      lastData=key;hovered=null;
      /* k : ordre d’affichage — le spot le plus au sud passe devant, comme une vue en perspective. */
      const feats=rows.map(s=>{const c=COORDS[s.id],a=primary(s)||'surf';return {type:'Feature',geometry:{type:'Point',coordinates:[c.lon,c.lat]},properties:{id:s.id,a,c:color(a),n:spotLabel(s),k:-c.lat}};});
      map.getSource('spots').setData({type:'FeatureCollection',features:feats});
    }
    worldState(true);
    empty.hidden=rows.length>0;
    if(!rows.length){empty.innerHTML='<b>Aucun spot avec ces filtres</b><p>Essaie une autre activité ou un autre niveau.</p><button type="button">Réinitialiser les filtres</button>';empty.querySelector('button').onclick=reset;}
  }

  /* ---------- Liste de la zone visible ---------- */
  /* Jury n° 3 : la pastille du panneau replié disait « 774 spots » avec l’Europe à l’écran ; elle reprend le titre du
     panneau (« Europe · 238 spots », « 12 spots dans cette zone »). */
  const zoneLabel=()=>wide()&&!isWorld()?(panel?.querySelector('.omap-title')?.textContent||'').trim():'';
  function syncPill(){const t=zoneLabel(),el=document.querySelector('.exl-pill .exl-pill-n,[data-exl=pill] .exl-pill-n');if(t&&el&&el.textContent!==t)el.textContent=t;}
  function updateList(){
    setTimeout(syncPill,0);
    const onGlobe=mode==='globe'&&!!planet;
    if(!panel)return;
    const title=panel.querySelector('.omap-title'),sub=panel.querySelector('.omap-sub');
    /* Planète encore en chargement : le compte du monde s’affiche déjà (la ligne du panneau n’est jamais vide). */
    if(!map&&!onGlobe){if(rows.length&&!title.textContent)title.textContent=rows.length>1?`${rows.length} spots dans le monde`:`${rows.length} spot dans le monde`;return;}
    if(isWorld()){
      pickRegion=null;
      title.textContent=rows.length>1?`${rows.length} spots dans le monde`:`${rows.length} spot dans le monde`;
      sub.textContent='Choisis une région pour commencer.';
      list.innerHTML=`<p class="omap-list-intro">Les régions</p><ul class="omap-regions">${REGIONS.map(r=>{const inside=rows.filter(s=>regionOf(s)?.id===r.id);if(!inside.length)return '';const names=M.top(inside.map(countryOf),3).map(trCountry).join(', ');return `<li><button type="button" data-region="${r.id}"><span><b>${esc(r.lab)}</b><small>${esc(names)}</small></span><em>${total(inside.length)}</em>${icon('arrow')}</button></li>`;}).join('')}</ul>`;
      return;
    }
    const reg=pickRegion&&REGIONS.find(r=>r.id===pickRegion);
    if(reg){
      /* Spots de mer d’abord, lacs et rivières ensuite (revue du 14 déc. : l’Europe s’ouvrait sur quatre lacs et rivières),
         puis du plus proche au plus loin du centre de la vue. */
      const inl=s=>typeof isInland==='function'&&isInland(s)?1:0;
      /* Jury n° 3 : l’ordre suivait le centre de la vue, donc la liste se retriait 1 à 4 s après un choix (le vol déplace
         la vue) et le second clic tombait sur un autre spot. L’ordre est maintenant fixe pour la région : mer d’abord,
         spots avec une vraie photo ensuite (Poulpy dessiné après), puis du plus proche au plus loin du centre de la région. */
      const noPhoto=s=>typeof spotPhotoUrl==='function'&&spotPhotoUrl(s.id,480)?0:1;
      /* Jury n° 5 : l’en-tête annonce « France, Espagne, Portugal » (les pays les plus fournis) ; la liste suit le même ordre
         (pays du plus fourni au moins fourni), puis mer d’abord, photo, et distance au centre de la région. */
      const mine=rows.filter(s=>regionOf(s)?.id===reg.id),rank=new Map(M.top(mine.map(countryOf),Infinity).map((c,i)=>[c,i]));
      const center={lon:reg.at[0],lat:reg.at[1]},inside=mine.map(s=>({s,c:rank.has(countryOf(s))?rank.get(countryOf(s)):1e4,d:M.distance(COORDS[s.id],center),w:inl(s),f:noPhoto(s)})).sort((a,b)=>a.c-b.c||a.w-b.w||a.f-b.f||a.d-b.d).map(x=>x.s),n=inside.length;
      title.innerHTML=`<span>${esc(reg.lab)}</span> · <span>${esc(total(n))}</span>`;
      sub.textContent=n?M.top(inside.map(countryOf),3).map(trCountry).join(', '):'';
      const shown=inside.slice(0,40);
      list.innerHTML=`<button type="button" class="omap-back-regions" data-omap-regions>${icon('arrow','omap-back-ic')}<span>Toutes les régions</span></button>`+(n?`<ul class="omap-items">${shown.map(item).join('')}</ul>${n>shown.length?`<p class="omap-more">${n-shown.length>1?`Et ${n-shown.length} autres spots : zoome pour les voir.`:'Et 1 autre spot : zoome pour le voir.'}</p>`:''}`:'');
      showOn();
      return;
    }
    let visible;
    if(onGlobe){const ids=new Set(planet.visibleIds());visible=rows.filter(s=>ids.has(s.id));}
    else{const b=map.getBounds(),view={west:b.getWest(),east:b.getEast(),south:b.getSouth(),north:b.getNorth()};visible=rows.filter(s=>M.inView(COORDS[s.id].lon,COORDS[s.id].lat,view));}
    const center=viewCenter();
    let inside=visible.map(s=>({s,d:M.distance(COORDS[s.id],center)})).sort((a,b)=>a.d-b.d).map(x=>x.s);
    /* Vol lancé par un choix dans la liste : l’ordre d’avant est gardé (le spot choisi reste sous le curseur). */
    if(keepOrder&&performance.now()<keepOrder.until){const at=new Map(keepOrder.ids.map((id,i)=>[id,i]));inside=inside.slice().sort((a,b)=>(at.has(a.id)?at.get(a.id):1e4)-(at.has(b.id)?at.get(b.id):1e4));}
    const n=inside.length;
    title.textContent=n>1?`${n} spots dans cette zone`:n===1?'1 spot dans cette zone':'Aucun spot dans cette zone';
    sub.textContent=n?M.top(inside.map(countryOf),3).map(trCountry).join(', '):'Dézoome ou reviens à la vue du monde.';
    const shown=inside.slice(0,40);
    list.innerHTML=n?`<ul class="omap-items">${shown.map(item).join('')}</ul>${n>shown.length?`<p class="omap-more">${n-shown.length>1?`Et ${n-shown.length} autres spots : zoome pour les voir.`:'Et 1 autre spot : zoome pour le voir.'}</p>`:''}`:`<div class="omap-none"><p>Aucun spot dans cette zone avec ces filtres.</p><button type="button" data-omap-all>Voir tous les spots</button></div>`;
    showOn();
  }
  let keepOrder=null;
  /* Le spot choisi reste en vue dans la liste (défilement de la liste seule, jamais de la page). */
  function showOn(){
    const b=list?.querySelector('.omap-item.is-on');if(!b)return;
    const lr=list.getBoundingClientRect(),br=b.getBoundingClientRect();
    if(br.top<lr.top)list.scrollTop-=lr.top-br.top+8;else if(br.bottom>lr.bottom)list.scrollTop+=br.bottom-lr.bottom+8;
  }
  /* Jury n° 5 : le niveau suit le pays et les sports sur la même ligne (elle passe à la ligne seulement s’il le faut) ; un
     niveau inconnu n’a plus de pastille grise « Niveau à évaluer » : chaque ligne perd 25 à 30 px. */
  function item(s){
    const acts=spotSports(s),lvl=levelOf(s);
    return `<li><button type="button" class="omap-item${s.id===selected?' is-on':''}" data-spot="${esc(s.id)}"><img src="${esc(photoOf(s))}" alt="" width="56" height="56" loading="lazy" decoding="async"><span class="omap-item-text"><b>${nameHtml(s)}</b><small>${esc(countryOf(s))}${sportsHtml(acts)}${lvl&&lvl!=='variable'&&lvlLabel[lvl]?`<span class="omap-lvl lvl-${lvl}">${esc(lvlLabel[lvl])}</span>`:''}</small></span><span class="omap-dot" style="--c:${color(primary(s))}" aria-hidden="true"></span></button></li>`;
  }
  function onPanelClick(e){
    const r=e.target.closest('[data-region]');if(r){zoomRegion(r.dataset.region);return;}
    const s=e.target.closest('[data-spot]');if(s){keepOrder={ids:[...list.querySelectorAll('.omap-item')].map(b=>b.dataset.spot),until:performance.now()+6000};if(!wide())setSheet(false);select(s.dataset.spot,{fly:true});return;}
    if(e.target.closest('[data-omap-all]')){reset();setTimeout(()=>overview(true),50);}
    if(e.target.closest('[data-omap-regions]')){pickRegion=null;wideRepad();overview(true);updateList();}
  }

  /* ---------- Aperçu du spot ---------- */
  function placeSelected(s){
    if(!map||!selectedMarker)return;const c=COORDS[s.id];
    const el=selectedMarker.getElement();el.style.setProperty('--c',color(primary(s)));el.innerHTML='<span></span>';
    selectedMarker.setLngLat([c.lon,c.lat]).addTo(map);
  }
  function select(id,{fly=false}={}){
    const s=SPOTS.find(x=>x.id===id),c=s&&COORDS[s.id];if(!s||!c||(!map&&!planet))return;
    /* Depuis le globe : plongée cinématique jusqu’au spot. */
    if(flight)endFlight(true);
    if(mode==='globe'&&plunge(id))return;
    if(mode==='map')diveOrigin=null;
    selected=id;tip?.remove();
    placeSelected(s);planet?.setSelected(id);
    renderCard(s);
    const p=pad();
    if(mode==='globe'&&planet){
      /* Depuis la liste, le globe vole vers le spot ; sur le globe, il ne bouge que si le spot sort du cadre. */
      if(fly)planet.flyTo({lat:c.lat,lon:c.lon,widthKm:Math.min(planet.view().widthKm,1400)});
      else{const pt=planet.project(c.lat,c.lon),w=stage.clientWidth,h=stage.clientHeight;if(!pt.front||pt.facing<.25||pt.x<p.left||pt.x>w-p.right||pt.y<p.top+30||pt.y>h-p.bottom)planet.flyTo({lat:c.lat,lon:c.lon});}
    }else if(map){
      if(fly)map.flyTo({center:[c.lon,c.lat],zoom:Math.max(map.getZoom(),10),padding:p,duration:900});
      else{const pt=map.project([c.lon,c.lat]),w=map.getContainer().clientWidth,h=map.getContainer().clientHeight;if(pt.x<p.left||pt.x>w-p.right||pt.y<p.top+30||pt.y>h-p.bottom)map.easeTo({center:[c.lon,c.lat],padding:p,duration:500});}
    }
    list?.querySelectorAll('.omap-item').forEach(b=>b.classList.toggle('is-on',b.dataset.spot===id));
    showOn();
  }
  function deselect(focusMap){
    if(flight&&flight.dir>0&&flight.spot)endFlight(true);
    if(!selected&&card?.hidden)return;
    selected=null;selectedMarker?.remove();planet?.setSelected(null);if(card){card.hidden=true;card.innerHTML='';}
    wrap?.classList.remove('has-card');wideRepad();
    list?.querySelectorAll('.omap-item.is-on').forEach(b=>b.classList.remove('is-on'));
    if(focusMap){if(mode==='globe'&&planet)planet.focus();else map?.getCanvas().focus({preventScroll:true});}
  }
  function liveLine(s){
    const live=typeof LIVE!=='undefined'&&LIVE[s.id];if(!live?.live)return '';
    const part=(fn,v)=>v&&v!=='—'?`<span>${typeof fn==='function'?fn():''}${esc(window.OceanUnits?OceanUnits.showText(String(v)):v)}</span>`:'';
    const html=part(window.icoWind,live.wind)+part(window.icoSwell,live.swell)+part(window.icoTemp,live.temp);
    return html?`<p class="omap-live" title="Modèle Open-Meteo">${html}</p>`:'';
  }
  function renderCard(s,waiting=false){
    const acts=spotSports(s),lvl=levelOf(s),reg=regionOf(s);
    card.innerHTML=`<button type="button" class="omap-card-close" data-card="close" aria-label="Fermer l’aperçu">${icon('close')}</button><div class="omap-card-top"><img class="omap-card-photo" src="${esc(photoOf(s))}" alt="" width="96" height="96" decoding="async">${cardCredit(s)}<div class="omap-card-text"><small>${esc(countryOf(s))}${reg?`, ${esc(reg.lab)}`:''}</small><h3>${window.SpotName?SpotName.html(s.name):esc(s.name)}</h3><p class="omap-card-acts">${acts.slice(0,4).map(id=>`<span style="--c:${color(id)}"${id===activeSport?' class="is-on"':''}><i aria-hidden="true"></i>${esc(SPORTMAP[id].label)}</span>`).join('')}${acts.length>4?`<span class="omap-more-acts">+${acts.length-4}</span>`:''}</p><p class="omap-card-meta"><span class="omap-lvl lvl-${lvl}">${esc(lvlLabel[lvl]||'Niveau à évaluer')}</span></p>${liveLine(s)}</div></div><div class="omap-card-actions"><button type="button" class="omap-go" data-card="open">Voir le spot ${icon('arrow')}</button><button type="button" class="omap-trip" data-card="trip">${icon('trip')}Ajouter à un voyage</button><button type="button" class="omap-relief" data-card="relief" aria-label="Relief 3D" title="Relief 3D">${icon('relief')}</button></div>`;
    card.dataset.spot=s.id;card.classList.remove('is-landing');card.classList.toggle('is-waiting',!!waiting);card.hidden=false;wrap.classList.add('has-card');
    if(!waiting)wideRepad();
    card.querySelector('img').addEventListener('error',e=>{e.target.src=typeof spotIllustration==='function'?spotIllustration(s.id):'assets/poulpy/adulte/voyageur.webp';},{once:true});
  }
  function showStack(ids){
    const spots=ids.slice(0,30).map(id=>SPOTS.find(s=>s.id===id)).filter(Boolean);if(!spots.length)return;
    if(spots.length===1){select(spots[0].id);return;}
    deselect();
    card.innerHTML=`<button type="button" class="omap-card-close" data-card="close" aria-label="Fermer l’aperçu">${icon('close')}</button><h3 class="omap-stack-title">${spots.length>1?`${spots.length} spots ici`:'1 spot ici'}</h3><p class="omap-stack-sub">Choisis celui que tu veux voir.</p><ul class="omap-items">${spots.map(item).join('')}</ul>`;
    card.classList.remove('is-waiting','is-landing');card.hidden=false;wrap.classList.add('has-card');
    wideRepad();
  }
  function onCardClick(e){
    const b=e.target.closest('[data-card],[data-spot]');if(!b)return;
    if(b.dataset.spot){select(b.dataset.spot,{fly:mode==='map'&&!!map&&map.getZoom()<9});return;}
    const id=card.dataset.spot,k=b.dataset.card;
    if(k==='close'){closeCard();return;}
    if(k==='open'){window.OceanNavigation?.begin();if(mapFull)setMapFull(false,true);openSpot(id);return;}
    if(k==='trip'){window.OceanTrips?.fromSpot(id);return;}
    if(k==='relief'){const s=SPOTS.find(x=>x.id===id);if(s)startTerrain(s);}
  }

  /* ---------- Position de l’utilisateur ---------- */
  function locate(){
    const done=()=>showUser(userPos,true);
    if(typeof userPos!=='undefined'&&userPos){done();return;}
    if(typeof requestGeo!=='function')return;
    requestGeo(done,()=>toast('📍 Localisation refusée ou indisponible'));
  }
  function showUser(pos,fly){
    if(!pos)return;
    if(useGlobe()){
      ensurePlanet().then(p=>{
        p.setUser(pos);if(map&&userDot)userDot.setLngLat([pos.lon,pos.lat]).addTo(map);
        if(fly===false)return;
        if(mode==='map')map.flyTo({center:[pos.lon,pos.lat],zoom:Math.max(map.getZoom(),7.5),padding:pad(),duration:1000});
        else p.flyTo({lat:pos.lat,lon:pos.lon,widthKm:Math.min(p.view().widthKm,1200)});
      }).catch(()=>{});
      return;
    }
    ensureMap().then(m=>{userDot.setLngLat([pos.lon,pos.lat]).addTo(m);if(fly!==false)m.flyTo({center:[pos.lon,pos.lat],zoom:Math.max(m.getZoom(),7.5),padding:pad(),duration:1000});}).catch(()=>{});
  }

  /* ---------- Rendu principal, appelé par l’application ---------- */
  function render(refresh){
    if(!build())return;
    if(terrainOverlay)closeTerrain('',false);
    rows=candidates().filter(s=>!activeSport||spotSports(s).includes(activeSport));
    const key=JSON.stringify([spotWorld,spotCountry,currentSearch,favOnly]);
    if(key!==fitKey){fitKey=key;needFit=true;}
    if(refresh===true&&!map)needFit=true;
    renderFilters();syncMode();revealActivity();
    if(selected&&!rows.some(s=>s.id===selected))deselect();
    if(!mapVisible())return;
    size();if(!planet&&!map)updateList();
    if(useGlobe()){
      const first=!planet;
      ensurePlanet().then(p=>{
        if(mode==='globe')p.setActive(true);
        p.setPadding(planetPad());map?.resize();setData();
        if(needFit){needFit=false;overview(false);}
        if(first&&typeof userPos!=='undefined'&&userPos&&nearMode)showUser(userPos,false);
        status.hidden=true;worldState(true);updateList();
      }).catch(()=>{
        /* Pas de WebGL 2 ou chargement impossible : la carte MapLibre prend tout le rôle. */
        if(!planetFailed){status.hidden=false;status.textContent='Chargement du globe…';setTimeout(()=>render(true),600);return;}
        mode='map';wrap.classList.remove('is-globe','is-planet','is-map');render(true);
      });
      return;
    }
    const first=!map;
    ensureMap().then(()=>{
      map.resize();updateMinZoom();setData();
      if(needFit){needFit=false;overview(false);}
      if(first&&typeof userPos!=='undefined'&&userPos&&nearMode)showUser(userPos,false);
      updateList();
    }).catch(()=>{
      status.hidden=false;status.classList.add('is-error');
      status.innerHTML='<b>La carte interactive n’a pas pu se charger.</b><span>Tu peux parcourir les spots dans la liste.</span><button type="button">Afficher la liste</button>';
      status.querySelector('button').onclick=()=>setView('list');
    });
  }
  /* Redimensionne ; ne recadre que si la sélection de spots a changé. */
  function fit(){
    if((!map&&!planet)||!mapVisible())return;size();
    if(planet){planet.setPadding(planetPad());planet.resize();}
    if(map){map.resize();updateMinZoom();}
    if(needFit){needFit=false;overview(false);}
    revealActivity();
  }

  /* ---------- Relief 3D (vue optionnelle, même moteur) ---------- */
  function closeTerrain(message,restoreFocus=true){
    terrainGeneration++;
    const opener=terrainOpener,hadOverlay=!!terrainOverlay;
    if(terrainMap){terrainMap.remove();terrainMap=null;}
    terrainOverlay?.remove();terrainOverlay=null;terrainTarget=null;
    for(const {element,inert,ariaHidden} of terrainUnderlying){element.inert=inert;if(ariaHidden===null)element.removeAttribute('aria-hidden');else element.setAttribute('aria-hidden',ariaHidden);}
    terrainUnderlying=[];terrainOpener=null;
    if(message&&typeof toast==='function')toast(message);
    if(map)requestAnimationFrame(()=>map?.resize());
    /* Le globe, mis en pause sous le relief (un seul contexte animé), reprend. */
    if(hadOverlay&&planet&&mode==='globe'&&!globeFrozen&&!planet.lost)planet.setActive(true);
    if(restoreFocus&&hadOverlay&&opener?.isConnected)opener.focus({preventScroll:true});
  }
  function distance(a,b){
    const dLat=(a.lat-b.lat)*Math.PI/180,dLon=(a.lon-b.lon)*Math.PI/180;
    return 12742*Math.asin(Math.min(1,Math.sqrt(Math.sin(dLat/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLon/2)**2)));
  }
  function nearestSpot(){
    const center=(map||planet)&&viewCenter();
    return center?rows.slice().sort((a,b)=>distance(COORDS[a.id],center)-distance(COORDS[b.id],center))[0]:rows[0];
  }
  async function startTerrain(spot){
    const chosen=spot||nearestSpot(),point=chosen&&COORDS[chosen.id];
    if(!point||!stage)return;
    const opener=document.activeElement;
    closeTerrain('',false);
    const generation=terrainGeneration;
    terrainOpener=opener;terrainTarget=chosen;
    terrainOverlay=document.createElement('section');terrainOverlay.className='terrain-overlay';terrainOverlay.setAttribute('role','region');terrainOverlay.setAttribute('aria-label',`Relief terrestre autour de ${chosen.name}`);terrainOverlay.setAttribute('aria-describedby','terrainExplanation');
    terrainOverlay.innerHTML=`<div class="terrain-canvas"></div><div class="terrain-guide"><span>Relief terrestre : ${esc(terrainName(chosen.name))}</span><p id="terrainExplanation">Vue indicative du terrain côtier. Aucune profondeur marine ni condition de sécurité n’est représentée.</p><button type="button" data-terrain-close aria-describedby="terrainExplanation">Retour à la carte 2D</button></div><p class="terrain-loading" role="status">Préparation du relief 3D…</p>`;
    terrainOverlay.querySelector('[data-terrain-close]').onclick=()=>closeTerrain();
    terrainOverlay.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeTerrain();}});
    terrainUnderlying=[...wrap.querySelectorAll(':scope>.omap-panel,:scope>.omap-stage>*')].map(element=>({element,inert:element.inert,ariaHidden:element.getAttribute('aria-hidden')}));
    for(const {element} of terrainUnderlying){element.inert=true;element.setAttribute('aria-hidden','true');}
    stage.append(terrainOverlay);
    if(planet&&mode==='globe')planet.setActive(false);
    terrainOverlay.querySelector('[data-terrain-close]').focus({preventScroll:true});
    try{
      if(!webgl())throw Error('WebGL 2 indisponible');
      const maplibre=await loadEngine();
      if(generation!==terrainGeneration)return;
      const tmap=new maplibre.Map({
        container:terrainOverlay.querySelector('.terrain-canvas'),
        style:{version:8,sources:{
          osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,maxzoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'},
          terrain:{type:'raster-dem',url:'https://tiles.mapterhorn.com/tilejson.json',attribution:'Relief : <a href="https://mapterhorn.com/attribution/">Mapterhorn</a>'}
        },layers:[{id:'ocean-base',type:'raster',source:'osm'}],terrain:{source:'terrain',exaggeration:1}},
        center:[point.lon,point.lat],zoom:10.2,pitch:62,bearing:-20,maxPitch:78,maxZoom:17,pixelRatio:DPR(),maxTileCacheSize:M.tileCache(coarse,true),canvasContextAttributes:{antialias:!coarse}
      });
      terrainMap=tmap;
      /* Relief privé de contexte (mémoire GPU) : retour propre à la carte 2D plutôt qu’un cadre vide. */
      tmap.on('webglcontextlost',()=>{if(generation===terrainGeneration)closeTerrain('Relief interrompu (mémoire du téléphone). Carte 2D rétablie.');});
      tmap.addControl(new maplibre.NavigationControl({visualizePitch:true}),'top-right');
      terrainOverlay.querySelector('.maplibregl-canvas')?.setAttribute('aria-label',`Carte en relief terrestre autour de ${chosen.name}`);
      for(const [selector,label] of [['.maplibregl-ctrl-zoom-in','Zoom avant'],['.maplibregl-ctrl-zoom-out','Zoom arrière'],['.maplibregl-ctrl-compass','Orienter la carte vers le nord']])terrainOverlay.querySelector(selector)?.setAttribute('aria-label',label);
      const timer=setTimeout(()=>{if(generation===terrainGeneration&&terrainOverlay?.querySelector('.terrain-loading'))closeTerrain('Relief indisponible. Carte 2D rétablie.');},18000);
      tmap.once('load',()=>{
        clearTimeout(timer);
        if(generation!==terrainGeneration)return;
        terrainOverlay?.querySelector('.terrain-loading')?.remove();
        const nearby=rows.filter(s=>distance(COORDS[s.id],point)<55).sort((a,b)=>distance(COORDS[a.id],point)-distance(COORDS[b.id],point)).slice(0,20);
        if(!nearby.some(s=>s.id===chosen.id))nearby.unshift(chosen);
        nearby.forEach(s=>{
          const marker=document.createElement('button');marker.type='button';marker.className='terrain-spot-pin';marker.textContent=spotLabel(s);marker.setAttribute('aria-label',`Ouvrir la fiche de ${s.name}`);
          marker.onclick=()=>{closeTerrain('',false);if(mapFull)setMapFull(false,true);openSpot(s.id);};
          new maplibre.Marker({element:marker,anchor:'bottom'}).setLngLat([COORDS[s.id].lon,COORDS[s.id].lat]).addTo(tmap);
        });
        tmap.resize();
      });
      tmap.on('error',event=>{
        const detail=String(event.error?.message||'');
        if(generation===terrainGeneration&&/mapterhorn|terrain|raster.?dem|tilejson/i.test(detail))closeTerrain('Relief indisponible. Carte 2D rétablie.');
      });
    }catch(_){if(generation===terrainGeneration)closeTerrain('Relief non pris en charge ici. Carte 2D rétablie.');}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&terrainOverlay)closeTerrain('',false);});
  window.addEventListener('pagehide',()=>{if(terrainOverlay)closeTerrain('',false);});

  /* ---------- Petites cartes : fiche du spot et voyage ----------
     Même moteur, même style. La carte ne se crée qu’une fois visible, se redimensionne
     avec son cadre (onglet affiché, plein écran, rotation) et ne reste jamais blanche. */
  const GESTURES={'CooperativeGesturesHandler.WindowsHelpText':'Utilise Ctrl + molette pour zoomer la carte','CooperativeGesturesHandler.MacHelpText':'Utilise ⌘ + molette pour zoomer la carte','CooperativeGesturesHandler.MobileHelpText':'Utilise deux doigts pour déplacer la carte'};
  function mini(host,initial){
    let cfg=initial||{},m=null,ml=null,creating=null,markers=[],pop=null,io=null,ro=null,dead=false,full=false,ready=false,lostTimer=0;
    host.classList.add('omini');host.innerHTML=`<div class="omini-canvas"></div><div class="omini-ctrls"><div class="omap-zoom"><button type="button" data-mini="in" aria-label="Zoom avant" title="Zoom avant">${icon('plus')}</button><button type="button" data-mini="out" aria-label="Zoom arrière" title="Zoom arrière">${icon('minus')}</button></div><button type="button" data-mini="fit" aria-label="Recentrer la carte" title="Recentrer">${icon('locate')}</button><button type="button" data-mini="full" aria-label="Carte en plein écran" title="Plein écran">${icon('expand')}</button></div><p class="omap-status omini-status" role="status">Chargement de la carte…</p>`;
    const canvas=host.querySelector('.omini-canvas'),status=host.querySelector('.omini-status');
    host.addEventListener('click',e=>{const b=e.target.closest('[data-mini]');if(!b||!m)return;const k=b.dataset.mini;if(k==='in')m.zoomIn();if(k==='out')m.zoomOut();if(k==='fit')frame(true);if(k==='full')setFull(!full);});
    const onKey=e=>{if(e.key==='Escape'&&full){e.stopPropagation();setFull(false);}};
    function setFull(on){
      full=on;host.classList.toggle('is-full',on);document.body.classList.toggle('omini-full',on);
      const b=host.querySelector('[data-mini=full]');b.innerHTML=icon(on?'shrink':'expand');b.setAttribute('aria-label',on?'Quitter le plein écran':'Carte en plein écran');b.title=on?'Quitter le plein écran':'Plein écran';
      if(on){addEventListener('keydown',onKey,true);m?.cooperativeGestures.disable();}else{removeEventListener('keydown',onKey,true);if(cfg.cooperative!==false)m?.cooperativeGestures.enable();}
      requestAnimationFrame(()=>{m?.resize();frame(false);});
    }
    function visible(){return host.isConnected&&host.clientWidth>0&&host.clientHeight>0;}
    function start(){
      if(m||creating||dead||!visible())return;
      creating=(async()=>{
        if(!webgl())throw Error('webgl');
        ml=await loadEngine();if(dead)return;
        m=new ml.Map({container:canvas,style:style('mercator'),center:[0,20],zoom:2,maxZoom:17,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,cooperativeGestures:cfg.cooperative!==false,fadeDuration:150,maxTileCacheSize:M.tileCache(coarse,true),pixelRatio:DPR(),locale:{...GESTURES,'AttributionControl.ToggleAttribution':'Afficher les sources de la carte'}});
        m.touchZoomRotate.disableRotation();m.keyboard.disableRotation?.();
        m.addControl(new ml.AttributionControl({compact:true}),'bottom-right');foldAttribution(m);
        m.getCanvas().setAttribute('aria-label',cfg.label||'Carte du secteur');
        /* Contexte perdu : la petite carte est reconstruite (même config) au lieu de rester vide. */
        const made=m;made.on('webglcontextlost',()=>{if(made!==m||dead)return;clearTimeout(lostTimer);ready=false;status.hidden=false;status.classList.remove('is-error');status.textContent='Reprise de la carte…';lostTimer=setTimeout(()=>{if(made!==m||dead)return;markers=[];pop=null;try{made.remove();}catch(_){}m=null;creating=null;start();},LOSS_GRACE);});
        await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('timeout')),20000);m.once('load',()=>{clearTimeout(t);resolve();});});
        if(dead){m.remove();return;}
        m.addSource('others',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
        m.addSource('route',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
        m.addLayer({id:'route',type:'line',source:'route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':themeColor('--t-main2','#0b5a72'),'line-width':3.5,'line-opacity':.85,'line-dasharray':[1.2,1.6]}});
        m.addLayer({id:'others',type:'circle',source:'others',paint:{'circle-radius':['interpolate',['linear'],['zoom'],4,3.4,9,5.5,13,7],'circle-color':['get','c'],'circle-stroke-color':P.card,'circle-stroke-width':1.6,'circle-opacity':.95}});
        m.addLayer({id:'others-label',type:'symbol',source:'others',minzoom:9.5,layout:{'text-field':['get','n'],'text-font':['Noto Sans Bold'],'text-size':11,'text-variable-anchor':['left','right','top'],'text-radial-offset':.8,'text-max-width':9,'text-padding':3},paint:{'text-color':P.country,'text-halo-color':P.halo,'text-halo-width':1.5}});
        pop=new ml.Popup({closeButton:true,className:'omini-pop',maxWidth:'260px',offset:14});
        m.on('click','others',e=>{const f=e.features[0];if(f)spotPopup(f.properties.id,f.geometry.coordinates);});
        m.on('mouseenter','others',()=>{m.getCanvas().style.cursor='pointer';});m.on('mouseleave','others',()=>{m.getCanvas().style.cursor='';});
        ready=true;status.hidden=true;apply();
      })().catch(()=>{ready=false;try{m?.remove();}catch(_){}m=null;if(dead)return;status.hidden=false;status.classList.add('is-error');status.innerHTML='<b>La carte n’a pas pu se charger.</b><span>Vérifie ta connexion, puis réessaie.</span><button type="button">Réessayer</button>';status.querySelector('button').onclick=()=>{status.classList.remove('is-error');status.textContent='Chargement de la carte…';creating=null;try{m?.remove();}catch(_){}m=null;start();};}).finally(()=>{creating=null;});
    }
    function spotPopup(id,at){
      const s=SPOTS.find(x=>x.id===id);if(!s||!pop)return;
      const el=document.createElement('div');el.className='omini-pop-body';
      el.innerHTML=`<small>${esc(countryOf(s))}</small><b>${nameHtml(s)}</b><span>${esc(spotSports(s).slice(0,3).map(a=>SPORTMAP[a].label).join(', '))}</span>${id===cfg.focus?'':'<button type="button">Voir la fiche</button>'}`;
      el.querySelector('button')?.addEventListener('click',()=>{pop.remove();if(full)setFull(false);window.OceanNavigation?.begin();openSpot(id);});
      pop.setLngLat(at).setDOMContent(el).addTo(m);
    }
    function marker(el,at,anchor='center'){const k=new ml.Marker({element:el,anchor}).setLngLat(at).addTo(m);markers.push(k);return k;}
    function apply(){
      /* Tant que la carte charge, la config est gardée : start() l’applique une fois prête. */
      if(!m||!ready)return;
      markers.forEach(k=>k.remove());markers=[];pop?.remove();
      const focus=cfg.focus&&SPOTS.find(s=>s.id===cfg.focus),steps=(cfg.steps||[]).filter(x=>COORDS[x.id]);
      const hide=new Set([cfg.focus,...steps.map(x=>x.id)]);
      const others=cfg.others===false?[]:SPOTS.filter(s=>!hide.has(s.id)&&COORDS[s.id]);
      m.getSource('others').setData({type:'FeatureCollection',features:others.map(s=>{const c=COORDS[s.id],a=spotSports(s)[0];return {type:'Feature',geometry:{type:'Point',coordinates:[c.lon,c.lat]},properties:{id:s.id,c:color(a),n:spotLabel(s)}};})});
      const legs=[];for(let i=1;i<steps.length;i++)if(steps[i].i===steps[i-1].i+1)legs.push([steps[i-1],steps[i]]);
      m.getSource('route').setData({type:'FeatureCollection',features:legs.map(([a,b])=>({type:'Feature',geometry:{type:'LineString',coordinates:[[COORDS[a.id].lon,COORDS[a.id].lat],[COORDS[b.id].lon,COORDS[b.id].lat]]},properties:{}}))});
      for(const p of cfg.places||[]){
        const el=document.createElement('button');el.type='button';el.className='omini-place';el.textContent=p.i;el.setAttribute('aria-label',`${p.i}. ${p.n}`);
        el.addEventListener('click',e=>{e.stopPropagation();const body=document.createElement('div');body.className='omini-pop-body';body.innerHTML=`<small>À découvrir autour</small><b>${esc(p.n)}</b>${p.d?`<span>${esc(p.d)}</span>`:''}`;pop.setLngLat([p.lon,p.lat]).setDOMContent(body).addTo(m);});
        marker(el,[p.lon,p.lat]);
      }
      for(const [a,b] of legs){if(!a.leg&&!b.leg)continue;const el=document.createElement('span');el.className='omini-leg';el.textContent=b.leg||'';const A=COORDS[a.id],B=COORDS[b.id];marker(el,[(A.lon+B.lon)/2,(A.lat+B.lat)/2]);}
      steps.forEach(x=>{
        const el=document.createElement('button');el.type='button';el.className='omini-step';el.textContent=x.i+1;el.setAttribute('aria-label',x.title||SPOTS.find(s=>s.id===x.id)?.name||'');
        el.addEventListener('click',e=>{e.stopPropagation();const s=SPOTS.find(y=>y.id===x.id);const body=document.createElement('div');body.className='omini-pop-body';body.innerHTML=`<small>${esc(x.kicker||'')}</small><b>${esc(s?.name||'')}</b>${x.lines?x.lines.map(l=>`<span>${esc(l)}</span>`).join(''):''}<button type="button">Voir la fiche</button>`;body.querySelector('button').onclick=()=>{pop.remove();if(full)setFull(false);window.OceanNavigation?.begin();openSpot(x.id);};pop.setLngLat([COORDS[x.id].lon,COORDS[x.id].lat]).setDOMContent(body).addTo(m);});
        marker(el,[COORDS[x.id].lon,COORDS[x.id].lat]);
      });
      if(focus){
        const c=COORDS[focus.id],el=document.createElement('div');el.className='omap-selected omini-focus';el.style.setProperty('--c',color(spotSports(focus)[0]));el.innerHTML=`<span></span><b>${esc(spotLabel(focus))}</b>`;
        marker(el,[c.lon,c.lat],'bottom');
      }
      frame(false);
    }
    function frame(animate){
      if(!m||!visible())return;
      const pts=[];const f=cfg.focus&&COORDS[cfg.focus];if(f)pts.push(f);
      (cfg.places||[]).forEach(p=>pts.push({lat:p.lat,lon:p.lon}));(cfg.steps||[]).forEach(x=>COORDS[x.id]&&pts.push(COORDS[x.id]));
      /* Sans incontournables, on cadre aussi les spots voisins (moins de 120 km) pour donner des repères. */
      if(f&&!(cfg.places||[]).length&&cfg.others!==false){
        const km=(a,b)=>M.distance(a,b)*111;
        SPOTS.filter(s=>s.id!==cfg.focus&&COORDS[s.id]).map(s=>({c:COORDS[s.id],d:km(COORDS[s.id],f)})).filter(x=>x.d<120).sort((a,b)=>a.d-b.d).slice(0,4).forEach(x=>pts.push(x.c));
      }
      if(!pts.length)return;
      const w=canvas.clientWidth,padX=Math.min(70,w*.12),padding={top:60,bottom:50,left:padX,right:padX+44};
      const b=M.bounds(pts);
      if(pts.length===1||!b||(Math.abs(b[1][0]-b[0][0])<.01&&Math.abs(b[1][1]-b[0][1])<.01)){m[animate?'easeTo':'jumpTo']({center:[pts[0].lon,pts[0].lat],zoom:cfg.zoom||11.5,padding:{top:40,bottom:0,left:0,right:0}});return;}
      const cam=m.cameraForBounds(b,{padding,maxZoom:cfg.maxZoom||12.5});
      if(cam)m[animate?'easeTo':'jumpTo']({...cam,zoom:Math.max(cam.zoom,cfg.minZoom||1)});
    }
    if('IntersectionObserver' in window){io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))start();},{rootMargin:'250px'});io.observe(host);}
    if('ResizeObserver' in window){let last='';ro=new ResizeObserver(()=>{const k=host.clientWidth+'x'+host.clientHeight;if(k===last)return;const first=!last||last.startsWith('0x')||last.endsWith('x0');last=k;if(!m){start();return;}m.resize();if(first)frame(false);});ro.observe(host);}
    requestAnimationFrame(start);
    return {
      update(next){cfg={...cfg,...next};if(m)apply();else start();},
      resize(){if(m){m.resize();frame(false);}else start();},
      destroy(){dead=true;ready=false;clearTimeout(lostTimer);io?.disconnect();ro?.disconnect();if(full)setFull(false);try{m?.remove();}catch(_){}m=null;},
      get map(){return m;}
    };
  }
  /* Planète sur le fond crème de l’app (plein écran, téléphone) : sans ciel étoilé ; ailleurs, le ciel d’origine. */
  function cream(){try{planet?.setSpace?.(!immersive());}catch(_){}}
  /* En-tête d’Explorer redimensionné (polices, rotation, filtre ajouté) : la planète recalcule ses marges. */
  function repad(o){if(!planet||!mapVisible())return;cream();planet.setPadding(planetPad(),o);}
  /* Grand écran : l’aperçu du spot apparaît ou part, le panneau se replie ou se rouvre : la planète glisse vers le centre de
     la nouvelle zone libre (300 ms), sauf pendant une plongée (le vol tient ses propres marges). */
  function wideRepad(){if(wide()&&!flight&&mode==='globe')repad({ms:300});}
  /* Entrée dans Explorer en grand écran : la liste du panneau est fermée (retour d’une fiche : elle reste comme on l’a laissée). */
  let navFrom=document.body.dataset.screen||'home';
  window.addEventListener('ocean:navigate',e=>{const from=navFrom;navFrom=e.detail;if(e.detail==='spots'&&from!=='spots'&&from!=='detail'&&sheetOpen&&!mobile())setSheet(false);});
  /* Recherche au bureau (revue du 14 déc.) : taper ouvre la liste du panneau ; Entrée ouvre l’aperçu du premier résultat. */
  const openList=()=>{if(wide()&&!sheetOpen)setSheet(true);};
  const pickFirst=()=>{const s=rows[0];if(s&&wide())select(s.id,{fly:true});};
  const closeList=()=>{if(sheetOpen)setSheet(false);};
  window.OceanMap={zoneLabel,repad,wideRepad,openList,closeList,pickFirst,dropRegion,dive:id=>select(id),rise:()=>ascend(),get flying(){return !!flight;},get lastFlight(){return lastFlight;},render,fit,mini,color,revealActivity,startTerrain,closeTerrain,showUser,select,overview:()=>overview(true),region:zoomRegion,count:()=>rows.length,get map(){return map;},get globe(){return planet;}};
})();
