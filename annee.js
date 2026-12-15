/* « Ton année d’océan » : l’écran (14 déc. 2026). Le calcul est dans annee-model.js.
   Chargé à la demande par trips.js, du 10 décembre au 15 janvier seulement : aucun coût le reste de l’année.
   Des cartes plein écran qu’on passe d’un toucher ; chaque fond est la photo d’un spot du carnet de la personne.
   Animations : transform et opacity seulement (plus un fondu de couleur sur la barre du haut), coupées avec « réduire les animations ». */
(()=>{
  'use strict';
  const M=window.OceanYearModel;if(!M||typeof document==='undefined')return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tr=(k,...v)=>{let out=typeof obT==='function'?obT(k):k;v.forEach((x,i)=>{out=out.split('{'+i+'}').join(x);});return out;};
  const locale=()=>window.OB_LOCALE||'fr-FR';
  const monthName=(m,style='long')=>new Intl.DateTimeFormat(locale(),{month:style}).format(new Date(2026,m,15));
  const cap=v=>v.charAt(0).toUpperCase()+v.slice(1);
  /* Dernier geste avant l’ouverture : une touche du clavier (Entrée sur la bannière) ou un doigt, une souris. */
  let lastKbd=false;
  document.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)lastKbd=true;},true);
  document.addEventListener('pointerdown',()=>{lastKbd=false;},true);
  const nb=n=>new Intl.NumberFormat(locale()).format(n);
  const sportName=id=>tr(((typeof SPORTMAP!=='undefined'&&SPORTMAP[id]?.label)||id).replace(/\s*\(.*\)/,''));
  const icon=id=>typeof sportIcon==='function'?sportIcon(id):'';
  const photo=(id,w)=>id&&typeof spotPhotoUrl==='function'?spotPhotoUrl(id,w)||'':'';
  const srcset=id=>id&&typeof spotPhotoSrcset==='function'?spotPhotoSrcset(id):'';
  const spotOf=id=>typeof SPOTS!=='undefined'?SPOTS.find(s=>s.id===id)||null:null;
  const still=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const day=ts=>new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short'}).format(new Date(ts));
  const sessionsTxt=n=>tr(n>1?'{0} sessions':'{0} session',nb(n));
  const range=(a,b)=>{const f=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short',timeZone:'UTC'}),x=new Date(a+'T12:00:00Z'),y=new Date(b+'T12:00:00Z');try{return f.formatRange(x,y);}catch(_){return f.format(x)+' – '+f.format(y);}};
  const X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ARROW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const SHARE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>';

  const BRAND='Ocean Buddy',SITE='oceanbuddy.app';
  /* La photo d’un spot avec son crédit (auteur, licence) et sa taille : même choix que le reste de l’app. */
  const meta=id=>{try{return (id&&(window.OceanPhotos?.lead?.(id,typeof activeSport!=='undefined'?activeSport:undefined)||window.SPOT_PHOTOS?.[id]||spotOf(id)?.photo))||null;}catch(_){return null;}};
  const pixels=id=>{const p=meta(id);return p&&p.src?((+p.width||0)*(+p.height||0)||1):0;};
  /* Le Poulpy de chaque sport : toujours le même personnage adulte que la couverture et l’image (casquette, sans cheveux).
     La pose « surfeur » en est un autre (mèche blonde, plus jeune) : le surf prend la pose neutre du voyageur. */
  const POSE=id=>/plongee|snorkeling/.test(id)?'plongeur':/paddle|kayak/.test(id)?'paddle':/kitesurf|windsurf/.test(id)?'kitesurfeur':'voyageur';
  const poulpy=(pose,cls)=>`<img class="${cls}" src="assets/poulpy/adulte/${pose}-320.webp" srcset="assets/poulpy/adulte/${pose}-320.webp 1x, assets/poulpy/adulte/${pose}-640.webp 2x" alt="" width="320" height="320" decoding="async">`;

  function read(now=Date.now()){
    const W=M.season(now);
    const S=M.stats({year:W.year,now,
      sessions:typeof sessions!=='undefined'?sessions:[],
      trips:window.OceanTrips?.list?.()||[],
      favs:typeof favs!=='undefined'?[...favs]:[],
      spots:typeof SPOTS!=='undefined'?SPOTS:[],
      table:window.OCEAN_SEASON_LEVELS||null});
    const list=M.cards(S);
    return {W,S,list,back:M.backdrops(S,list,{pixels})};
  }
  const bg=(id,eager)=>photo(id,960)?`<div class="oy-bg"><img src="${esc(photo(id,960))}"${srcset(id)} sizes="(max-width:759px) 100vw, 430px" alt="" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="${eager?'sync':'async'}"></div>`:'<div class="oy-bg oy-bg-plain"></div>';
  const PLAIN='<div class="oy-bg oy-bg-plain"></div>';
  /* Un chiffre : sa place est celle de la valeur finale (écrite dessous, invisible), rien ne bouge pendant le comptage ;
     le lecteur d’écran lit la valeur finale, jamais un nombre en cours de route. */
  const fig=(n,label)=>`<li class="oy-in"><b><i aria-hidden="true" translate="no">${nb(n)}</i><span data-count="${n}" aria-hidden="true" translate="no">${nb(n)}</span><span class="oy-sr">${nb(n)}</span></b><span>${esc(label)}</span></li>`;
  /* Les trois chiffres du carnet (cartes et image) : seulement ceux qui existent. */
  /* Un libellé seul (« sessions ») à partir de la phrase déjà traduite (« {0} sessions ») : le pluriel et le singulier
     sont ceux du reste de l’app, dans chaque langue. */
  const unit=k=>tr(k,'').trim();
  const CELLS=S=>[S.total?[S.total,unit(S.total>1?'{0} sessions':'{0} session')]:null,S.places.length?[S.places.length,tr(S.places.length>1?'spots':'spot')]:null,S.countries.length?[S.countries.length,S.countries.length>1?tr('pays'):tr('1 pays').replace(/^1\s*/,'')]:null,S.trips.length?[S.trips.length,unit(S.trips.length>1?'{0} voyages':'{0} voyage')]:null].filter(Boolean).slice(0,3);
  /* Le sport de l’année et le spot de l’année sont deux faits séparés : deux mentions, jamais une seule ligne. */
  const posterFacts=S=>[S.sports[0]?sportName(S.sports[0].id):'',S.topSpot?S.topSpot.name:''];
  const posterAlt=S=>tr('Mon année d’océan')+' '+S.year+' : '+[CELLS(S).map(([n,l])=>nb(n)+' '+l).join(', '),...posterFacts(S)].filter(Boolean).join('. ')+'.';
  /* Lecteur d’écran : seulement les mois où il y a eu des sessions, pas douze fois « zéro ». */
  const spokenMonths=months=>months.map((n,m)=>n?monthName(m)+' '+n:'').filter(Boolean).join(', ');
  const CARD={
    cover:(S,back)=>`${bg(back.cover,true)}<div class="oy-body">
      ${poulpy('fete','oy-poulpy')}
      <p class="oy-eyebrow oy-in" translate="no">${BRAND}</p>
      <p class="oy-year oy-in" translate="no">${S.year}</p>
      <h2 class="oy-title oy-in">${esc(tr('Ton année d’océan'))}</h2>
      <p class="oy-lead oy-in">${esc(S.total>1?tr('{0} sessions notées en {1}. Voici ce qu’elles racontent.',nb(S.total),S.year):S.total===1?tr('Une session notée en {0}, et tes voyages de l’année.',S.year):tr('Tes voyages de l’année, en quelques cartes.'))}</p>
      <p class="oy-hint oy-in">${esc(tr('Touche pour continuer'))}${ARROW}</p></div>`,
    numbers:(S,back)=>{
      const tiles=(back.mosaic||[]).slice(0,6),mosaic=tiles.length>=3,cells=CELLS(S),long=cells.some(([v])=>String(v).length>2);
      return `${mosaic?`<div class="oy-mosaic oy-n${tiles.length}" aria-hidden="true">${tiles.map((id,i)=>`<img src="${esc(photo(id,960))}"${srcset(id)} sizes="(max-width:759px) ${tiles.length%2&&!i?100:50}vw, ${tiles.length%2&&!i?430:215}px" alt="" decoding="async">`).join('')}</div>`:bg(back.numbers)}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton carnet {0}',S.year))}</p>
      <ul class="oy-figs${long?' oy-figs-s':''}">${cells.map(([n,l])=>fig(n,l)).join('')}</ul>
      <p class="oy-foot oy-parts oy-in">${[S.countries.slice(0,S.countries.length>4?3:4).map(c=>tr(c)).join(', ')+(S.countries.length>4?' +'+(S.countries.length-3):''),tr(S.days>1?'{0} jours à l’eau':'{0} jour à l’eau',nb(S.days))].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join(' · ')}</p>
      ${S.undated?`<p class="oy-foot oy-note oy-in">${esc(tr(S.undated>1?'{0} sessions plus anciennes, notées sans date complète, ne sont pas comptées.':'{0} session plus ancienne, notée sans date complète, n’est pas comptée.',nb(S.undated)))}</p>`:''}</div>`;},
    sport:S=>{
      const top=S.sports[0],shown=S.sports.slice(0,3),rest=S.total-shown.reduce((n,x)=>n+x.count,0),all=S.sports.length===1&&S.sportTotal===S.total,tie=S.sportTies.length>0;
      const rows=[...shown.map((x,i)=>({cls:'oy-s'+i,name:sportName(x.id),count:x.count})),...(rest>0?[{cls:'oy-s3',name:tr(S.sports.length>3?'Autres':'Sans sport noté'),count:rest}]:[])];
      return `${PLAIN}<div class="oy-body">
      ${poulpy(POSE(top.id),'oy-hero')}
      <p class="oy-eyebrow oy-in">${esc(tr(tie?'Un de tes sports de l’année':'Ton sport de l’année'))}</p>
      <h2 class="oy-big oy-in">${esc(sportName(top.id))}</h2>
      <p class="oy-lead oy-in">${esc(all?tr('Toutes tes sessions de l’année.'):tie?tr('{0} sur {1}, à égalité avec {2}.',sessionsTxt(top.count),nb(S.total),S.sportTies.map(sportName).join(', ')):tr('{0} sur {1}',sessionsTxt(top.count),nb(S.total)))}</p>
      ${rows.length>1?`<div class="oy-split oy-in" aria-hidden="true">${rows.map(x=>`<i class="${x.cls}" style="flex:${x.count}"></i>`).join('')}</div>
      <ul class="oy-legend oy-in">${rows.map(x=>`<li><i class="${x.cls}"></i><span>${esc(x.name)}</span><b translate="no">${nb(x.count)}</b></li>`).join('')}</ul>`:''}</div>`;},
    spot:(S,back)=>{
      const p=S.topSpot,tie=S.spotTies.length>0,days=p.dates.slice(0,6),more=p.dates.length-days.length;
      /* Pastilles en lignes équilibrées : 3 + 2 pour cinq, 4 + 3 pour sept, jamais une date seule à la ligne. */
      const pills=days.length+(more>0?1:0),cols=Math.ceil(pills/Math.ceil(pills/4));
      const named=S.spotTies.slice(0,3).join(', '),others=S.spotTies.length-3;
      return `${bg(back.spot)}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr(tie?'Un de tes spots de l’année':'Ton spot de l’année'))}</p>
      <h2 class="oy-big oy-in" translate="no">${esc(p.name)}</h2>
      <p class="oy-lead oy-in">${esc([p.country?tr(p.country):'',sessionsTxt(p.count)].filter(Boolean).join(' · '))}</p>
      <div class="oy-dots oy-in" role="img" aria-label="${esc(tr('Tes sessions ici, mois par mois')+' : '+spokenMonths(p.months))}">${p.months.map((n,m)=>`<span class="${n?'on':''}"><i translate="no">${n||''}</i><em translate="no">${esc(monthName(m,'narrow'))}</em></span>`).join('')}</div>
      <p class="oy-days oy-in" style="--c:${cols}">${days.map(t=>`<span translate="no">${esc(day(t))}</span>`).join('')}${more>0?`<span class="oy-more"><span aria-hidden="true" translate="no">+${more}</span><span class="oy-sr">${esc(tr(more>1?'et {0} autres sessions':'et {0} autre session',more))}</span></span>`:''}</p>
      ${tie?`<p class="oy-foot oy-tie oy-in">${esc(others>0?tr(others>1?'À égalité avec {0} et {1} autres.':'À égalité avec {0} et {1} autre.',named,others):tr('À égalité avec {0}.',named))}</p>`:''}
      ${p.id?`<button type="button" class="oy-link oy-in" data-oy="spot" data-id="${esc(p.id)}">${esc(tr('Revoir la fiche'))}${ARROW}</button>`:''}</div>`;},
    month:S=>{
      const max=S.bestCount,where=S.monthSpot;
      /* Le spot du mois ouvre sa fiche (flèche, comme les favoris) ; un spot hors catalogue reste une simple mention. */
      const inner=where?`${photo(where.id,480)?`<img src="${esc(photo(where.id,480))}" alt="" loading="lazy" decoding="async">`:''}<span>${esc(tr('Le plus souvent : {0}',where.name))}</span>`:'';
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton mois le plus actif'))}</p>
      <h2 class="oy-big oy-in">${esc(cap(monthName(S.bestMonth)))}</h2>
      <p class="oy-lead oy-in">${esc(tr('{0} ce mois-là.',sessionsTxt(S.bestCount)))}</p>
      ${!where?'':where.id?`<button type="button" class="oy-where oy-in" data-oy="spot" data-id="${esc(where.id)}">${inner}${ARROW}</button>`:`<p class="oy-where oy-in">${inner}</p>`}
      <div class="oy-months oy-in" role="img" aria-label="${esc(tr('Sessions par mois')+' : '+spokenMonths(S.months))}">${S.months.map((n,m)=>`<span class="${m===S.bestMonth?'best':n?'':'none'}" style="--d:${m}"><b translate="no">${n||''}</b><i style="--h:${n?Math.max(.1,n/max).toFixed(3):0}"></i><em translate="no">${esc(monthName(m,'narrow'))}</em></span>`).join('')}</div>
      <p class="oy-foot oy-in">${esc(S.activeMonths>1?tr('À l’eau {0} mois sur 12.',S.activeMonths):tr('À l’eau un mois sur 12.'))}</p></div>`;},
    trips:(S,back)=>{
      const shown=S.trips.slice(0,3),more=S.trips.length-shown.length;
      return `${bg(back.trips)}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Tes voyages'))}</p>
      <h2 class="oy-big oy-in">${esc(tr(S.trips.length>1?'{0} voyages':'{0} voyage',nb(S.trips.length)))}</h2>
      <ul>${shown.map(t=>`<li class="oy-in"><button type="button" data-oy="trip" data-id="${esc(t.id)}">${photo(t.spotId,480)?`<img src="${esc(photo(t.spotId,480))}" alt="" loading="lazy" decoding="async">`:''}<span><b translate="no">${esc(t.name)}</b><small>${esc([range(t.start,t.end),tr(t.steps>1?'{0} étapes':'{0} étape',t.steps),t.km&&!t.ongoing?nb(t.km)+' km':'',t.ongoing?tr('en cours'):''].filter(Boolean).join(' · '))}</small></span>${ARROW}</button></li>`).join('')}</ul>
      <p class="oy-foot oy-lines oy-in">${[more>0?tr(more>1?'et {0} autres voyages':'et {0} autre voyage',more):'',S.tripDays?tr(S.tripDays>1?'{0} jours de voyage':'{0} jour de voyage',nb(S.tripDays)):'',S.tripKm?tr('{0} km entre les étapes, à vol d’oiseau',nb(S.tripKm)):''].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join('')}</p></div>`;},
    next:(S,back)=>{
      const list=S.next.map(n=>({...n,spot:spotOf(n.id)})).filter(n=>n.spot),shown=list.slice(0,3),m=monthName(S.nextMonth);
      return `${bg(back.next)}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Et maintenant ?'))}</p>
      <h2 class="oy-big oy-in">${esc(cap(m))}</h2>
      <p class="oy-lead oy-in">${esc(list.length>1?tr('En {0}, {1} de tes favoris sont dans leur meilleure période.',m,list.length):tr('En {0}, un de tes favoris est dans sa meilleure période.',m))}</p>
      <div class="oy-nextlist">${shown.map(n=>`<button type="button" class="oy-in" data-oy="spot" data-id="${esc(n.id)}">${photo(n.id,480)?`<img src="${esc(photo(n.id,480))}" alt="" loading="lazy" decoding="async">`:''}<span><b translate="no">${esc(String(n.spot.name).split(' — ')[0])}</b><small>${esc([sportName(n.sport),n.spot.country?tr(n.spot.country):''].filter(Boolean).join(' · '))}</small></span>${ARROW}</button>`).join('')}</div>
      ${list.length>shown.length?`<p class="oy-foot oy-rest oy-in">${esc(tr(list.length-shown.length>1?'et {0} autres favoris':'et {0} autre favori',list.length-shown.length))}</p>`:''}</div>`;},
    share:S=>{
      const cells=CELLS(S);
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('À garder'))}</p>
      <h2 class="oy-title oy-in">${esc(tr('Ton année en une image'))}</h2>
      <div class="oy-poster oy-in"><div class="oy-poster-wait"><p class="oy-poster-year" translate="no">${S.year}</p><p class="oy-poster-title">${esc(tr('Mon année d’océan'))}</p>
        <dl>${cells.map(([n,l])=>`<div><dt translate="no">${nb(n)}</dt><dd>${esc(l)}</dd></div>`).join('')}</dl></div>
        <img alt="${esc(posterAlt(S))}" width="1080" height="1350" decoding="async" hidden></div>
      <p class="oy-sharehint oy-in">${esc(tr('L’image contient seulement ce que tu vois ici.'))}</p>
      <div class="oy-actions oy-in"><button type="button" class="oy-send" data-oy="share">${SHARE}${esc(tr('Partager mon année'))}</button><button type="button" class="oy-again" data-oy="again">${esc(tr('Recommencer'))}</button></div></div>`;}
  };

  /* ---------- Entrée dans l’onglet Voyages ---------- */
  function entryHtml(now){
    const {W,S,list,back}=read(now);
    if(!W.open||!list.length)return '';
    const id=back.cover,line=[S.total?sessionsTxt(S.total):'',S.places.length>1?tr('{0} spots',nb(S.places.length)):'',S.trips.length?tr(S.trips.length>1?'{0} voyages':'{0} voyage',nb(S.trips.length)):''].filter(Boolean).join(' · ');
    return `<button type="button" class="oy-entry" data-action="year" data-no-i18n translate="no">${photo(id,960)?`<img src="${esc(photo(id,960))}"${srcset(id)} sizes="(max-width:959px) 100vw, 640px" alt="" loading="lazy" decoding="async">`:''}
      <span class="oy-entry-tx"><small>${esc(tr('Ton année d’océan'))}</small><b>${S.year}</b><span>${esc(line)}</span></span>
      <span class="oy-entry-go">${esc(tr('Voir'))}${ARROW}</span></button>`;
  }

  /* ---------- Le lecteur ---------- */
  let dlg=null,state=null;
  /* Durée du glissement d’une carte (annee.css, oy-push) ; et la carte où l’on était à la dernière fermeture : rouvert dans
     le quart d’heure (retour d’une fiche, d’un voyage), le bilan reprend là. En mémoire seulement, rien n’est écrit. */
  const SLIDE=430,RESUME=15*60*1000;let left=null;
  /* Les chiffres comptent au moment où ils entrent (même décalage que leur apparition), jamais avant ; une seule boucle
     par chiffre, même si l’on quitte la carte et qu’on y revient aussitôt. Tout est posé en une seconde environ.
     Au retour en arrière (posed), la carte a déjà été vue : la valeur est écrite d’emblée. */
  function countUp(card,posed){
    card.querySelectorAll('[data-count]').forEach((el,k)=>{
      const to=+el.dataset.count,run=(el._oy=(el._oy||0)+1);
      if(posed||still()||!to){el.textContent=nb(to);return;}
      const wait=200+k*80,dur=Math.min(520,300+to*12);let t0=null;
      const tick=now=>{if(el._oy!==run)return;if(t0===null)t0=now+wait;const q=Math.max(0,Math.min(1,(now-t0)/dur)),e=1-Math.pow(1-q,3);el.textContent=nb(Math.round(to*e));if(q<1&&state&&card.classList.contains('on'))requestAnimationFrame(tick);else el.textContent=nb(to);};
      el.textContent=nb(0);requestAnimationFrame(tick);
    });
  }
  function show(i,dir=1){
    if(!state)return;
    const n=state.list.length;i=Math.max(0,Math.min(n-1,i));
    const cards=[...dlg.querySelectorAll('.oy-card')],bars=[...dlg.querySelectorAll('.oy-bars i')],same=i===state.i&&cards[i].classList.contains('on');
    /* La carte qu’on quitte reste dessous le temps que la nouvelle glisse par-dessus, puis s’efface. */
    const old=same?null:cards.find(c=>c.classList.contains('on')),first=state.i===-1;
    /* Tapotage rapide : si la carte qu’on quitte était encore en train de glisser, elle est posée d’un coup, entière et
       immobile (« snap »), et la suivante glisse par-dessus : jamais une carte qui repart de zéro. */
    const t=performance.now(),busy=!same&&!first&&t-(state.t||0)<SLIDE;
    if(!same)state.t=t;
    state.i=i;
    cards.forEach((c,k)=>{const on=k===i,was=c===old&&!still();c.classList.toggle('on',on);c.classList.toggle('first',on&&first);c.classList.toggle('was',was);c.classList.toggle('snap',was&&busy);c.classList.toggle('back',(on||was)&&dir<0);c.setAttribute('aria-hidden',on?'false':'true');c.inert=!on;});
    bars.forEach((b,k)=>{b.classList.toggle('done',k<i);b.classList.toggle('on',k===i);});
    /* Au bout du parcours le bouton reste là et garde le focus : il est seulement annoncé comme inactif. */
    dlg.querySelector('.oy-prev').setAttribute('aria-disabled',i===0?'true':'false');dlg.querySelector('.oy-next').setAttribute('aria-disabled',i===n-1?'true':'false');
    dlg.querySelector('.oy-stage').dataset.card=state.list[i];
    if(same)return;
    dlg.querySelector('.oy-live').textContent=tr('Carte {0} sur {1}',i+1,n)+' : '+(cards[i].getAttribute('aria-label')||'');
    countUp(cards[i],dir<0);
    /* Le focus ne se perd pas : s’il était dans la carte qu’on quitte (« Recommencer », un favori) ou nulle part, il va sur « Carte suivante ». */
    const f=document.activeElement;
    if(!first&&(!f||f===document.body||f===dlg||!dlg.contains(f)||f.closest('.oy-card:not(.on)')))dlg.querySelector('.oy-next').focus({preventScroll:true});
  }
  function close(){if(!dlg)return;try{dlg.close();}catch(_){}}
  /* Ce que dit chaque carte en une ligne, pour le lecteur d’écran : son titre et sa valeur. */
  const spoken=card=>[...card.querySelectorAll('.oy-eyebrow,.oy-year,h2,.oy-lead')].map(e=>e.textContent.trim()).concat([...card.querySelectorAll('.oy-figs li')].map(li=>li.querySelector('.oy-sr').textContent+' '+li.lastElementChild.textContent).join(', ')).filter(Boolean).join(' : ');
  function open(now){
    const R=read(now);if(!R.list.length)return false;
    if(!dlg){
      dlg=document.createElement('dialog');dlg.className='oy';dlg.setAttribute('data-no-i18n','');dlg.setAttribute('translate','no');
      document.body.appendChild(dlg);
      dlg.addEventListener('close',()=>{
        if(state?.url)URL.revokeObjectURL(state.url);
        /* L’image écrite pour la feuille de partage de l’iPhone ne reste pas sur l’appareil. */
        if(state?.file)try{window.Capacitor?.Plugins?.Filesystem?.deleteFile({path:state.file,directory:'CACHE'})?.catch?.(()=>{});}catch(_){}
        if(state&&state.i>=0)left={card:state.list[state.i],key:state.list.join(),at:Date.now()};
        state=null;dlg.innerHTML='';document.documentElement.classList.remove('oy-open');
      });
      /* Les boutons ronds se montrent au clavier, jamais au doigt : Safari et Chrome n’appliquent pas toujours la même règle à
         :focus-visible quand le focus est donné par le script (autofocus), alors c’est le dernier geste qui décide. */
      dlg.addEventListener('pointerdown',()=>dlg.classList.remove('oy-kbd'),true);
      dlg.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)dlg.classList.add('oy-kbd');},true);
      dlg.addEventListener('keydown',e=>{if(!state)return;if(e.key==='ArrowRight'){e.preventDefault();show(state.i+1,1);}if(e.key==='ArrowLeft'){e.preventDefault();show(state.i-1,-1);}});
      /* Glisser d’un doigt : 40 px suffisent ; le toucher simple reste aux deux zones de côté. */
      let x0=null,y0=0;
      dlg.addEventListener('pointerdown',e=>{x0=e.clientX;y0=e.clientY;});
      dlg.addEventListener('pointercancel',()=>{x0=null;});
      dlg.addEventListener('pointerup',e=>{if(x0===null||!state)return;const dx=e.clientX-x0,dy=e.clientY-y0;x0=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5){state.swiped=Date.now();show(state.i+(dx<0?1:-1),dx<0?1:-1);}});
      dlg.addEventListener('click',e=>{
        if(!state)return;
        if(e.target===dlg){close();return;}
        if(Date.now()-(state.swiped||0)<350)return;
        const b=e.target.closest('[data-oy]');
        /* Toucher la carte elle-même : le tiers gauche revient en arrière, le reste avance (comme une story).
           Sur la première carte il n’y a pas d’arrière : tout toucher avance, les mots « Touche pour continuer » compris.
           Jamais sur l’image à partager : on la touche pour la regarder, pas pour changer de carte. */
        if(!b){
          if(e.target.closest('a,button,input,.oy-poster'))return;
          const r=dlg.querySelector('.oy-stage').getBoundingClientRect();
          if(e.clientX<r.left||e.clientX>r.right)return;
          if(state.i>0&&e.clientX-r.left<r.width*.3)show(state.i-1,-1);else show(state.i+1,1);
          return;
        }
        const a=b.dataset.oy;
        if(a==='close')close();
        if(a==='prev')show(state.i-1,-1);
        if(a==='next')show(state.i+1,1);
        if(a==='again')show(0,-1);
        if(a==='spot'){const id=b.dataset.id;close();try{openSpot(id);}catch(_){}}
        if(a==='trip'){const id=b.dataset.id;close();try{window.OceanTrips.openTrip(id);}catch(_){}}
        if(a==='share')share(b);
      });
      dlg.addEventListener('animationend',e=>{if(e.target===dlg.querySelector('.oy-stage'))dlg.classList.remove('opening');if(e.target.classList?.contains('was'))e.target.classList.remove('was','back');
        /* Une carte posée d’un coup (« snap ») n’a pas d’animation à finir : elle s’efface quand la suivante est arrivée. */
        if(e.target.classList?.contains('oy-card')&&e.target.classList.contains('on'))dlg.querySelectorAll('.oy-card.snap').forEach(c=>c.classList.remove('was','back','snap'));});
    }
    dlg.classList.toggle('oy-kbd',lastKbd);
    state={...R,i:-1};
    dlg.setAttribute('aria-label',tr('Ton année d’océan {0}',R.S.year));
    /* Les deux boutons de navigation précèdent les cartes : après « Carte suivante », la lecture continue dans la carte. */
    dlg.innerHTML=`<button type="button" class="oy-prev" data-oy="prev" aria-label="${esc(tr('Carte précédente'))}">${ARROW}</button><button type="button" class="oy-next" data-oy="next" aria-label="${esc(tr('Carte suivante'))}" autofocus>${ARROW}</button>
      <div class="oy-stage">
      <div class="oy-top"><div class="oy-bars" aria-hidden="true">${R.list.map(()=>'<i><b></b></i>').join('')}</div><button type="button" class="oy-close" data-oy="close" aria-label="${esc(tr('Fermer'))}">${X}</button></div>
      <div class="oy-cards">${R.list.map(id=>`<section class="oy-card oy-c-${id}" data-card="${id}" role="group">${CARD[id](R.S,R.back)}</section>`).join('')}</div>
      <p class="oy-live" aria-live="polite"></p></div>`;
    dlg.querySelectorAll('.oy-card').forEach(c=>c.setAttribute('aria-label',spoken(c)));
    document.documentElement.classList.add('oy-open');
    /* À l’ouverture, la première carte arrive d’un bloc avec la barre du haut : pas de fondu depuis le vide. */
    dlg.classList.toggle('opening',!still());
    if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
    /* Fermé sur la dernière carte, le bilan a été vu en entier : il repart du début. */
    const at=left&&left.key===R.list.join()&&Date.now()-left.at<RESUME&&R.list.indexOf(left.card)<R.list.length-1?R.list.indexOf(left.card):0;
    show(Math.max(0,at));
    /* L’aperçu de la dernière carte est l’image elle-même : ce qu’on voit est ce qu’on envoie. */
    const mine=state;
    poster(R).then(blob=>{
      if(!blob||state!==mine)return;
      const img=dlg.querySelector('.oy-poster img');if(!img)return;
      mine.url=URL.createObjectURL(blob);
      img.onload=()=>{img.parentNode.classList.add('ready');img.previousElementSibling?.setAttribute('aria-hidden','true');};
      img.hidden=false;img.src=mine.url;
    }).catch(()=>{});
    return true;
  }

  /* ---------- Image à partager (1080 × 1350) ----------
     Même dessin que les cartes : la photo en haut, sans agrandissement (elle reste nette), la feuille crème en bas, Poulpy sur le bord.
     La photo quitte l’app : son auteur et sa licence sont écrits dessus.
     Préparée dès l’ouverture : elle sert d’aperçu, et au toucher de « Partager » la feuille de partage part tout de suite (iOS exige un geste récent). */
  let posterJob=null,posterKey='';
  const load=src=>new Promise((res,rej)=>{const im=new Image();im.decoding='async';im.onload=()=>res(im);im.onerror=rej;im.src=src;});
  const sheet=(c,x,y,w,h,r)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill();};
  const font=(weight,px,family)=>weight+' '+px+'px '+family;
  const fit=(c,t,max)=>{t=String(t);if(c.measureText(t).width<=max)return t;while(t.length>1&&c.measureText(t+'…').width>max)t=t.slice(0,-1);return t.trimEnd()+'…';};
  /* Coupe un texte en lignes, aux espaces ; au-delà du nombre de lignes voulu, le reste va sur la dernière (à resserrer ou couper ensuite). */
  const wrap=(c,t,max,lines)=>{const out=[''];for(const w of String(t).split(/\s+/)){const k=out.length-1,next=out[k]?out[k]+' '+w:w;if(!out[k]||c.measureText(next).width<=max||out.length>=lines)out[k]=next;else out.push(w);}return out;};
  /* Repère de lieu : une goutte renversée, dessinée (pas de fichier à charger). */
  const pin=(c,x,y,s)=>{c.beginPath();c.arc(x+s/2,y+s*.4,s*.36,Math.PI*.85,Math.PI*.15);c.lineTo(x+s/2,y+s);c.closePath();c.fill();};
  function poster(R){
    const key=JSON.stringify([R.S.year,CELLS(R.S),posterFacts(R.S),R.back.share,window.OB_I18N?.lang,document.documentElement.dataset.act]);
    if(posterJob&&key===posterKey)return posterJob;
    posterKey=key;
    posterJob=(async()=>{
      const S=R.S,W=1080,H=1350,L=76,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
      const css=getComputedStyle(document.body),v=n=>css.getPropertyValue(n).trim();
      const main=v('--t-main'),deep=v('--t-deep')||main,acc=v('--t-acc'),cream=v('--t-cream'),ink=v('--t-ink'),ink2=v('--t-ink2'),rule=v('--t-line'),on=v('--t-on-main'),scrim=v('--t-scrim');
      const IMPACT=v('--impact'),BODY=v('--body');
      try{await Promise.all([document.fonts.load(font(800,200,IMPACT)),document.fonts.load(font(600,40,BODY)),document.fonts.load(font(800,40,BODY))]);}catch(_){}
      const get=src=>src?load(src).catch(()=>null):Promise.resolve(null);
      const [im,mascot,ico]=await Promise.all([get(photo(R.back.share,960)),get('assets/poulpy/adulte/fete-640.webp'),get(S.sports[0]?'assets/pictos/sports/'+S.sports[0].id+'.webp':'')]);
      /* Le spot de l’année : une ligne si elle tient, sinon deux, sinon deux en corps réduit ; coupé seulement après cela.
         La feuille crème monte d’autant : la photo cède la place, le texte n’est jamais serré. */
      const [sport,spot]=posterFacts(S),TX=L+76,spotW=W-L-TX;
      let spotPx=40,spotLines=[];
      if(spot)for(const px of [40,40,34]){spotPx=px;c.font=font(700,px,BODY);spotLines=wrap(c,spot,spotW,spotLines.length?2:1);if(spotLines.every(t=>c.measureText(t).width<=spotW))break;}
      spotLines=spotLines.map(t=>fit(c,t,spotW));
      /* Lignes du bas : la première porte le sport (s’il y en a un) et l’adresse du site, le spot vient dessous ; la marge du
         bas reste d’au moins 54 px. */
      const rows=1+spotLines.length,TOP=[570,528,484][rows-1];
      c.fillStyle=deep;c.fillRect(0,0,W,H);
      if(im){
        const ph=TOP+64,k=Math.max(W/im.naturalWidth,ph/im.naturalHeight),w=im.naturalWidth*k,h=im.naturalHeight*k;c.drawImage(im,(W-w)/2,(ph-h)/2,w,h);
        /* Crédit de la photo, en haut à gauche, sur un voile léger. */
        const m=meta(R.back.share),credit=m&&m.author?tr('Photo : {0}',[m.author,m.license].filter(Boolean).join(' · ')):'';
        if(credit){const g=c.createLinearGradient(0,0,0,120);g.addColorStop(0,scrim);g.addColorStop(1,'transparent');c.globalAlpha=.5;c.fillStyle=g;c.fillRect(0,0,W,120);c.globalAlpha=.94;c.fillStyle=on;c.font=font(600,26,BODY);c.textBaseline='alphabetic';c.fillText(fit(c,credit,W-80),L-36,54);c.globalAlpha=1;}
      }
      c.fillStyle=cream;sheet(c,0,TOP,W,H-TOP+120,64);
      if(mascot){
        /* Ombre de contact sous Poulpy, comme sur la couverture : il est posé sur la feuille, pas collé. */
        const mx=W-22-340,my=TOP-128,MS=340,g=c.createRadialGradient(0,0,0,0,0,150);g.addColorStop(0,scrim);g.addColorStop(1,'transparent');
        c.save();c.translate(mx+MS/2,my+MS*.937);c.scale(MS/380,.2*MS/380);c.globalAlpha=.26;c.fillStyle=g;c.beginPath();c.arc(0,0,150,0,Math.PI*2);c.fill();c.restore();
        c.drawImage(mascot,mx,my,MS,MS);
      }
      c.textBaseline='alphabetic';
      c.fillStyle=acc;sheet(c,L,TOP+66,56,10,5);
      c.fillStyle=main;c.font=font(800,32,BODY);try{c.letterSpacing='5px';}catch(_){}c.fillText(BRAND.toUpperCase(),L+76,TOP+83);try{c.letterSpacing='0px';}catch(_){}
      c.font=font(800,270,IMPACT);c.fillText(String(S.year),L-6,TOP+308);
      {const title=tr('Mon année d’océan').toUpperCase();let px=92;c.font=font(800,px,IMPACT);while(px>56&&c.measureText(title).width>W-2*L){px-=4;c.font=font(800,px,IMPACT);}c.fillText(title,L,TOP+402);}
      c.fillStyle=rule;c.fillRect(L,TOP+442,W-2*L,3);
      const cells=CELLS(S),col=(W-2*L)/3;
      cells.forEach(([n,l],i)=>{const x=L+i*col;c.fillStyle=main;c.font=font(800,124,IMPACT);c.fillText(nb(n),x,TOP+568);c.fillStyle=ink2;c.font=font(600,44,BODY);c.fillText(fit(c,l,col-14),x,TOP+622);});
      /* Deux mentions distinctes : le picto du sport et son nom ; un repère de lieu et le nom du spot. L’adresse du site à droite de la première. */
      let y=TOP+696;
      c.textAlign='right';c.fillStyle=main;c.font=font(700,40,BODY);c.fillText(SITE,W-L,y);const site=c.measureText(SITE).width;c.textAlign='left';
      if(sport){const x=ico?TX:L;if(ico)c.drawImage(ico,L,y-45,60,60);c.fillStyle=ink;c.font=font(700,40,BODY);c.fillText(fit(c,sport,W-L-site-40-x),x,y);y+=60;}
      if(spotLines.length){
        if(!sport)y+=60;
        c.fillStyle=main;pin(c,L+9,y-37,42);c.fillStyle=cream;c.beginPath();c.arc(L+30,y-20,6,0,Math.PI*2);c.fill();
        c.fillStyle=ink;c.font=font(700,spotPx,BODY);spotLines.forEach((t,i)=>c.fillText(t,TX,y+i*(spotPx+8)));}
      return new Promise(res=>cv.toBlob(res,'image/jpeg',.92));
    })();
    posterJob.catch(()=>{posterJob=null;});
    return posterJob;
  }
  const say=m=>{try{toast(m);}catch(_){}};
  const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob);});
  async function share(btn){
    if(!state)return;
    const mine=state,year=state.S.year,name='ocean-buddy-'+year+'.jpg',text=tr('Mon année d’océan {0}',year)+' · '+SITE;
    btn.disabled=true;
    try{
      const blob=await poster(state);if(!blob)throw Error('image');
      const Cap=window.Capacitor,P=Cap?.Plugins;
      if(Cap?.isNativePlatform?.()&&P?.Share&&P?.Filesystem){
        const f=await P.Filesystem.writeFile({path:name,data:await b64(blob),directory:'CACHE'});mine.file=name;
        await P.Share.share({title:BRAND,text,files:[f.uri],dialogTitle:tr('Partager mon année')});
      }else{
        const file=typeof File==='function'?new File([blob],name,{type:'image/jpeg'}):null;
        if(file&&navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:BRAND,text});
        else{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);say(tr('Image enregistrée.'));}
      }
    }catch(err){if(err?.name!=='AbortError')say(tr('Partage impossible sur cet appareil.'));}
    btn.disabled=false;
  }
  window.OceanYear={read,entryHtml,open,close,poster:()=>state?poster(state):null};
})();
