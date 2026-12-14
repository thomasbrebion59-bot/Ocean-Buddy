/* Session navigation: real back/forward, with the previous catalogue and scroll. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s), wrap=$('#screenWrap');
  const marker='oceanbuddy-navigation-v1';
  let pending=null,restoring=false,applying=false,restoreTarget=null,scrollFrame=0,scrollTimer=0,booted=false;
  const backButton=document.createElement('button');
  backButton.type='button';backButton.id='appBack';backButton.className='app-back';
  backButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg><span>Retour</span>';
  $('.app-chrome').prepend(backButton);
  const mobileTitle=document.createElement('span');mobileTitle.className='app-page-title';$('.chrome-title').append(mobileTitle);
  const screens=['home','spots','pays','decouverte','detail','surf','trips','challenges','community','profile'];
  function capture(){
    const focus=document.activeElement?.closest('[data-spot-id],#worldGrid button,[id]');
    let focusSelector=null;
    if(focus&&wrap.contains(focus)){
      if(focus.dataset.spotId)focusSelector='[data-spot-id="'+CSS.escape(focus.dataset.spotId)+'"]';
      else if(focus.matches('#worldGrid button'))focusSelector='#worldGrid .'+[...focus.classList].find(c=>c.startsWith('world-'));
      else if(focus.id)focusSelector='#'+CSS.escape(focus.id);
    }
    return {screen:document.body.dataset.screen||'home',world:spotWorld,country:spotCountry,sport:activeSport,filter:currentFilter,search:currentSearch,favorites:favOnly,near:nearMode,shown:spotShown,view:$('#countryView')&&$('#countryView').style.display!=='none'?'countries':$('#mapView').style.display==='none'?'list':'map',mapFull,spot:currentSpot,detailSport,detailTab:$('#dTabs .dtab.active')?.dataset.cat||'meteo',page:(document.body.dataset.screen==='detail'&&$('#detail')?.dataset.page)||'',homeTab:$('#homeTabs .htab.active')?.dataset.hcat||'jour',trip:window.OceanTrips.route(),scroll:wrap.scrollTop,focusSelector};
  }
  function routeKey(r){return JSON.stringify([r.screen,!!r.mapFull,r.screen==='spots'?[r.world,r.country,r.sport]:r.screen==='detail'?[r.spot,r.page||'']:r.screen==='trips'?r.trip?.selected:null]);}
  function label(r){
    if(r.screen==='spots')return r.country|| (r.world?(worldOf(r.world)?.lab||'les spots'):'les continents');
    if(r.screen==='detail')return SPOTS.find(s=>s.id===r.spot)?.name||'la fiche du spot';
    if(r.screen==='trips'&&r.trip?.selected)return 'ton voyage';
    return {home:'l’accueil',pays:'les pays',decouverte:'la découverte',profile:'ton profil',challenges:'les défis',community:'Parle-nous',trips:'tes voyages',surf:'le jeu'}[r.screen]||'l’accueil';
  }
  function valid(entry){return entry?.owner===marker&&screens.includes(entry.route?.screen)&&Number.isInteger(entry.index)&&entry.index>=0;}
  let entry=valid(history.state)?history.state:{owner:marker,index:0,from:null,route:capture()};
  function write(){history.replaceState(entry,'');}
  function update(){
    /* Les écrans racines ont la barre d'onglets : un « Retour » y ressemblait à un bug. */
    const scr=document.body.dataset.screen||'home';
    const isRoot=['home','pays','decouverte','challenges','community','profile','surf'].includes(scr)||(scr==='spots'&&(!spotWorld||spotWorld==='all'&&!spotCountry))||(scr==="trips"&&!window.OceanTrips?.route?.()?.selected);
    /* Page d’un sujet de la fiche : le retour mène toujours à l’accueil de la fiche (back), même ouverte par un lien. */
    const page=scr==='detail'?($('#detail')?.dataset.page||''):'';
    const hasBack=(entry.index>0&&!isRoot)||!!page;
    backButton.hidden=!hasBack;document.body.classList.toggle('has-app-back',hasBack);
    const backLabel='Retour vers '+(entry.from||'l’accueil');backButton.setAttribute('aria-label',backLabel);backButton.title=backLabel;
    $('#detail .back-btn').setAttribute('aria-label',backLabel);
    /* Fiche : la barre porte le nom du spot (« Hossegor »), pas « Le spot », qui est aussi le nom d’un onglet. Le nom est
       déjà dans la langue choisie (spot-name.js) : le traducteur de page n’y touche pas. */
    const spotTitle=scr==='detail'&&window.SpotName?SpotName.parts(SPOTS.find(s=>s.id===currentSpot)?.name).main:'';
    /* Page d’un sujet : son nom en titre (traduit comme tout texte), le nom du spot en petit dessous (jamais traduit). */
    const pageTitle=page&&typeof DETAIL_CHAPTER_TITLES!=='undefined'?DETAIL_CHAPTER_TITLES[page]:'';
    mobileTitle.classList.toggle('is-page',!!pageTitle);
    if(pageTitle){
      mobileTitle.removeAttribute('data-no-i18n');mobileTitle.removeAttribute('translate');
      if(mobileTitle.dataset.page!==page+'|'+spotTitle){
        mobileTitle.dataset.page=page+'|'+spotTitle;
        const main=document.createElement('span');main.className='apt-main';main.textContent=pageTitle;
        const sub=document.createElement('small');sub.className='apt-sub';sub.setAttribute('translate','no');sub.setAttribute('data-no-i18n','');sub.textContent=spotTitle;
        mobileTitle.replaceChildren(main,sub);
      }
    }else{
      delete mobileTitle.dataset.page;
      if(spotTitle){mobileTitle.setAttribute('data-no-i18n','');mobileTitle.setAttribute('translate','no');}
      else {mobileTitle.removeAttribute('data-no-i18n');mobileTitle.removeAttribute('translate');}
      mobileTitle.textContent=spotTitle||{home:'Accueil',spots:'Explorer',detail:'Le spot',trips:'Voyages',surf:'Jeu',challenges:'Défis',community:'Parle-nous',profile:'Profil'}[scr]||'';
      /* Pays : nom déjà dans la langue de l’app (paysLabel, app.js), hors traduction comme le nom d’un spot. */
      if(scr==='pays'&&typeof paysLabel==='function'){mobileTitle.setAttribute('data-no-i18n','');mobileTitle.setAttribute('translate','no');mobileTitle.textContent=paysLabel();}
      /* Découverte (lot A2) : même règle (decouverteLabel, app.js). */
      if(scr==='decouverte'&&typeof decouverteLabel==='function'){mobileTitle.setAttribute('data-no-i18n','');mobileTitle.setAttribute('translate','no');mobileTitle.textContent=decouverteLabel();}
    }
    const world=worldOf(spotWorld),sportName=activeSport?SPORTMAP[activeSport].label:'Toutes les activités';
    $('#exploreSportLabel').textContent=sportName;
    $('#exploreActivity').setAttribute('aria-label','Changer d’activité : '+sportName);
    $('#exploreWorldLabel').textContent=spotCountry||world?.lab||(spotWorld?'Le monde entier':'Les continents');
    $('#exploreDestination').setAttribute('aria-current',!spotWorld?'step':'false');
    $('.path-final').classList.toggle('current',!!spotWorld);
    if(spotWorld)$('.path-final').setAttribute('aria-current','step');else $('.path-final').removeAttribute('aria-current');
    if(document.body.dataset.screen==='spots'){
      {const n=world?(spotCountry?countryCount(spotCountry):worldCount(world.id)):SPOTS.filter(s=>!activeSport||spotSports(s).includes(activeSport)).length;
      $('#spotsSub').textContent=spotWorld?(activeSport?`${n} spots, ${sportName} à explorer`:`${n} spots à explorer`):(activeSport?`${sportName} : choisis ton continent, puis ton spot.`:'Choisis ton continent, puis ton spot.');}
    }
  }
  function begin(){
    if(applying)return;
    if(restoring){restoring=false;restoreTarget=null;}
    if(pending)return;
    pending=capture();
    queueMicrotask(()=>{
      if(!pending)return;const from=pending;pending=null;
      const next=capture();
      if(routeKey(from)!==routeKey(next)){
        entry={...entry,route:from};write();
        entry={owner:marker,index:entry.index+1,from:label(from),fromKey:routeKey(from),route:next};history.pushState(entry,'');
      }else {entry={...entry,route:next};write();}
      update();
    });
  }
  function remember(){
    if(pending||restoring||scrollFrame)return;
    scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;if(!pending&&!restoring){entry={...entry,route:capture()};write();}});
  }
  /* Défilement : la position s’enregistre en fin de geste (scrollend, ou 220 ms sans défilement), pas à chaque image.
     Un replaceState par image coûtait ~280 ms sur 10 s de défilement (x4) et WebKit limite ces appels (SecurityError). */
  function rememberScroll(){
    if(pending||restoring)return;
    clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{scrollTimer=0;remember();},220);
  }
  function scrollEnded(){if(!scrollTimer)return;clearTimeout(scrollTimer);scrollTimer=0;remember();}
  function settled(){
    if(!restoring||!restoreTarget)return;
    const target=restoreTarget;
    requestAnimationFrame(()=>{
      if(restoreTarget!==target)return;
      wrap.scrollTop=target.scroll||0;
      let focus=null;try{focus=target.focusSelector&&$(target.focusSelector);}catch(_){}
      (focus&&focus.getClientRects().length?focus:wrap).focus({preventScroll:true});
      restoreTarget=null;restoring=false;entry={...entry,route:capture()};write();update();
    });
  }
  /* Ce que l’Explorer et l’accueil affichent : s’ils n’ont pas changé, un Retour n’a pas à les reconstruire. */
  const exploreKey=r=>JSON.stringify([r.world||null,r.country||null,r.sport||null,r.filter||'all',r.search||'',!!r.favorites,!!r.near,Number(r.shown)||0]);
  const homeKey=r=>JSON.stringify([r.sport||null,r.homeTab||'jour']);
  function restore(route){
    const before=capture();
    restoring=true;applying=true;restoreTarget=route;
    window.OceanExperience?.init();
    activeSport=SPORTMAP[route.sport]?route.sport:null;
    spotWorld=route.world==='all'||worldOf(route.world)?route.world:null;
    spotCountry=typeof route.country==='string'&&route.country?route.country:null;
    /* Filtres combinables (« debutant,season ») et anciennes routes à une seule valeur : même lecture (spot-rank-model.js). */
    currentFilter=window.SpotRank?.normFilter?.(route.filter)||(['all','new','season','debutant','intermediaire','expert','variable'].includes(route.filter)?route.filter:'all');
    currentSearch=typeof route.search==='string'?route.search:'';favOnly=!!route.favorites;nearMode=!!route.near&&!!userPos;
    spotShown=Math.max(SPOT_PAGE,Number(route.shown)||SPOT_PAGE);
    $('#spotSearch').value=currentSearch;$('#favChip').classList.toggle('active',favOnly);$('#nearBtn').classList.toggle('on',nearMode);
    if(typeof syncFilterChips==='function')syncFilterChips();else document.querySelectorAll('#filters [data-f]').forEach(el=>el.classList.toggle('active',el.dataset.f===currentFilter));
    const after={world:spotWorld,country:spotCountry,sport:activeSport,filter:currentFilter,search:currentSearch,favorites:favOnly,near:nearMode,shown:spotShown,homeTab:route.homeTab};
    /* Relance du WebView : tout est reconstruit. Retour ou Avancer : seulement ce qui change (un retour de fiche
       vers l’accueil refaisait l’Explorer, l’accueil et les voyages : ~180 ms à x4, dont 135 ms de mise en page forcée). */
    const full=!booted,exploreChanged=full||exploreKey(before)!==exploreKey(after),homeChanged=full||homeKey(before)!==homeKey(after);
    if(exploreChanged){renderSportFilters();if(spotCountry&&spotWorld&&spotWorld!=='all')renderCountries();else renderWorlds();syncWorldUI();renderSpots(currentFilter,true);}
    /* Lot C (14 déc. 2026) : « Pays » n’est plus une vue d’Explorer mais un onglet ; une ancienne entrée d’historique sur la vue
       Pays d’Explorer ouvre l’onglet Pays. */
    const toPays=route.view==='countries'&&route.screen==='spots';
    if(spotWorld)setView(route.view==='map'&&route.screen==='spots'?'map':'list'); /* pas de globe WebGL caché pendant le démarrage d’un autre écran */
    setMapFull(!!route.mapFull&&route.screen==='spots'&&route.view==='map',true);
    if(homeChanged){showHomeCat(['jour','explorer','progres'].includes(route.homeTab)?route.homeTab:'jour');renderHome();}
    window.OceanTrips.restoreRoute(route.trip);
    if(route.screen==='detail'&&SPOTS.some(s=>s.id===route.spot)){
      /* Même fiche (d’une page de sujet à l’accueil de la fiche, ou l’inverse) : rien n’est reconstruit, la page change
         seulement ; le retour vers l’accueil glisse (app.js, detailShowPage), la position est rendue par settled(). */
      if(booted&&document.body.dataset.screen==='detail'&&currentSpot===route.spot&&typeof detailShowPage==='function'){
        if(route.detailSport&&route.detailSport!==detailSport)setDetailSport(route.detailSport);
        detailShowPage(route.page||'',{instant:!!route.page,restoreY:Math.max(0,Number(route.scroll)||0)});
        applying=false;update();settled();return;
      }
      openSpot(route.spot);
      if(route.detailSport)setDetailSport(route.detailSport);
      /* Page de sujet retrouvée au Retour (accueil de la fiche sinon), sans glissé ; la position est rendue plus bas. */
      if(typeof detailShowPage==='function')detailShowPage(route.page||'',{instant:true});
    }else { if(route.screen==='community')window.OceanCommunity?.render(); go(toPays?'pays':route.screen==='detail'?'home':route.screen); }
    applying=false;update();
  }
  /* Passage d’une page de la fiche à une autre : la même entrée d’historique, mise à jour (app.js, detailOpenPage). */
  function replace(){
    if(restoring||pending)return;
    entry={...entry,route:capture()};write();update();
  }
  function back(){
    if(restoring)return;
    /* Page d’un sujet ouverte sans son accueil juste avant (lien direct, relance de l’app) : retour à l’accueil de la fiche, sur place. */
    const cur=capture();
    if(cur.screen==='detail'&&cur.page&&typeof detailShowPage==='function'&&entry.fromKey!==routeKey({...cur,page:''})){
      detailShowPage('');entry={...entry,route:capture()};write();update();return;
    }
    if(entry.index>0){entry={...entry,route:capture()};write();history.back();}
    else go('home');
  }
  backButton.onclick=back;
  window.addEventListener('popstate',event=>{
    if(!valid(event.state))return;
    if(scrollFrame){cancelAnimationFrame(scrollFrame);scrollFrame=0;}
    if(scrollTimer){clearTimeout(scrollTimer);scrollTimer=0;}
    pending=null;entry=event.state;restore(entry.route);
  });
  wrap.addEventListener('scroll',rememberScroll,{passive:true});
  wrap.addEventListener('scrollend',scrollEnded,{passive:true});
  wrap.addEventListener('click',remember);
  wrap.addEventListener('input',remember);wrap.addEventListener('change',remember);
  window.addEventListener('pagehide',()=>{if(!restoring){entry={...entry,route:capture()};write();}});
  /* restoreScroll : pendant un Retour ou un Avancer, la position de défilement de l’écran retrouvé (sinon null).
     go() la pose dès le début de la transition : l’écran revient déjà à sa place, sans saut à la fin. */
  window.OceanNavigation={begin,replace,settled,back,index:()=>entry.index,restoreScroll:()=>restoring&&restoreTarget?Math.max(0,Number(restoreTarget.scroll)||0):null};
  history.scrollRestoration='manual';
  /* Relance du WebView (mise à jour appliquée, sauvegarde restaurée) : l’écran revient, mais l’accueil repart en haut,
     sans défilement pendant le démarrage. */
  if(valid(history.state)&&$('#onb').classList.contains('hide')){if(entry.route.screen==='home'){entry={...entry,route:{...entry.route,scroll:0}};write();}restore(entry.route);}else {write();update();}
  booted=true;
})();
