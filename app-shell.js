/* Ocean Buddy 1.3 — coque d’application.
   Barre d’onglets flottante (interface v2 : Accueil, Explorer, Pays, Découverte, Voyages ; le Profil est l’avatar) et bouton Poulpy,
   grands titres, barre qui se fait discrète au défilement, mode Carte d’Explorer en plein écran sur la vraie
   Terre (recherche flottante, continents en photos, soleil réel, nuages) et fenêtre « Nouveautés ».
   Interface v2 : Explorer s’ouvre sur la liste (explore-list.js) ; la planète est son mode Carte, inchangée.
   Chargé en dernier : il s’appuie sur les fonctions globales de app.js sans les réécrire. */
(() => {
  'use strict';
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const body=document.body,wrap=$('#screenWrap'),nav=$('.nav');
  if(!wrap||!nav)return;
  const phone=()=>matchMedia('(max-width:959px)').matches;
  const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(_){return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  /* ---------- Onglets : pictogrammes au trait, pleins quand l’onglet est actif ---------- */
  /* Interface v2 (maquette du 19 nov.) : maison, loupe, valise, silhouette ; le 3 déc. 2026, un cinquième onglet, Pays
     (un globe), entre Explorer et Voyages. Jeu et Défis n’ont plus d’onglet : ils s’ouvrent depuis Profil > Jouer, et le
     Profil reste l’onglet actif (tabOf dans app.js). */
  const svg=(d,fill)=>`<svg class="${fill?'on':'off'}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="${fill?0:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const TABS={
    home:{label:'Accueil',off:'<path d="M3.5 10.6 12 3.6l8.5 7v9.1a1.3 1.3 0 0 1-1.3 1.3h-4.4v-6.2H9.2V21H4.8a1.3 1.3 0 0 1-1.3-1.3z"/>',on:'<path d="M11.2 2.9a1.3 1.3 0 0 1 1.6 0l8.3 6.8c.3.3.5.7.5 1.1v8.9a2.3 2.3 0 0 1-2.3 2.3h-4.1v-6.6a.8.8 0 0 0-.8-.8H9.6a.8.8 0 0 0-.8.8V22H4.7a2.3 2.3 0 0 1-2.3-2.3v-8.9c0-.4.2-.8.5-1.1z"/>'},
    spots:{label:'Explorer',off:'<circle cx="11" cy="11" r="6.6"/><path d="m20.2 20.2-4.5-4.5"/>',on:'<path fill-rule="evenodd" d="M11 3.1a7.9 7.9 0 1 0 4.7 14.25l3.8 3.8a1.25 1.25 0 0 0 1.75-1.75l-3.8-3.8A7.9 7.9 0 0 0 11 3.1zm0 2.6a5.3 5.3 0 1 1 0 10.6 5.3 5.3 0 0 1 0-10.6z"/>'},
    /* Pays : un globe (barre native : globe.europe.africa, native-glass-model.js). Nom écrit dans chaque langue (paysLabel). */
    pays:{label:typeof paysLabel==='function'?paysLabel():'Pays',own:true,off:'<circle cx="12" cy="12" r="8.6"/><path d="M3.6 12h16.8M12 3.4c2.5 2.4 3.8 5.3 3.8 8.6s-1.3 6.2-3.8 8.6c-2.5-2.4-3.8-5.3-3.8-8.6S9.5 5.8 12 3.4z"/>',on:'<path fill-rule="evenodd" d="M12 2.4a9.6 9.6 0 1 1 0 19.2 9.6 9.6 0 0 1 0-19.2zM4.5 13a7.6 7.6 0 0 0 5.2 6.3A13.6 13.6 0 0 1 7.3 13zm15 0h-2.8a13.6 13.6 0 0 1-2.4 6.3 7.6 7.6 0 0 0 5.2-6.3zM12 4.9A11.4 11.4 0 0 0 9.3 11h5.4A11.4 11.4 0 0 0 12 4.9zm2.7 8.1H9.3a11.4 11.4 0 0 0 2.7 6.1 11.4 11.4 0 0 0 2.7-6.1zM9.7 4.7A7.6 7.6 0 0 0 4.5 11h2.8a13.6 13.6 0 0 1 2.4-6.3zm4.6 0a13.6 13.6 0 0 1 2.4 6.3h2.8a7.6 7.6 0 0 0-5.2-6.3z"/>'},
    /* Découverte (lot A2, 14 déc. 2026) : une boussole (barre native : safari / safari.fill, native-glass-model.js). Nom écrit
       dans chaque langue (decouverteLabel, app.js), comme Pays. */
    decouverte:{label:typeof decouverteLabel==='function'?decouverteLabel():'Découverte',own:true,off:'<circle cx="12" cy="12" r="8.6"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z"/>',on:'<path fill-rule="evenodd" d="M12 2.4a9.6 9.6 0 1 1 0 19.2 9.6 9.6 0 0 1 0-19.2zm4.3 5.3-6.2 2.4-2.4 6.2 6.2-2.4zM12 10.7a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z"/>'},
    trips:{label:'Voyages',off:'<path d="M9 6V4.8A1.8 1.8 0 0 1 10.8 3h2.4A1.8 1.8 0 0 1 15 4.8V6"/><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M8 6v14M16 6v14"/>',on:'<path d="M10.8 2.2h2.4a2.6 2.6 0 0 1 2.6 2.6v.4H18a3.8 3.8 0 0 1 3.8 3.8v8.2A3.8 3.8 0 0 1 18 21h-.6V5.2H16v15.8H8V5.2H6.6V21H6a3.8 3.8 0 0 1-3.8-3.8V9A3.8 3.8 0 0 1 6 5.2h2.2v-.4a2.6 2.6 0 0 1 2.6-2.6zm0 1.6a1 1 0 0 0-1 1v.4h4.4v-.4a1 1 0 0 0-1-1z"/>'},
    profile:{label:'Profil',off:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>',on:'<circle cx="12" cy="7.8" r="4.6"/><path d="M12 13.6c4.3 0 7.6 2.6 8.4 6.6a1.3 1.3 0 0 1-1.3 1.6H4.9a1.3 1.3 0 0 1-1.3-1.6c.8-4 4.1-6.6 8.4-6.6z"/>'}
  };
  for(const b of $$('button[data-s]',nav)){
    const t=TABS[b.dataset.s];if(!t)continue;
    const desk=b.querySelector('.desktop-label')?.outerHTML||'';
    const deskIcon=b.querySelector(':scope>svg')?.outerHTML||'';
    b.innerHTML=`${deskIcon}<span class="tab-ic">${svg(t.off,false)}${svg(t.on,true)}</span>${desk}<span class="tab-label">${t.label}</span>`;
    b.setAttribute('aria-label',t.label);
    /* Libellé déjà dans la langue de l’app (Pays) : le traducteur de page n’y touche pas. */
    if(t.own){b.setAttribute('translate','no');b.setAttribute('data-no-i18n','');}
  }
  /* Ordre des onglets : Accueil, Explorer, Pays, Découverte, Voyages, puis le bouton Profil, qui reste dans la page mais
     n’est plus affiché (lot A2 : le Profil devient l’avatar, en haut à droite sur téléphone, ligne du bas du menu latéral ;
     ui-nav.css). Sur ordinateur, Parle-nous est rangée en bas du menu (design.js). */
  ['home','spots','pays','decouverte','trips','profile'].forEach(id=>{const b=$(`:scope>button[data-s="${id}"]`,nav);if(b)nav.append(b);});
  /* Titres des écrans Pays et Découverte (index.html, #paysTitle et #decouverteTitle, hors traduction) : dans la langue de
     l’app, posés sous le rideau. */
  {const h=$('#paysTitle');if(h&&TABS.pays)h.textContent=TABS.pays.label;}
  {const h=$('#decouverteTitle');if(h&&TABS.decouverte)h.textContent=TABS.decouverte.label;}
  nav.querySelector('.sidebar-bottom')&&nav.append(nav.querySelector('.sidebar-bottom'));
  const poulpy=document.createElement('button');
  poulpy.type='button';poulpy.className='tab-poulpy';poulpy.setAttribute('aria-label','Discuter avec Poulpy, ton guide océan');
  poulpy.innerHTML='<img src="assets/poulpy/adulte/voyageur-160.webp" alt="" width="50" height="50" decoding="async"><i aria-hidden="true"></i>';
  poulpy.onclick=()=>{if(typeof openChat==='function')openChat();};
  nav.after(poulpy);
  /* ---------- Grands titres ---------- */
  /* Mode Noël en essai (?saison=noel&jour=…) : même date que le compte à rebours (home-feed.js pose OB_NOEL_TODAY). */
  const today=()=>new Intl.DateTimeFormat(document.documentElement.lang||'fr',{weekday:'long',day:'numeric',month:'long'}).format(window.OB_NOEL_TODAY||new Date());
  function greet(){
    const h=new Date().getHours(),name=typeof userName==='string'&&userName&&userName!=='Explorateur'?userName:'';
    const hello=h<5?'Bonne nuit':h<12?'Bonjour':h<18?'Bon après-midi':'Bonsoir';
    return name?`${hello}, ${name}`:hello;
  }
  const LARGE={
    home:()=>({title:greet(),sub:today()}),
    trips:()=>({title:'Voyages',sub:'Tes envies, tes itinéraires'})
    /* Interface v2 : Profil, Jeu, Défis et Parle-nous ont leur propre en-tête, sans sur-titre (index.html, ui-nav.css,
       community.js). */
  };
  function largeTitles(){
    for(const [id,make] of Object.entries(LARGE)){
      const sec=document.getElementById(id);if(!sec)continue;
      let head=sec.querySelector(':scope>.as-large');
      if(!head){head=document.createElement('header');head.className='as-large';sec.prepend(head);}
      const {title,sub}=make(),html=`<div><p>${esc(sub)}</p><h1>${esc(title)}</h1></div>`;
      /* Réécrit seulement si le texte change : chaque navigation refaisait les six en-têtes (et leurs traductions). */
      if(head._obHtml!==html){head.innerHTML=html;head._obHtml=html;}
    }
  }
  largeTitles();

  /* ---------- Défilement : barre discrète en descendant, visible en remontant ---------- */
  /* Une lecture de scrollTop par image (rAF) et une écriture de classe seulement quand l’état change :
     le gestionnaire direct coûtait ~520 ms sur 10 s de défilement de l’Explorer (x4). */
  let lastY=0,acc=0,tuckFrame=0;
  function tuck(){
    tuckFrame=0;
    const y=wrap.scrollTop,d=y-lastY;lastY=y;
    acc=Math.sign(d)===Math.sign(acc)?acc+d:d;
    const was=body.classList.contains('tabs-tucked'),next=y<40||acc<-24?false:acc>36?true:was;
    if(next!==was)body.classList.toggle('tabs-tucked',next);
  }
  wrap.addEventListener('scroll',()=>{if(!tuckFrame)tuckFrame=requestAnimationFrame(tuck);},{passive:true});

  /* ---------- Explorer : la planète en plein écran ---------- */
  const mapShown=()=>$('#mapView')?.style.display!=='none';
  /* Grand écran (960 px et plus, lot C du 14 déc. 2026) : en vue Planète, la scène 3D couvre toute la zone de contenu, bord
     à bord, et l’en-tête d’Explorer devient un panneau flottant compact et repliable (body.explore-wide : app-shell.css,
     ui-listes.css, ocean-map.css). explore-immersive reste réservé au téléphone. Un seul globe dans les deux modes. */
  function immersive(){
    const shown=body.dataset.screen==='spots'&&typeof spotWorld!=='undefined'&&!!spotWorld&&mapShown();
    const on=phone()&&shown,wide=!phone()&&shown;
    const was=body.classList.contains('explore-immersive'),wasWide=body.classList.contains('explore-wide');
    if(on===was&&wide===wasWide){syncSearch();return;}
    /* En quittant la planète, l’écran Explorer s’efface sans repasser par sa mise en page classique. */
    if(((was&&!on)||(wasWide&&!wide))&&body.dataset.screen!=='spots'){const sp=$('#spots');if(sp){sp.style.visibility='hidden';setTimeout(()=>{sp.style.visibility='';},470);}}
    body.classList.toggle('explore-immersive',on);
    body.classList.toggle('explore-wide',wide);
    if(on){wrap.scrollTop=0;body.classList.remove('tabs-tucked','is-scrolled');}
    if(wide&&!wasWide){wrap.scrollTop=0;body.classList.remove('is-scrolled');window.OceanExploreList?.enterWide?.();}
    requestAnimationFrame(()=>{window.OceanMap?.globe?.resize?.();window.OceanMap?.map?.resize?.();dispatchEvent(new Event('resize'));});
    syncSearch();
  }
  /* Interface v2 : entrer dans Explorer ouvre la liste de tous les spots (avant : la Terre). La planète est le mode
     Carte, à un toucher (sélecteur Liste / Carte) ; la vue choisie reste tant qu’on ne change pas de région. */
  function toList(){
    if(typeof openWorld!=='function')return;
    if(spotWorld!=='all'||spotCountry)openWorld('all');
  }
  const wrapFn=(name,after,before)=>{const f=window[name];if(typeof f!=='function')return;window[name]=function(...a){if(before&&before(...a)===false)return;const r=f.apply(this,a);try{after?.(...a);}catch(e){console.warn(e);}return r;};};
  wrapFn('go',s=>{if(s==='spots'&&!spotWorld)toList();immersive();largeTitles();});
  wrapFn('setView',()=>immersive());
  wrapFn('syncWorldUI',()=>immersive());
  /* « Tous les continents » ramène à la liste de tous les spots. */
  wrapFn('backToWorlds',()=>{if(body.dataset.screen==='spots')toList();});
  window.addEventListener('ocean:navigate',()=>requestAnimationFrame(immersive));
  matchMedia('(max-width:959px)').addEventListener?.('change',immersive);

  /* Recherche flottante, reliée à la recherche des spots. */
  let exTop=null;
  function buildTop(){
    const stage=$('#spotMapWrap .omap-stage');if(!stage||exTop)return;
    exTop=document.createElement('div');exTop.className='ex-top';
    exTop.innerHTML=`<label class="ex-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="omap-sr">Rechercher un spot, un pays</span><input type="search" enterkeyhint="search" autocomplete="off" placeholder="Spot, pays, île…"><button type="button" data-ex="clear" aria-label="Effacer la recherche" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><button type="button" data-ex="list" aria-label="Voir les spots en liste"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg><span>Liste</span></button></label>`;
    stage.append(exTop);
    const input=$('input',exTop),clear=$('[data-ex=clear]',exTop);
    let t=0;
    input.addEventListener('input',()=>{clear.hidden=!input.value;clearTimeout(t);t=setTimeout(()=>{const s=$('#spotSearch');if(s)s.value=input.value;if(typeof searchSpots==='function')searchSpots(input.value);},180);});
    input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}});
    clear.onclick=()=>{input.value='';clear.hidden=true;const s=$('#spotSearch');if(s)s.value='';if(typeof searchSpots==='function')searchSpots('');input.focus();};
    $('[data-ex=list]',exTop).onclick=()=>{setView('list');};
  }
  function syncSearch(){
    buildTop();if(!exTop)return;
    const input=$('input',exTop),q=typeof currentSearch==='string'?currentSearch:'';
    if(document.activeElement!==input){input.value=q;$('[data-ex=clear]',exTop).hidden=!q;}
  }

  /* Continents en photos dans le tiroir de la carte (vue du monde). */
  const REGION_PHOTO={eu:'eu',af:'af',na:'na',sa:'sa',as:'as',oc:'oc'};
  function regionsStrip(){
    const panel=$('#spotMapWrap .omap-panel');if(!panel)return;
    const list=$('.omap-list',panel),regions=list&&$$('.omap-regions [data-region]',list);
    let strip=$('.ex-regions',panel);
    if(!regions?.length){strip?.remove();return;}
    const sig=regions.map(r=>r.dataset.region+':'+(r.querySelector('em')?.textContent||'')).join('|');
    if(strip?.dataset.sig===sig)return;
    if(!strip){strip=document.createElement('div');strip.className='ex-regions';strip.setAttribute('role','list');list.before(strip);}
    strip.dataset.sig=sig;
    strip.innerHTML=regions.map(r=>{
      const id=r.dataset.region,photo=typeof WORLD_PHOTOS!=='undefined'&&(WORLD_PHOTOS[REGION_PHOTO[id]]||WORLD_PHOTOS.fr);
      return `<button type="button" role="listitem" data-region="${esc(id)}"><img src="${esc(photo?.src||'')}" alt="" loading="lazy" decoding="async"><b>${esc(r.querySelector('b')?.textContent||'')}</b><small>${esc(r.querySelector('em')?.textContent||'')}</small></button>`;
    }).join('');
  }

  /* Soleil réel et nuages : deux réglages du globe, mémorisés. */
  const GLOBE_KEY='oceanbuddy_globe';
  function globeButtons(){
    const ctrls=$('#spotMapWrap .omap-ctrls');if(!ctrls||$('[data-ex-sun]',ctrls))return;
    const prefs=store.get(GLOBE_KEY,{});
    const sun=document.createElement('button');sun.type='button';sun.dataset.exSun='';
    sun.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
    const cloud=document.createElement('button');cloud.type='button';cloud.dataset.exClouds='';
    cloud.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18.5h10.2a4 4 0 0 0 .6-8 5.6 5.6 0 0 0-10.7-1.4A4.7 4.7 0 0 0 7 18.5z"/></svg>';
    const paint=()=>{
      const p=store.get(GLOBE_KEY,{}),live=p.light==='live',on=p.clouds===true;
      sun.setAttribute('aria-pressed',String(live));sun.setAttribute('aria-label',live?'Jour et nuit en temps réel (activé)':'Afficher le jour et la nuit en temps réel');sun.title=live?'Jour et nuit réels':'Soleil réel';
      cloud.setAttribute('aria-pressed',String(on));cloud.setAttribute('aria-label',on?'Masquer les nuages':'Afficher les nuages');cloud.title=on?'Nuages affichés':'Nuages masqués';
      cloud.classList.toggle('is-off',!on);
    };
    sun.onclick=()=>{const p=store.get(GLOBE_KEY,{});p.light=p.light==='live'?'studio':'live';store.set(GLOBE_KEY,p);window.OceanMap?.globe?.setLighting?.(p.light);paint();
      if(typeof toast==='function')toast(p.light==='live'?'Jour et nuit en temps réel : la Terre telle qu’elle est maintenant.':'Lumière douce : toute la face visible est éclairée.');};
    cloud.onclick=()=>{const p=store.get(GLOBE_KEY,{});p.clouds=p.clouds!==true;store.set(GLOBE_KEY,p);window.OceanMap?.globe?.setClouds?.(p.clouds);paint();};
    /* Surprends-moi : la Terre tourne et t’emmène vers un spot au hasard (en saison de préférence). */
    const dice=document.createElement('button');dice.type='button';dice.dataset.exDice='';
    dice.setAttribute('aria-label','Surprends-moi : un spot au hasard');dice.title='Surprends-moi : un spot au hasard';
    dice.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/></svg>';
    dice.onclick=surprise;
    ctrls.append(sun,cloud,dice);paint();
    window.OceanSst?.mount?.(ctrls);
    /* Un seul bouton pour les réglages secondaires : il déplie température, soleil, nuages et surprise. */
    const more=document.createElement('button');more.type='button';more.dataset.exMore='';
    more.setAttribute('aria-expanded','false');more.setAttribute('aria-label','Réglages de la planète');more.title='Réglages de la planète';
    more.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/><circle cx="5" cy="12" r="1.6" fill="currentColor"/></svg>';
    more.onclick=()=>{const open=ctrls.classList.toggle('more-open');more.setAttribute('aria-expanded',String(open));};
    ctrls.append(more);
    void prefs;
  }
  const recent=[];
  function surprise(){
    const g=window.OceanMap?.globe;if(!g||typeof exploreSpots!=='function')return;
    let pool=exploreSpots(currentFilter).filter(s=>COORDS[s.id]&&!recent.includes(s.id));
    const month=new Date().getMonth(),inS=pool.filter(s=>window.OCEAN_SEASONS?.[s.id]?.includes(month));
    if(inS.length>=12)pool=inS;
    if(!pool.length)return;
    const s=pool[Math.floor(Math.random()*pool.length)],c=COORDS[s.id];
    recent.push(s.id);if(recent.length>12)recent.shift();
    if(typeof vibrate==='function')vibrate([8,30,8]);
    /* Un seul vol continu : la planète tourne vers le spot et la caméra plonge dessus (ocean-map.js). */
    window.OceanMap.select(s.id,{fly:true});
    if(typeof toast==='function')toast(`Cap sur ${String(s.name).split(' — ')[0]} !`);
  }
  const mapWrap=$('#spotMapWrap');
  if(mapWrap)new MutationObserver(()=>{buildTop();regionsStrip();globeButtons();}).observe(mapWrap,{childList:true,subtree:true});

  /* ---------- Nouveautés (une fois par version, seulement pour qui avait déjà l’app) ---------- */
  /* Contenu : nouveautes.js (les nouveautés « fenetre » de la version). « Donner mon avis » ouvre la feuille d’avis
     (avis.js) ; Instagram tout en bas. Jamais de bouton de note App Store ici : la fenêtre s’ouvre seule (règle 5.6.1).
     Elle compte comme la demande du jour pour demandes.js. Rien ne part sur le réseau. */
  const NEWS_KEY='oceanbuddy_news_seen',NEWS_V=window.OceanNouveautes?.VERSION||'1.6';
  /* Nouvelle installation : pas de « nouveautés » (tout est nouveau), seulement pour qui avait déjà l’app. */
  try{if(typeof returning!=='undefined'&&!returning&&store.get(NEWS_KEY,'')!==NEWS_V)store.set(NEWS_KEY,NEWS_V);}catch(_){}
  function news(force){
    if(!force&&store.get(NEWS_KEY,'')===NEWS_V)return;
    if(!$('#onb')?.classList.contains('hide')&&!force)return;
    const items=(window.OceanNouveautes?.fenetre?.()||[]).slice(0,3);
    if(!items.length)return;
    store.set(NEWS_KEY,NEWS_V);
    try{window.OceanDemandes?.noter?.('nouveautes');}catch(_){}
    const d=document.createElement('div');d.className='as-news';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Nouveautés d’Ocean Buddy');
    d.innerHTML=`<div class="as-news-card">
      <div class="as-news-hero"><img src="assets/spots/borabora.jpg" alt="" decoding="async"><span>Nouvelle version</span></div>
      <h2>Ocean Buddy a bien grandi.</h2>
      <ul>${items.map(n=>`<li><b>${esc(n.titre)}</b><span>${esc(n.ligne)}</span></li>`).join('')}</ul>
      <p class="as-news-ask">Une idée, un bug, un coup de cœur ? Dis-le-nous, on lit tout.</p>
      <button type="button" class="as-news-go">Explorer la planète</button>
      <button type="button" class="as-news-avis">Donner mon avis</button>
      <button type="button" class="as-news-later">Plus tard</button>
      <p class="as-news-insta">Les nouveautés arrivent aussi sur Instagram : <a data-ob-link="instagram" href="https://www.instagram.com/" data-ob-handle translate="no" data-no-i18n></a></p>
    </div>`;
    window.OceanSocial?.apply?.(d);
    document.body.append(d);requestAnimationFrame(()=>d.classList.add('open'));
    const close=()=>{d.classList.remove('open');setTimeout(()=>d.remove(),300);};
    $('.as-news-later',d).onclick=close;
    $('.as-news-go',d).onclick=()=>{close();go('spots');};
    $('.as-news-avis',d).onclick=()=>{close();window.OceanAvis?.open?.({ecran:'nouveautes'});};
    d.addEventListener('click',e=>{if(e.target===d)close();});
    d.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    setTimeout(()=>$('.as-news-go',d)?.focus(),60);
  }
  /* Barre d’état de l’app iOS : textes clairs sur fond sombre (Terre, photo du spot, photo du haut de l’accueil v17 tant
     que la page n’a pas défilé, première ouverture). La photo du haut ne passe sous la barre d’état que jusqu’à 959 px
     (ui-accueil.css) : au-delà (iPad en paysage), c’est une carte sous l’en-tête crème, et la barre reste sombre sur clair.
     Rotation de l’iPad : recalculée quand la largeur passe ce seuil. */
  let bar='';
  const heroMQ=window.matchMedia?matchMedia('(max-width:959px)'):null;
  function statusbar(){
    const onb=$('#onb'),onbOn=onb&&!onb.classList.contains('hide')&&onb.style.display!=='none';
    const homePhoto=body.dataset.screen==='home'&&!body.classList.contains('is-scrolled')&&(!heroMQ||heroMQ.matches)&&!!document.querySelector('#home .ac-hero:not(.is-empty)');
    const dark=onbOn||homePhoto||body.classList.contains('explore-immersive')||(body.dataset.screen==='detail'&&!body.classList.contains('is-scrolled')&&!body.classList.contains('fx-paged'));
    const next=dark?'dark':'light';if(next===bar)return;bar=next;
    window.dispatchEvent(new CustomEvent('ocean:statusbar',{detail:next}));
  }
  new MutationObserver(statusbar).observe(body,{attributes:true,attributeFilter:['class','data-screen']});
  try{heroMQ?.addEventListener?.('change',statusbar);}catch(_){}
  const onbEl=$('#onb');if(onbEl)new MutationObserver(statusbar).observe(onbEl,{attributes:true,attributeFilter:['class','style']});
  /* ---------- Retour (navigateur, Android) : il ferme d’abord la fenêtre ouverte au premier plan ---------- */
  const visible=el=>!!el&&el.isConnected&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden';
  function closeTopOverlay(){
    /* Couches les plus hautes d’abord : confirmation (au-dessus des Réglages), mise à jour, feuille « Choisis ton mois ». */
    const conf=[...document.querySelectorAll('.as-confirm.open')].pop();if(conf){conf.querySelector('[data-v="0"]')?.click();return true;}
    const upd=$('.app-update.show');if(upd){upd.querySelector('.app-update-later')?.click();return true;}
    if(window.OceanPlan?.isOpen?.()){window.OceanPlan.close();return true;}
    if(window.OceanExploreList?.sheetOpen?.()){window.OceanExploreList.closeSheet();return true;}
    if(window.OceanSurf?.isOpen?.()){window.OceanSurf.close();return true;}
    if(window.OceanAvis?.isOpen?.()){window.OceanAvis.close();return true;}
    const newsEl=$('.as-news');if(newsEl){newsEl.querySelector('.as-news-later')?.click();return true;}
    const cele=$('.tb-cele');if(visible(cele)){(cele.querySelector('[data-tb-c=next]')||cele.querySelector('button:last-of-type'))?.click();return true;}
    const sheet=$('.tb-sheet-wrap');if(visible(sheet)){window.OceanBadges?.close?.();return true;}
    /* Découverte en grand écran : le panneau d’une carte de culture (decouverte.js, jury n° 2). */
    if(window.OceanDecouverte?.panelOpen?.()){window.OceanDecouverte.closePanel();return true;}
    /* Page d’un pays : la page de détail qui glisse (un sport, un fait, une carte de culture) se ferme d’abord. */
    if(window.OceanCultures?._view?.closeSub?.())return true;
    const dlg=[...document.querySelectorAll('dialog[open]')].pop();if(dlg){dlg.close();return true;}
    if($('#chatSheet.open')&&typeof closeChat==='function'){closeChat();return true;}
    if($('#quizModal.open')&&typeof closeQuiz==='function'){closeQuiz();return true;}
    if($('#settingsModal.open')&&typeof closeSettings==='function'){closeSettings();return true;}
    if($('#ecoInfo.open')&&typeof closeEcoLog==='function'){closeEcoLog();return true;}
    if(document.documentElement.classList.contains('voyage-open')&&window.OceanVoyage){window.OceanVoyage.close();return true;}
    const ter=$('.terrain-overlay');if(visible(ter)){ter.querySelector('[data-terrain-close]')?.click();return true;}
    if(typeof quickGate!=='undefined'&&quickGate){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return true;}
    if(typeof mapFull!=='undefined'&&mapFull&&typeof setMapFull==='function'){setMapFull(false,true);return true;}
    const card=$('#spotMapWrap .omap-card');if(body.dataset.screen==='spots'&&visible(card)&&!card.hidden){card.querySelector('.omap-card-close')?.click();return true;}
    const mw=$('#spotMapWrap.sheet-open');if(body.dataset.screen==='spots'&&mw){mw.querySelector('.omap-sheet-head')?.click();return true;}
    /* Profil : le passeport complet (« Voir tout ») se referme, on reste sur le Profil (ui-nav.js). */
    if(body.dataset.screen==='profile'&&window.OceanProfile?.isFullOpen?.()){window.OceanProfile.closeFull();return true;}
    return false;
  }
  /* Le retour du navigateur a déjà reculé dans l’historique : on referme la fenêtre puis on revient en avant,
     sans que la page sous la fenêtre change. */
  /* skipPop attend le popstate de ce retour (index d’origine) ; Avancer est compensé par un recul,
     et une minuterie le désarme si rien n’arrive : il n’avale jamais un vrai Retour plus tard. */
  let skipPop=null,skipTimer=0;
  window.addEventListener('popstate',e=>{
    const to=e.state?.index;
    if(skipPop&&(skipPop.any||to===skipPop.index)){skipPop=null;clearTimeout(skipTimer);e.stopImmediatePropagation();return;}
    skipPop=null;clearTimeout(skipTimer);
    if(!closeTopOverlay())return;
    e.stopImmediatePropagation();
    const from=window.OceanNavigation?.index?.(),known=Number.isInteger(from)&&Number.isInteger(to)&&from!==to;
    skipPop=known?{index:from}:{any:true};
    history.go(known?from-to:1);
    skipTimer=setTimeout(()=>{skipPop=null;},1000);
  },true);

  /* ---------- Confirmation dans l’app (au lieu de la fenêtre système « oceanbuddy.localhost ») ---------- */
  function confirmDialog(message,{ok='Confirmer',cancel='Annuler',danger=false}={}){
    return new Promise(resolve=>{
      const d=document.createElement('div');d.className='as-confirm';d.setAttribute('role','alertdialog');d.setAttribute('aria-modal','true');
      d.innerHTML=`<div class="as-confirm-card"><p>${esc(message)}</p><div><button type="button" data-v="0">${esc(cancel)}</button><button type="button" data-v="1" class="${danger?'is-danger':''}">${esc(ok)}</button></div></div>`;
      const prev=document.activeElement;document.body.append(d);requestAnimationFrame(()=>d.classList.add('open'));
      const done=v=>{d.classList.remove('open');setTimeout(()=>d.remove(),220);prev?.focus?.({preventScroll:true});resolve(v);};
      d.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)done(b.dataset.v==='1');else if(e.target===d)done(false);});
      d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();done(false);}});
      setTimeout(()=>d.querySelector('[data-v="0"]')?.focus(),40);
    });
  }
  window.OceanConfirm=confirmDialog;

  /* ---------- Chaque onglet garde sa position de défilement ; toucher l’onglet actif remonte en haut ---------- */
  const tabScroll={};
  nav.addEventListener('click',e=>{
    const b=e.target.closest('button[data-s]');if(!b)return;
    const from=body.dataset.screen,to=b.dataset.s;
    if(from===to){wrap.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}
    if(from&&from!=='detail')tabScroll[from]=wrap.scrollTop;
    const y=tabScroll[to];
    /* Explorer retrouve aussi sa place dans la liste ; en mode Carte (planète en plein écran), il n’y a rien à rétablir. */
    pendingScroll=y>0&&!(to==='spots'&&mapShown())?{to,y}:null;
    if(pendingScroll)setTimeout(applyScroll,0);
  },true);
  /* La transition d’écran remet le défilement à zéro à la fin : on rétablit la position juste après. */
  let pendingScroll=null;
  function applyScroll(){
    if(!pendingScroll||wrap.classList.contains('transitioning'))return;
    const {to,y}=pendingScroll;pendingScroll=null;
    if(body.dataset.screen===to)requestAnimationFrame(()=>{wrap.scrollTop=y;});
  }
  new MutationObserver(applyScroll).observe(wrap,{attributes:true,attributeFilter:['class']});

  /* Panneau d’Explorer en grand écran (explore-list.js) : replié ou ouvert, gardé ici avec les autres préférences d’affichage
     (la liste d’Explorer n’écrit rien dans le stockage). */
  const PANEL_KEY='oceanbuddy_explore_panel';
  const explorePanel={get:()=>store.get(PANEL_KEY,null),set:v=>store.set(PANEL_KEY,v==='folded'?'folded':'open')};
  window.OceanShell={news:()=>news(true),immersive,explorePanel,largeTitles,statusbar:()=>{bar='';statusbar();},closeTopOverlay,confirm:confirmDialog};
  statusbar();

  /* Démarrage. */
  immersive();
  if(body.dataset.screen==='spots'&&!spotWorld)toList();
  /* Les nouveautés attendent la levée du rideau de démarrage. */
  if(window.OceanBoot)OceanBoot.after(()=>setTimeout(()=>news(false),1200));else setTimeout(()=>news(false),1600);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)largeTitles();});
  /* Barre d’onglets et grands titres en place : étape « shell » du rideau de démarrage. */
  window.OceanBoot?.done('shell');
})();
