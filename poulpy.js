/* Poulpy: activity companions and a personal, locally saved profile avatar. */
(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  /* Poulpy jeune adulte (30 nov. 2026) : sept personnages détourés, carrés, en pleine définition (assets/poulpy/adulte).
     Les clés restent celles des anciennes scènes : un choix déjà enregistré sur l’appareil continue de marcher. */
  const variants = {
    surf: {file:'surfeur', name:'Le surfeur', caption:'À la poursuite de la prochaine vague.', label:'Poulpy en surf'},
    dive: {file:'plongeur', name:'Le plongeur', caption:'Le grand bleu, de l’autre côté du miroir.', label:'Poulpy en plongée'},
    paddle: {file:'paddle', name:'Le navigateur', caption:'Un coup de pagaie. Mille horizons.', label:'Poulpy en paddle'},
    kite: {file:'kitesurfeur', name:'Le kitesurfeur', caption:'Le vent dans l’aile, la glisse au bout des lignes.', label:'Poulpy en kitesurf'},
    travel: {file:'voyageur', name:'Le voyageur', caption:'Une carte, des envies et le large devant toi.', label:'Poulpy le voyageur'},
    eco: {file:'naturaliste', name:'Le naturaliste', caption:'Un carnet, une loupe et la vie marine à observer.', label:'Poulpy le naturaliste'},
    celebrate: {file:'fete', name:'Le complice', caption:'Chaque petit progrès mérite son sourire.', label:'Poulpy qui célèbre tes progrès'}
  };
  const storageKey = 'oceanbuddy_poulpy_style_v1';
  let preferred = 'auto';
  try {const saved=localStorage.getItem(storageKey);if(saved==='auto'||Object.hasOwn(variants,saved))preferred=saved;} catch (_) { /* Session-only preferences remain usable. */ }
  const src = key => `assets/poulpy/adulte/${variants[Object.hasOwn(variants,key)?key:'travel'].file}.webp`;
  /* Réductions 160, 320 et 640 px (scripts/build-poulpy-sizes.py, même image, même cadrage) : la plus petite qui couvre
     la taille affichée fois la densité de l’écran (2 au moins, 3 sur iPhone) ; au-delà, l’original 1254 px. Le grand fichier (1,25 Mo) ne sert plus aux avatars. */
  const SIZES = [160,320,640];
  const sized = (key,w) => src(key).replace(/\.webp$/,`-${w}.webp`);
  const DENSITY = Math.min(3,Math.max(2,Math.ceil(window.devicePixelRatio||2)));
  const fit = (key,css=80) => {const w=SIZES.find(s=>s>=css*DENSITY);return w?sized(key,w):src(key);};
  const srcset = key => SIZES.map(w=>`${sized(key,w)} ${w}w`).join(', ')+`, ${src(key)} 1254w`;
  /* sizes : largeur affichée du cadre (CSS) ; l’attribut src (repli) prend la plus grande de ces largeurs. */
  const image = (key,cls='',lazy=true,sizes='96px') => `<img class="${cls}" src="${fit(key,Math.max(...sizes.match(/\d+(?=px)/g).map(Number)))}" srcset="${srcset(key)}" sizes="${sizes}" alt="" width="1254" height="1254" decoding="async" ${lazy?'loading="lazy"':''}>`;
  const sportVariant = sport => ({surf:'surf',bodyboard:'surf',plongee:'dive',snorkeling:'dive',baignade:'dive',paddle:'paddle',kayak:'paddle',windsurf:'kite',kitesurf:'kite'}[sport]||'travel');
  /* Poulpy entier dans un cadre rond : l’image carrée est réduite à 82 % et centrée (casquette, tentacules et planche
     restent dans le cercle). svgImage sert aussi à app.js (poulpySVG) par window.OceanPoulpy. */
  const FIT = .82;
  const svgImage = (key,width=140,height=140,css=80) => {const size=height*FIT;return `<image href="${fit(key,css)}" x="${((width-size)/2).toFixed(1)}" y="${((height-size)/2).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`;};
  function context(page=document.body.dataset.screen) {
    if(page==='trips'||(page==='spots'&&!spotWorld))return 'travel';
    if(page==='challenges')return 'eco';
    if(page==='profile')return preferred==='auto'?sportVariant(activeSport):preferred;
    if(page==='detail') {const s=SPOTS.find(s=>s.id===currentSpot);if(s)return sportVariant(detailAct(s));}
    return sportVariant(activeSport);
  }
  function setSvg(selector,key) {
    const svg=$(selector);if(!svg)return;
    const target=svg.tagName.toLowerCase()==='svg'?svg:$('svg',svg);
    if(!target)return;
    const current=$('image',target);
    const width=selector==='#octoHi'?210:140;
    /* Taille affichée (px CSS) : 26 à 38 pour les avatars, 148 pour Poulpy qui fête la fin de l’accueil de première ouverture. */
    const css={'#octoHi':160,'#logoOcto':112,'#logoOcto2':160}[selector]||80;
    target.setAttribute('viewBox',`0 0 ${width} 140`);
    target.setAttribute('preserveAspectRatio','xMidYMid meet');
    target.classList.add('poulpy-svg');
    if(current?.getAttribute('href')!==fit(key,css)||current.getAttribute('preserveAspectRatio')!=='xMidYMid meet')target.innerHTML=svgImage(key,width,140,css);
    target.setAttribute('role','img');target.setAttribute('aria-label',variants[key].label);
  }
  function refresh() {
    const key=context();
    setSvg('#octoHi','travel');
    const welcome=$('#welcomeBubble');if(welcome)welcome.textContent='Carte en main, boussole au cœur. Choisis ton prochain horizon avec moi.';setSvg('#octo',sportVariant(activeSport));
    setSvg('#octoProfile',preferred==='auto'?sportVariant(activeSport):preferred);
    setSvg('#chatOcto',key);setSvg('#dTipOcto',key);
    /* Bulle de Poulpy (64 px au plus) : la réduction 160 px. */
    document.querySelectorAll('.sidebar-poulpy img,.mobile-poulpy img').forEach(el=>{if(el.getAttribute('src')!==fit(key,64))el.src=fit(key,64);});
    document.querySelectorAll('.personal-poulpy').forEach(el=>{const k=preferred==='auto'?sportVariant(activeSport):preferred;if(el.getAttribute('srcset')!==srcset(k)){el.srcset=srcset(k);el.src=fit(k,parseInt(el.getAttribute('sizes'))||96);}});
    const label=$('#poulpyPreference');if(label)label.textContent=preferred==='auto'?'Selon ton activité':variants[preferred].name;
    document.querySelectorAll('[data-poulpy-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.poulpyChoice===preferred)));
  }
  function explore(sport){setSport(sport);refresh();}
  function openWorlds(){window.OceanNavigation?.begin();backToWorlds();go('spots');refresh();}
  const activities=[
    {key:'surf',sport:'surf',title:'Prends la vague.',label:'Surf',copy:'Trouve ta prochaine session.'},
    {key:'dive',sport:'plongee',title:'Change de monde.',label:'Plongée',copy:'Explore sous la surface.'},
    {key:'paddle',sport:'paddle',title:'Suis ton rythme.',label:'Paddle',copy:'Échappe-toi au fil de l’eau.'},
    {key:'travel',sport:null,title:'Le monde t’attend.',label:'Exploration',copy:'Pars avec Poulpy le voyageur.'}
  ];
  const activitiesSection=document.createElement('section');activitiesSection.className='poulpy-activities';activitiesSection.setAttribute('aria-labelledby','activityHeading');
  activitiesSection.innerHTML=`<div class="editorial-heading"><div><span class="section-kicker">Sur l’eau. Sous l’eau. Avec toi.</span><h2 id="activityHeading">Quelle aventure aujourd’hui<span> ?</span></h2></div><button class="text-button" type="button" id="allActivities">Les 9 activités</button></div><div class="activity-adventures">${activities.map((a,i)=>`<button type="button" class="activity-adventure adventure-${a.key}" data-adventure="${a.key}" aria-label="${a.sport?`Explorer les spots de ${a.label}`:'Explorer les continents avec Poulpy'}"><span class="adventure-top"><span>${a.label}</span><span class="adventure-index" aria-hidden="true">0${i+1}</span></span><span class="adventure-bottom"><strong>${a.title}</strong><span>${a.copy}</span></span></button>`).join('')}</div>`;
  $('.home-intro').after(activitiesSection);
  $('#allActivities').onclick=openActivityGate;
  activitiesSection.querySelectorAll('[data-adventure]').forEach(button=>button.onclick=()=>{const a=activities.find(a=>a.key===button.dataset.adventure);a.sport?explore(a.sport):openWorlds();});

  // The photographic destination catalogue remains the main exploration surface.
  const worldNote=document.createElement('aside');worldNote.className='poulpy-world-note';
  worldNote.innerHTML=`${image('travel','',true,'192px')}<div><span class="section-kicker">Poulpy le voyageur</span><p>Une carte. Mille envies.<br><b>Notre prochaine escale commence ici.</b></p></div><span class="world-note-step">01 <i>/</i> DESTINATION</span>`;
  $('#worldGrid').before(worldNote);

  const eco=document.createElement('aside');eco.className='poulpy-eco-banner';
  eco.innerHTML=`${image('eco','',true,['(min-width:960px)','330px,144px'].join(' '))}<div><span class="section-kicker">L’océan nous donne tant</span><h2>À nous de lui rendre.</h2><p>Un déchet ramassé, une bonne habitude partagée. <br>Avec Poulpy, chaque geste compte.</p></div><span class="eco-seal" aria-hidden="true">EXPLORE<br>PROGRESSE<br><b>PROTÈGE.</b></span>`;
  /* Défis : le Quiz vient juste sous l’en-tête ; ce bandeau introduit les défis écolo, juste avant leur sélecteur. */
  const gsw=document.querySelector('#challenges .gsw');if(gsw)gsw.before(eco);else $('#chalTop').after(eco);

  // Native dialog supplies focus trapping, Escape and an inert background.
  const dialog=document.createElement('dialog');dialog.className='poulpy-dialog';dialog.id='poulpyDialog';dialog.setAttribute('aria-labelledby','poulpyDialogTitle');
  dialog.innerHTML=`<div class="poulpy-dialog-heading"><div><span class="section-kicker">Toujours le même complice</span><h2 id="poulpyDialogTitle">À chacun son Poulpy.</h2><p>Choisis celui qui t’accompagne sur ton profil.</p></div><button type="button" class="poulpy-close" aria-label="Fermer le choix de Poulpy" autofocus>×</button></div><div class="poulpy-wardrobe"><button class="poulpy-choice choice-auto" type="button" data-poulpy-choice="auto" aria-pressed="false"><span class="choice-tick" aria-hidden="true">✓</span><span class="poulpy-choice-art poulpy-auto-art">${image('surf','',true,'90px')}${image('dive','',true,'90px')}${image('kite','',true,'90px')}</span><b>Selon ton activité</b><span>Poulpy change avec le sport que tu explores.</span></button>${Object.entries(variants).map(([key,v])=>`<button class="poulpy-choice choice-${key}" type="button" data-poulpy-choice="${key}" aria-pressed="false"><span class="choice-tick" aria-hidden="true">✓</span><span class="poulpy-choice-art">${image(key,'',true,'170px')}</span><b>${v.name}</b><span>${v.caption}</span></button>`).join('')}</div><p class="poulpy-save-note" id="poulpySaveNote" role="status">Ton choix est enregistré sur cet appareil.</p>`;
  document.body.append(dialog);let previousFocus=null;
  function openWardrobe(){previousFocus=document.activeElement;refresh();dialog.showModal();}
  $('.poulpy-close',dialog).onclick=()=>dialog.close();
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dialog.close();}});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>{if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});});
  dialog.querySelectorAll('[data-poulpy-choice]').forEach(button=>button.onclick=()=>{
    preferred=button.dataset.poulpyChoice;
    try{localStorage.setItem(storageKey,preferred);$('#poulpySaveNote').textContent=preferred==='auto'?'Poulpy suit ton activité, enregistré sur cet appareil.':`${variants[preferred].name} choisi, enregistré sur cet appareil.`;}catch(_){$('#poulpySaveNote').textContent='Choix appliqué pour cette session. Le stockage de ton navigateur est indisponible.';}
    refresh();
  });
  const profileCard=document.createElement('button');profileCard.type='button';profileCard.className='poulpy-profile-card';profileCard.onclick=openWardrobe;
  profileCard.innerHTML=`<span class="profile-poulpy-art">${image('travel','personal-poulpy',false,'96px')}</span><span><span class="section-kicker">Ton compagnon d’aventure</span><strong>Ton Poulpy, ton style.</strong><span id="poulpyPreference"></span></span><span class="profile-customize">Choisir</span>`;
  /* Profil : le style de Poulpy se range à la fin du passeport complet (interface v2) ; l’avatar du Profil l’ouvre aussi. */
  const profEnd=document.getElementById('pvFullEnd');if(profEnd)profEnd.before(profileCard);else $('#profile')?.append(profileCard);
  document.querySelectorAll('.chrome-user,.sidebar-user').forEach(button=>button.insertAdjacentHTML('afterbegin',image('travel','personal-poulpy',false,'40px')));

  // Illustrate the existing onboarding controls without changing their behaviour.
  function decorateOnboarding(){
    document.querySelectorAll('#sportGrid .sport-card').forEach(card=>{
      card.classList.remove('has-poulpy');
      card.querySelector('.sport-poulpy')?.remove();
    });
  }
  decorateOnboarding();
  /* Poulpy qui fête (fin de l’accueil de première ouverture) : posé seulement quand cet écran s’affiche vraiment
     (syncOnboarding), jamais pour une personne qui a déjà fait l’accueil. */
  let onbArt=false;
  function onboardingArt(){if(onbArt)return;onbArt=true;setSvg('#logoOcto','travel');setSvg('#logoOcto2','celebrate');}

  // A quick activity change can be cancelled without changing the saved preference.
  const gateClose=document.createElement('button');gateClose.type='button';gateClose.className='activity-gate-close';gateClose.textContent='Retour à l’application';gateClose.hidden=true;$('#onb').prepend(gateClose);
  let gateFocus=null,gateVisible=false;
  function focusOnboarding(){requestAnimationFrame(()=>{const step=$('#onb .onb-step.active');const title=$('h1,h2',step);if(title&&!title.hasAttribute('tabindex'))title.setAttribute('tabindex','-1');/* le titre, pas la première carte : un anneau sur « Surf » ressemblait à une sélection */($('.sport-card.sel,.lvl-card.sel',step)||title||$('button',step))?.focus({preventScroll:true});});}
  function syncOnboarding(){
    const visible=!$('#onb').classList.contains('hide')&&$('#onb').style.display!=='none';
    gateClose.hidden=!quickGate;
    for(const el of [$('#screenWrap'),$('.app-chrome'),$('.nav'),...document.querySelectorAll('.skip-link')])if(el)el.inert=visible;
    $('#onb').setAttribute('role','dialog');$('#onb').setAttribute('aria-modal',String(visible));$('#onb').inert=!visible;
    if(visible)onboardingArt();
    if(visible&&!gateVisible){gateFocus=document.activeElement;focusOnboarding();}
    gateVisible=visible;
  }
  function cancelGate(){if(!quickGate)return;quickGate=false;chosenSport=activeSport||'all';$('#onb').classList.add('hide');$('#onb').style.display='none';syncOnboarding();(gateFocus?.isConnected?gateFocus:$('#homeActivity')).focus({preventScroll:true});}
  gateClose.onclick=cancelGate;
  new MutationObserver(syncOnboarding).observe($('#onb'),{attributes:true,attributeFilter:['style','class']});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&quickGate){e.preventDefault();cancelGate();}});
  window.addEventListener('ocean:navigate',refresh);
  window.OceanPoulpy={refresh,src,svgImage,sportVariant,context,openWorlds,openWardrobe,decorateOnboarding,focusOnboarding};
  refresh();syncOnboarding();
})();
