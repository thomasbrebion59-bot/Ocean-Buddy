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
  /* Souris ou pavé tactile : on clique, on ne touche pas. */
  const fine=()=>!!(window.matchMedia&&matchMedia('(pointer:fine)').matches);
  const day=ts=>new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short'}).format(new Date(ts));
  const sessionsTxt=n=>tr(n>1?'{0} sessions':'{0} session',nb(n));
  const range=(a,b)=>{const f=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short',timeZone:'UTC'}),x=new Date(a+'T12:00:00Z'),y=new Date(b+'T12:00:00Z');try{return f.formatRange(x,y);}catch(_){return f.format(x)+' – '+f.format(y);}};
  const X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ARROW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const SHARE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>';
  const SAVE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M8 11l4 4 4-4M5 19h14"/></svg>';
  /* L’appareil sait-il envoyer un fichier par la feuille de partage ? Sinon le bouton dit ce qu’il fait : il enregistre l’image. */
  const canFiles=()=>{try{const Cap=window.Capacitor;if(Cap?.isNativePlatform?.()&&Cap.Plugins?.Share&&Cap.Plugins?.Filesystem)return true;return typeof File==='function'&&!!navigator.share&&!!navigator.canShare?.({files:[new File([''],'x.jpg',{type:'image/jpeg'})]});}catch(_){return false;}};

  const BRAND='Ocean Buddy',SITE='oceanbuddy.app';
  /* La photo d’un spot avec son crédit (auteur, licence) et sa taille : même choix que le reste de l’app. */
  const meta=id=>{try{return (id&&(window.OceanPhotos?.lead?.(id,typeof activeSport!=='undefined'?activeSport:undefined)||window.SPOT_PHOTOS?.[id]||spotOf(id)?.photo))||null;}catch(_){return null;}};
  const pixels=id=>{const p=meta(id);return p&&p.src?((+p.width||0)*(+p.height||0)||1):0;};
  /* Le sport de l’année se dit par son picto, en grand : posé sur un disque crème (le jaune des planches et des voiles
     se perdrait sur le jaune de la carte), entouré de deux ondes. Poulpy reste sur la couverture et l’image. */
  const medal=id=>`<div class="oy-medal" aria-hidden="true"><i></i><i></i><img src="assets/pictos/sports/${esc(id)}.webp" alt="" width="256" height="256" decoding="async"></div>`;
  /* Grand titre : un nom long (au-delà de 16 signes) prend un corps plus petit ; s’il passe à la ligne, l’interlignage
     s’ouvre (fitTitles, à l’ouverture) pour que les accents ne touchent pas la ligne du dessus. */
  const big=t=>'oy-big'+(String(t).length>16?' oy-big-l':'');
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
      <p class="oy-hint oy-in">${esc(tr(fine()?'Continuer':'Touche pour continuer'))}${ARROW}</p></div>`,
    numbers:(S,back)=>{
      const tiles=(back.mosaic||[]).slice(0,6),mosaic=tiles.length>=3,cells=CELLS(S),long=cells.some(([v])=>String(v).length>2);
      return `${mosaic?`<div class="oy-mosaic oy-n${tiles.length}" aria-hidden="true">${tiles.map((id,i)=>`<img src="${esc(photo(id,960))}"${srcset(id)} sizes="(max-width:759px) ${tiles.length%2&&!i?100:50}vw, ${tiles.length%2&&!i?430:215}px" alt="" decoding="async">`).join('')}</div>`:bg(back.numbers)}<div class="oy-body">
      <h2 class="oy-eyebrow oy-in">${esc(tr('Ton carnet {0}',S.year))}</h2>
      <ul class="oy-figs${long?' oy-figs-s':''}">${cells.map(([n,l])=>fig(n,l)).join('')}</ul>
      <p class="oy-foot oy-parts oy-in">${[S.countries.slice(0,S.countries.length>4?3:4).map(c=>tr(c)).join(', ')+(S.countries.length>4?' +'+(S.countries.length-3):''),tr(S.days>1?'{0} jours à l’eau':'{0} jour à l’eau',nb(S.days))].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join(' · ')}</p>
      ${S.undated?`<p class="oy-foot oy-note oy-in">${esc(tr(S.undated>1?'{0} sessions plus anciennes, notées sans date complète, ne sont pas comptées.':'{0} session plus ancienne, notée sans date complète, n’est pas comptée.',nb(S.undated)))}</p>`:''}</div>`;},
    sport:S=>{
      const top=S.sports[0],shown=S.sports.slice(0,3),all=S.sports.length===1&&S.sportTotal===S.total,tie=S.sportTies.length>0;
      /* Les sports au-delà du troisième, et les sessions notées sans sport : deux lignes, jamais un « Autres » qui mélange. */
      const more=S.sportTotal-shown.reduce((n,x)=>n+x.count,0),none=S.total-S.sportTotal;
      const rows=[...shown.map((x,i)=>({cls:'oy-s'+i,name:sportName(x.id),count:x.count})),...(more>0?[{cls:'oy-s3',name:tr('Autres sports'),count:more}]:[]),...(none>0?[{cls:'oy-s4',name:tr('Sans sport noté'),count:none}]:[])];
      return `${PLAIN}<div class="oy-body">
      ${medal(top.id)}
      <p class="oy-eyebrow oy-in">${esc(tr(tie?'Un de tes sports de l’année':'Ton sport de l’année'))}</p>
      <h2 class="${big(sportName(top.id))} oy-in">${esc(sportName(top.id))}</h2>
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
      <h2 class="${big(p.name)} oy-in" translate="no">${esc(p.name)}</h2>
      <p class="oy-lead oy-in">${esc([p.country?tr(p.country):'',sessionsTxt(p.count)].filter(Boolean).join(' · '))}</p>
      <div class="oy-dots oy-in" role="img" aria-label="${esc(tr('Tes sessions ici, mois par mois')+' : '+spokenMonths(p.months))}">${p.months.map((n,m)=>`<span class="${n?'on':''}"><i translate="no">${n||''}</i><em translate="no">${esc(monthName(m,'narrow'))}</em></span>`).join('')}</div>
      <p class="oy-days oy-in" style="--c:${cols}">${days.map(t=>`<span translate="no">${esc(day(t))}</span>`).join('')}${more>0?`<span class="oy-more"><span aria-hidden="true" translate="no">+${more}</span><span class="oy-sr">${esc(tr(more>1?'et {0} autres sessions':'et {0} autre session',more))}</span></span>`:''}</p>
      ${tie?`<p class="oy-foot oy-tie oy-in">${esc(others>0?tr(others>1?'À égalité avec {0} et {1} autres.':'À égalité avec {0} et {1} autre.',named,others):tr('À égalité avec {0}.',named))}</p>`:''}
      ${p.id?`<button type="button" class="oy-link oy-in" data-oy="spot" data-id="${esc(p.id)}">${esc(tr('Revoir la fiche'))}${ARROW}</button>`:''}</div>`;},
    month:(S,back)=>{
      const max=S.bestCount,where=S.monthSpot;
      /* Le spot du mois ouvre sa fiche (flèche, comme les favoris) ; un spot hors catalogue reste une simple mention.
         Sa vignette seulement si la carte d’à côté ne montre pas déjà cette photo (back.month, annee-model.js). */
      const inner=where?`${back.month&&photo(back.month,480)?`<img src="${esc(photo(back.month,480))}" alt="" loading="lazy" decoding="async">`:''}<span>${esc(tr('Le plus souvent : {0}',where.name))}</span>`:'';
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton mois le plus actif'))}</p>
      <h2 class="${big(monthName(S.bestMonth))} oy-in">${esc(cap(monthName(S.bestMonth)))}</h2>
      <p class="oy-lead oy-in">${esc(tr('{0} ce mois-là.',sessionsTxt(S.bestCount)))}</p>
      ${!where?'':where.id?`<button type="button" class="oy-where oy-in" data-oy="spot" data-id="${esc(where.id)}">${inner}${ARROW}</button>`:`<p class="oy-where oy-in">${inner}</p>`}
      <div class="oy-months" role="img" aria-label="${esc(tr('Sessions par mois')+' : '+spokenMonths(S.months))}">${S.months.map((n,m)=>`<span class="${m===S.bestMonth?'best':n?'':'none'}" style="--d:${m}"><b translate="no">${n||''}</b><i style="--h:${n?Math.max(.1,n/max).toFixed(3):0}"></i><em translate="no">${esc(monthName(m,'narrow'))}</em></span>`).join('')}</div>
      <p class="oy-foot oy-in">${esc(S.activeMonths>1?tr('À l’eau {0} mois sur 12.',S.activeMonths):tr('À l’eau un mois sur 12.'))}</p></div>`;},
    trips:(S,back)=>{
      const shown=S.trips.slice(0,3),more=S.trips.length-shown.length,thumb=t=>back.thumbs?back.thumbs[t.id]:t.spotId;
      const title=tr(S.trips.length>1?'{0} voyages':'{0} voyage',nb(S.trips.length));
      /* La vignette d’un voyage est une de ses étapes, jamais la grande photo du haut (annee-model.js). */
      return `${bg(back.trips)}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Tes voyages'))}</p>
      <h2 class="${big(title)} oy-in">${esc(title)}</h2>
      <ul>${shown.map(t=>`<li class="oy-in"><button type="button" data-oy="trip" data-id="${esc(t.id)}">${photo(thumb(t),480)?`<img src="${esc(photo(thumb(t),480))}" alt="" loading="lazy" decoding="async">`:''}<span><b translate="no">${esc(t.name)}</b><small>${esc([range(t.start,t.end),tr(t.steps>1?'{0} étapes':'{0} étape',t.steps),t.km&&!t.ongoing?nb(t.km)+' km':'',t.ongoing?tr('en cours'):''].filter(Boolean).join(' · '))}</small></span>${ARROW}</button></li>`).join('')}</ul>
      ${more>0?`<button type="button" class="oy-more-link oy-in" data-oy="alltrips">${esc(tr(more>1?'et {0} autres voyages':'et {0} autre voyage',more))}${ARROW}</button>`:''}
      <p class="oy-foot oy-lines oy-in">${[S.tripDays?tr(S.tripDays>1?'{0} jours de voyage':'{0} jour de voyage',nb(S.tripDays)):'',S.tripKm?tr('{0} km entre les étapes, à vol d’oiseau',nb(S.tripKm)):''].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join('')}</p></div>`;},
    next:(S,back)=>{
      /* Pas la même forme que la carte des voyages, juste avant : fond pétrole, le mois en jaune, les favoris en tuiles photo
         (dans l’ordre de back.next : une photo vue sur la carte d’à côté passe après). */
      const order=back.next||S.next.map(n=>n.id),list=order.map(id=>S.next.find(n=>n.id===id)).filter(Boolean).map(n=>({...n,spot:spotOf(n.id)})).filter(n=>n.spot),shown=list.slice(0,3),m=monthName(S.nextMonth),rest=list.length-shown.length;
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Et maintenant ?'))}</p>
      <h2 class="${big(m)} oy-in">${esc(cap(m))}</h2>
      <p class="oy-lead oy-in">${esc(list.length>1?tr('En {0}, {1} de tes favoris sont dans leur meilleure période.',m,list.length):tr('En {0}, un de tes favoris est dans sa meilleure période.',m))}</p>
      <div class="oy-tiles oy-n${shown.length} oy-in">${shown.map(n=>`<button type="button" data-oy="spot" data-id="${esc(n.id)}">${photo(n.id,960)?`<img src="${esc(photo(n.id,960))}"${srcset(n.id)} sizes="(max-width:759px) 100vw, 430px" alt="" loading="lazy" decoding="async">`:''}<span><b translate="no">${esc(String(n.spot.name).split(' — ')[0])}</b><small>${esc([sportName(n.sport),n.spot.country?tr(n.spot.country):''].filter(Boolean).join(' · '))}</small></span>${ARROW}</button>`).join('')}</div>
      ${rest>0?`<button type="button" class="oy-more-link oy-in" data-oy="favs">${esc(tr(rest>1?'et {0} autres favoris':'et {0} autre favori',rest))}${ARROW}</button>`:''}</div>`;},
    share:S=>{
      const cells=CELLS(S),send=canFiles()?[SHARE,tr('Partager mon année')]:[SAVE,tr('Enregistrer l’image')];
      /* L’aperçu s’ouvre en grand au toucher (le bouton transparent posé dessus) ; son texte de remplacement reste lu. */
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('À garder'))}</p>
      <h2 class="oy-title oy-in">${esc(tr('Ton année en une image'))}</h2>
      <div class="oy-poster oy-in"><div class="oy-poster-wait"><p class="oy-poster-year" translate="no">${S.year}</p><p class="oy-poster-title">${esc(tr('Mon année d’océan'))}</p>
        <dl>${cells.map(([n,l])=>`<div><dt translate="no">${nb(n)}</dt><dd>${esc(l)}</dd></div>`).join('')}</dl></div>
        <img alt="${esc(posterAlt(S))}" width="1080" height="1350" decoding="async" hidden><button type="button" class="oy-zoom" data-oy="zoom" aria-label="${esc(tr('Voir l’image en grand'))}" disabled></button></div>
      <p class="oy-sharehint oy-in">${esc(tr('L’image contient seulement ce que tu vois ici.'))}</p>
      <div class="oy-actions oy-in"><button type="button" class="oy-send" data-oy="share">${send[0]}${esc(send[1])}</button><button type="button" class="oy-again" data-oy="again">${esc(tr('Recommencer'))}</button></div></div>`;}
  };

  /* ---------- Entrée dans l’onglet Voyages ---------- */
  function entryHtml(now){
    const {W,S,list,back}=read(now);
    if(!W.open||!list.length)return '';
    comeBack();
    const id=back.cover,line=[S.total?sessionsTxt(S.total):'',S.places.length>1?tr('{0} spots',nb(S.places.length)):'',S.trips.length?tr(S.trips.length>1?'{0} voyages':'{0} voyage',nb(S.trips.length)):''].filter(Boolean).join(' · ');
    return `<button type="button" class="oy-entry" data-action="year" data-no-i18n translate="no">${photo(id,960)?`<img src="${esc(photo(id,960))}"${srcset(id)} sizes="(max-width:959px) 100vw, 640px" alt="" loading="lazy" decoding="async">`:''}
      <span class="oy-entry-tx"><small>${esc(tr('Ton année d’océan'))}</small><b>${S.year}</b><span>${esc(line)}</span></span>
      <span class="oy-entry-go">${esc(tr('Voir'))}${ARROW}</span></button>`;
  }

  /* ---------- Le lecteur ---------- */
  let dlg=null,state=null;
  /* La carte où l’on était à la dernière fermeture : rouvert dans le quart d’heure, le bilan reprend là. En mémoire
     seulement, rien n’est écrit. */
  const RESUME=15*60*1000;let left=null;
  /* Sortie vers une fiche, un voyage ou les favoris : au retour sur la liste des voyages (le Retour de la fiche, celui du
     voyage ou « Mes voyages »), le bilan se rouvre seul sur la même carte. Toute autre navigation l’oublie. */
  let away=null;
  const navAt=()=>{try{const n=window.OceanNavigation?.index?.();return Number.isInteger(n)?n:null;}catch(_){return null;}};
  const leave=kind=>{away={kind,idx:navAt(),at:Date.now()};};
  function comeBack(){
    if(!away)return;
    const a=away,n=navAt();away=null;
    /* Retour arrière : l’entrée d’avant la sortie. « Mes voyages » depuis le voyage : la liste est dessinée avant que
       l’entrée suivante soit écrite (navigation.js), on est encore sur celle du voyage. */
    if(Date.now()-a.at<RESUME&&(a.idx===null||n===a.idx||a.kind==='trip'&&n===a.idx+1))setTimeout(()=>{if(!dlg||!dlg.open)open();},0);
  }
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
  /* Le nom de chaque carte est son surtitre (le titre sur la couverture) : c’est aussi là que va le focus. */
  const head=c=>c.dataset.card==='cover'?c.querySelector('h2'):c.querySelector('.oy-eyebrow');
  /* Où une carte se trouve à l’écran en ce moment (glissement en cours, doigt posé) : décalage en px, opacité. */
  const pose=c=>{const cs=getComputedStyle(c);let x=0;try{if(cs.transform&&cs.transform!=='none')x=new DOMMatrixReadOnly(cs.transform).m41;}catch(_){}return {x:x+(parseFloat(cs.translate)||0),o:+cs.opacity||1};};
  const DRAGGED=['--from','--wfrom','--wop','translate','opacity','animation-duration','transition'];
  const clean=c=>DRAGGED.forEach(p=>c.style.removeProperty(p));
  /* drag : la carte a été amenée au doigt ; elle finit son chemin avec la même courbe, dans le temps qui reste. */
  function show(i,dir=1,drag){
    if(!state)return;
    const n=state.list.length;i=Math.max(0,Math.min(n-1,i));
    const cards=[...dlg.querySelectorAll('.oy-card')],bars=[...dlg.querySelectorAll('.oy-bars i')],same=i===state.i&&cards[i].classList.contains('on');
    /* La carte qu’on quitte reste dessous le temps que la nouvelle glisse par-dessus, recule et s’assombrit, puis s’efface. */
    const old=same?null:cards.find(c=>c.classList.contains('on')),first=state.i===-1,moving=!same&&!first&&!still();
    /* Tapotage rapide, geste au doigt : chaque carte repart d’où elle est à l’écran, jamais de sa place de départ. La carte
       quittée en plein glissement continue son chemin et s’assombrit ; une carte rappelée revient de là où elle était. */
    const seen=c=>c===old||c.classList.contains('was')||c.classList.contains('drag');
    const at=new Map(moving?cards.filter(seen).map(c=>[c,pose(c)]):[]);
    state.i=i;
    cards.forEach((c,k)=>{
      const on=k===i,isOld=moving&&c===old,fading=moving&&!on&&!isOld&&c.classList.contains('was');
      /* Une carte qui finit de s’effacer garde son mouvement tel quel (ses repères compris), juste en dessous. */
      if(!same&&!fading)clean(c);
      c.classList.toggle('on',on);c.classList.toggle('first',on&&first);c.classList.remove('drag');
      if(on){c.classList.remove('was','gone');c.classList.toggle('back',dir<0);const p=at.get(c);if(p)c.style.setProperty('--from',p.x.toFixed(1)+'px');}
      else if(isOld){c.classList.add('was');c.classList.remove('gone');c.classList.toggle('back',dir<0);const p=at.get(c);c.style.setProperty('--wfrom',p.x.toFixed(1)+'px');c.style.setProperty('--wop',p.o.toFixed(3));}
      else if(fading)c.classList.add('gone');
      else c.classList.remove('was','gone','back');
      if(drag&&(on||isOld))c.style.animationDuration=drag.dur+'ms';
      c.setAttribute('aria-hidden',on?'false':'true');c.inert=!on;
    });
    bars.forEach((b,k)=>{b.classList.toggle('done',k<i);b.classList.toggle('on',k===i);});
    /* Au bout du parcours le bouton reste là et garde le focus : il est seulement annoncé comme inactif. */
    dlg.querySelector('.oy-prev').setAttribute('aria-disabled',i===0?'true':'false');dlg.querySelector('.oy-next').setAttribute('aria-disabled',i===n-1?'true':'false');
    dlg.querySelector('.oy-stage').dataset.card=state.list[i];
    if(same)return;
    countUp(cards[i],dir<0);
    /* Le focus ne se perd pas : s’il était dans la carte qu’on quitte ou nulle part, il va au clavier sur « Carte suivante »,
       sinon (doigt, lecteur d’écran) sur le surtitre de la nouvelle carte. L’annonce dit alors seulement où l’on est ;
       sinon elle ajoute le surtitre. Jamais trois fois la même chose. */
    const f=document.activeElement,kbd=dlg.classList.contains('oy-kbd'),lost=!f||f===document.body||f===dlg||!dlg.contains(f)||!!f.closest('.oy-card:not(.on)');
    const h=head(cards[i]),toHead=lost&&!kbd&&!!h;
    if(lost&&!first)(toHead?h:dlg.querySelector('.oy-next')).focus({preventScroll:true});
    dlg.querySelector('.oy-live').textContent=tr('Carte {0} sur {1}',i+1,n)+(toHead||first?'':', '+(h?h.textContent.trim():''));
  }
  /* Fermeture : un fondu court (oy-shut), puis la fermeture du dialogue ; tout de suite en mouvement réduit. after : ce qui
     suit (ouvrir une fiche, un voyage), une fois le bilan fermé et le focus rendu. */
  let closing=0,afterClose=null;
  function shut(){
    clearTimeout(closing);closing=0;
    if(dlg){dlg.classList.remove('closing');if(dlg.open)try{dlg.close();}catch(_){}}
    const f=afterClose;afterClose=null;if(f)try{f();}catch(_){}
  }
  function close(after){
    if(after)afterClose=after;
    if(!dlg||!dlg.open){shut();return;}
    if(closing)return;
    if(still()){shut();return;}
    dlg.classList.add('closing');closing=setTimeout(shut,260);
  }
  /* L’image à partager, en grand (toucher l’aperçu) ; le même toucher, ou Échap, la referme. */
  const zoomed=()=>!!dlg&&!!dlg.querySelector('.oy-view:not([hidden])');
  function zoom(on){
    const v=dlg.querySelector('.oy-view');if(!v||!state)return;
    if(on){if(!state.url)return;v.querySelector('img').src=state.url;v.hidden=false;v.querySelector('button').focus({preventScroll:true});}
    else{v.hidden=true;dlg.querySelector('.oy-zoom')?.focus({preventScroll:true});}
  }
  /* Grands titres qui passent à la ligne : interlignage ouvert. Feuilles qui débordent (petit écran, police agrandie) :
     elles défilent au doigt ; les autres laissent le geste au bilan (glisser vers le bas ferme). */
  function measure(){
    if(!dlg||!dlg.open)return;
    dlg.querySelectorAll('.oy-big').forEach(h=>{h.classList.remove('oy-wrap');if(h.offsetHeight>(parseFloat(getComputedStyle(h).fontSize)||1)*1.3)h.classList.add('oy-wrap');});
    dlg.querySelectorAll('.oy-body').forEach(b=>b.classList.toggle('oy-scroll',b.scrollHeight>b.clientHeight+1));
  }
  window.addEventListener('resize',measure);
  /* ---------- Le geste ----------
     La carte suit le doigt : la suivante (ou la précédente) entre par le bord, celle qu’on quitte recule et s’assombrit,
     comme pendant le glissement normal. Lâchée au-delà de 40 px, ou d’un geste vif, elle finit son chemin avec la même
     courbe ; sinon tout revient en place. Vers le bas, la scène descend avec le doigt et le bilan se ferme, comme une story.
     En mouvement réduit le geste marche, sans rien suivre. */
  let g=null,settling=0;
  const EASE='cubic-bezier(.22,.8,.3,1)';
  function follow(){
    const cards=[...dlg.querySelectorAll('.oy-card')],cur=cards[state.i],dir=g.dx<0?1:-1,nx=cards[state.i+dir];
    cards.forEach(c=>{if(c!==nx&&c.classList.contains('drag')){c.classList.remove('drag','back');clean(c);}});
    if(!nx){cur.style.translate=(g.dx*.22).toFixed(1)+'px';cur.style.opacity='';return;}
    const p=Math.min(1,Math.abs(g.dx)/g.w);
    nx.classList.add('drag');nx.classList.toggle('back',dir<0);
    nx.style.translate=(dir>0?g.w+g.dx:g.dx-g.w).toFixed(1)+'px';
    cur.style.translate=(g.dx*.16).toFixed(1)+'px';cur.style.opacity=(1-.5*p).toFixed(3);
  }
  function drop(){const s=dlg.querySelector('.oy-stage'),d=Math.max(0,g.dy),p=Math.min(1,d/g.h);s.style.translate='0 '+d.toFixed(1)+'px';s.style.scale=(1-p*.1).toFixed(4);}
  function settle(){
    const tok=++settling,s=dlg.querySelector('.oy-stage'),cards=[...dlg.querySelectorAll('.oy-card')],cur=cards[state.i],moved=cards.filter(c=>c.classList.contains('drag'));
    const done=()=>{if(tok!==settling||!dlg||!state)return;/* Seulement ce que le doigt a posé : une carte encore en train d’arriver garde ses repères (--from), sans saut. */
      [cur,...moved].forEach(c=>{if(!c.classList.contains('was'))['transition','translate','opacity'].forEach(p=>c.style.removeProperty(p));});moved.forEach(c=>{if(!c.classList.contains('on'))c.classList.remove('drag','back');});['transition','translate','scale'].forEach(p=>s.style.removeProperty(p));};
    if(still()){done();return;}
    const T=['translate','scale','opacity'].map(p=>p+' .3s '+EASE).join();
    [s,cur,...moved].forEach(c=>{c.style.transition=T;});
    cur.style.translate='0px';cur.style.opacity='1';s.style.translate='0px';s.style.scale='1';
    moved.forEach(c=>{c.style.translate=(c.classList.contains('back')?-1:1)*cur.clientWidth+'px';});
    setTimeout(done,320);
  }

  function open(now){
    const R=read(now);if(!R.list.length)return false;
    if(!dlg){
      dlg=document.createElement('dialog');dlg.className='oy';dlg.setAttribute('data-no-i18n','');dlg.setAttribute('translate','no');
      document.body.appendChild(dlg);
      dlg.addEventListener('close',()=>{
        clearTimeout(closing);closing=0;dlg.classList.remove('closing');
        if(state?.url)URL.revokeObjectURL(state.url);
        /* L’image écrite pour la feuille de partage de l’iPhone ne reste pas sur l’appareil. */
        if(state?.file)try{window.Capacitor?.Plugins?.Filesystem?.deleteFile({path:state.file,directory:'CACHE'})?.catch?.(()=>{});}catch(_){}
        if(state&&state.i>=0)left={card:state.list[state.i],key:state.list.join(),at:Date.now()};
        state=null;g=null;dlg.innerHTML='';document.documentElement.classList.remove('oy-open');
      });
      /* Échap : referme d’abord l’image en grand, puis le bilan, avec le même fondu. */
      dlg.addEventListener('cancel',e=>{e.preventDefault();if(zoomed())zoom(false);else close();});
      /* Les boutons ronds se montrent au clavier, jamais au doigt : Safari et Chrome n’appliquent pas toujours la même règle à
         :focus-visible quand le focus est donné par le script, alors c’est le dernier geste qui décide. */
      dlg.addEventListener('pointerdown',()=>dlg.classList.remove('oy-kbd'),true);
      dlg.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)dlg.classList.add('oy-kbd');},true);
      dlg.addEventListener('keydown',e=>{if(!state||closing||zoomed())return;if(e.key==='ArrowRight'){e.preventDefault();show(state.i+1,1);}if(e.key==='ArrowLeft'){e.preventDefault();show(state.i-1,-1);}});
      dlg.addEventListener('pointerdown',e=>{
        /* Un geste déjà engagé continue ; un toucher resté sans suite (pointerup perdu) ne bloque jamais le suivant. */
        if(!state||closing||g&&g.mode||!e.isPrimary||e.button>0||zoomed())return;
        const s=dlg.querySelector('.oy-stage');if(!s||!s.contains(e.target))return;
        g={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),mode:null,dx:0,dy:0,w:s.clientWidth,h:s.clientHeight};
      });
      dlg.addEventListener('pointermove',e=>{
        if(!g||e.pointerId!==g.id||!state)return;
        const dx=e.clientX-g.x,dy=e.clientY-g.y;
        if(!g.mode){
          if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
          g.mode=Math.abs(dx)>Math.abs(dy)?'x':dy>0?'y':'';
          /* Vers le haut, rien ; vers le bas sur une feuille qui défile et n’est pas en haut, c’est la feuille qui défile. */
          const body=e.target.closest?.('.oy-body.oy-scroll');
          if(!g.mode||g.mode==='y'&&body&&body.scrollTop>0){g=null;return;}
          ++settling;state.swiped=Date.now();
          try{dlg.querySelector('.oy-stage').setPointerCapture(e.pointerId);}catch(_){}
        }
        g.dx=dx;g.dy=dy;
        if(still())return;
        if(g.mode==='x')follow();else drop();
      });
      const end=e=>{
        if(!g||e.pointerId!==g.id)return;
        const G=g;g=null;if(!G.mode||!state)return;
        /* Le clic qui suit un geste ne change pas de carte une seconde fois. */
        state.swiped=Date.now();
        const v=(G.mode==='x'?Math.abs(G.dx):G.dy)/Math.max(1,performance.now()-G.t),cancel=e.type==='pointercancel';
        if(G.mode==='x'){
          const dir=G.dx<0?1:-1,to=state.i+dir,ok=!cancel&&to>=0&&to<state.list.length&&(Math.abs(G.dx)>40||Math.abs(G.dx)>12&&v>.35);
          if(ok)show(to,dir,{dur:Math.max(180,Math.round(430*(1-Math.min(1,Math.abs(G.dx)/G.w))))});else settle();
        }else if(!cancel&&(G.dy>90||G.dy>24&&v>.5))close();
        else settle();
      };
      dlg.addEventListener('pointerup',end);dlg.addEventListener('pointercancel',end);
      dlg.addEventListener('click',e=>{
        if(!state||closing)return;
        if(e.target===dlg){close();return;}
        const b=e.target.closest('[data-oy]');
        /* Le clic qui suit un geste tombe sur la scène (capture du pointeur) : il est ignoré ; un bouton touché ensuite répond. */
        if(!b&&Date.now()-(state.swiped||0)<350)return;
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
        if(a==='zoom')zoom(true);
        if(a==='unzoom')zoom(false);
        /* Fiche, voyage, favoris : au retour, le bilan se rouvre sur cette carte (comeBack). */
        if(a==='spot'){const id=b.dataset.id;leave('spot');close(()=>{try{openSpot(id);}catch(_){}});}
        if(a==='trip'){const id=b.dataset.id;leave('trip');close(()=>{try{window.OceanTrips.openTrip(id);}catch(_){}});}
        if(a==='favs'){leave('favs');close(()=>{try{openFavorites();}catch(_){}});}
        /* Les autres voyages sont dans la liste, juste sous la bannière : on y va. */
        if(a==='alltrips')close(()=>{const t=document.querySelector('#tripContent .tv .ui-title');if(!t)return;t.setAttribute('tabindex','-1');t.scrollIntoView({block:'start',behavior:still()?'auto':'smooth'});t.focus({preventScroll:true});});
        if(a==='share')share(b);
      });
      dlg.addEventListener('animationend',e=>{
        if(e.target===dlg){if(e.animationName==='oy-shut')shut();else dlg.classList.remove('opening');return;}
        const c=e.target;if(!c.classList?.contains('oy-card'))return;
        if(c.classList.contains('was')){c.classList.remove('was','back','gone');clean(c);}
        else if(c.classList.contains('on'))['--from','animation-duration'].forEach(p=>c.style.removeProperty(p));
      });
    }
    clearTimeout(closing);closing=0;afterClose=null;dlg.classList.remove('closing');
    dlg.classList.toggle('oy-kbd',lastKbd);
    state={...R,i:-1};
    dlg.setAttribute('aria-label',tr('Ton année d’océan {0}',R.S.year));
    /* Les deux boutons de navigation précèdent les cartes : après « Carte suivante », la lecture continue dans la carte. */
    dlg.innerHTML=`<button type="button" class="oy-prev" data-oy="prev" aria-label="${esc(tr('Carte précédente'))}">${ARROW}</button><button type="button" class="oy-next" data-oy="next" aria-label="${esc(tr('Carte suivante'))}">${ARROW}</button>
      <div class="oy-stage">
      <div class="oy-top"><div class="oy-bars" aria-hidden="true">${R.list.map(()=>'<i><b></b></i>').join('')}</div><button type="button" class="oy-close" data-oy="close" aria-label="${esc(tr('Fermer'))}">${X}</button></div>
      <div class="oy-cards">${R.list.map(id=>`<section class="oy-card oy-c-${id}" data-card="${id}" role="group">${CARD[id](R.S,R.back)}</section>`).join('')}</div>
      <p class="oy-live" aria-live="polite"></p></div>
      <div class="oy-view" hidden><button type="button" data-oy="unzoom" aria-label="${esc(tr('Fermer l’image'))}"><img alt=""></button></div>`;
    /* Chaque carte porte le nom de son surtitre (aria-labelledby) : court, et dit une seule fois. */
    dlg.querySelectorAll('.oy-card').forEach(c=>{const h=head(c);if(!h)return;h.id='oy-h-'+c.dataset.card;h.tabIndex=-1;c.setAttribute('aria-labelledby',h.id);});
    document.documentElement.classList.add('oy-open');
    /* À l’ouverture, la scène entière (fond compris) arrive d’un seul fondu, la première carte avec elle. */
    dlg.classList.toggle('opening',!still());
    if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
    /* Fermé sur la dernière carte, le bilan a été vu en entier : il repart du début. */
    const at=left&&left.key===R.list.join()&&Date.now()-left.at<RESUME&&R.list.indexOf(left.card)<R.list.length-1?R.list.indexOf(left.card):0;
    show(Math.max(0,at));
    /* Focus de départ : au clavier « Carte suivante » (visible) ; au doigt et au lecteur d’écran, le surtitre de la carte. */
    const card=dlg.querySelectorAll('.oy-card')[state.i];
    (lastKbd?dlg.querySelector('.oy-next'):head(card)||dlg.querySelector('.oy-next')).focus({preventScroll:true});
    measure();try{document.fonts?.ready?.then(measure);}catch(_){}
    /* L’aperçu de la dernière carte est l’image elle-même : ce qu’on voit est ce qu’on envoie. */
    const mine=state;
    poster(R).then(blob=>{
      if(!blob||state!==mine)return;
      const img=dlg.querySelector('.oy-poster img');if(!img)return;
      mine.url=URL.createObjectURL(blob);
      img.onload=()=>{img.parentNode.classList.add('ready');img.previousElementSibling?.setAttribute('aria-hidden','true');const z=dlg.querySelector('.oy-zoom');if(z)z.disabled=false;};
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
      /* Bas de l’image : deux mentions, chacune sous sa petite légende (« Sport de l’année », « Spot de l’année »), côte à côte
         quand les deux existent. Le spot tient sur une ligne, sinon deux, sinon deux en corps réduit ; coupé seulement après.
         La feuille crème monte d’autant : la photo cède la place, le texte n’est jamais serré. */
      const [sport,spot]=posterFacts(S),both=!!(sport&&spot),SPLIT=L+372,spotX=both?SPLIT:L,spotTX=spotX+54,spotW=W-L-spotTX;
      let spotPx=38,spotLines=[];
      if(spot)for(const px of [38,38,32]){spotPx=px;c.font=font(700,px,BODY);spotLines=wrap(c,spot,spotW,spotLines.length?2:1);if(spotLines.every(t=>c.measureText(t).width<=spotW))break;}
      spotLines=spotLines.map(t=>fit(c,t,spotW));
      /* La dernière ligne reste au-dessus de l’adresse du site, en pied (marge d’au moins 40 px). */
      const rows=spot?spotLines.length:sport?1:0,TOP=[600,534,488][rows];
      c.fillStyle=deep;c.fillRect(0,0,W,H);
      if(im){
        const ph=TOP+64,k=Math.max(W/im.naturalWidth,ph/im.naturalHeight),w=im.naturalWidth*k,h=im.naturalHeight*k;c.drawImage(im,(W-w)/2,(ph-h)/2,w,h);
        /* Crédit de la photo : petit, en bas à droite de la photo, juste à gauche de Poulpy ; une ombre douce le garde lisible. */
        const m=meta(R.back.share),credit=m&&m.author?tr('Photo : {0}',[m.author,m.license].filter(Boolean).join(' · ')):'';
        if(credit){c.save();c.font=font(600,21,BODY);c.textAlign='right';c.textBaseline='alphabetic';c.shadowColor=scrim;c.shadowBlur=10;c.globalAlpha=.9;c.fillStyle=on;const line=fit(c,credit,W-2*L-300);c.fillText(line,W-22-340+22,TOP-22);c.restore();}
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
      cells.forEach(([n,l],i)=>{const x=L+i*col;c.fillStyle=main;c.font=font(800,124,IMPACT);c.fillText(nb(n),x,TOP+562);c.fillStyle=ink2;c.font=font(600,44,BODY);c.fillText(fit(c,l,col-14),x,TOP+612);});
      const CAP=TOP+672,VAL=TOP+722;
      const legend=(t,x,w)=>{c.fillStyle=ink2;c.font=font(800,23,BODY);try{c.letterSpacing='3px';}catch(_){}c.fillText(fit(c,t.toUpperCase(),w),x,CAP);try{c.letterSpacing='0px';}catch(_){}};
      if(sport){
        const w=(both?SPLIT-24:W-L)-L;legend(tr('Sport de l’année'),L,w);
        const x=ico?L+66:L;if(ico)c.drawImage(ico,L,VAL-44,56,56);
        c.fillStyle=ink;c.font=font(700,38,BODY);c.fillText(fit(c,sport,L+w-x),x,VAL);
      }
      if(spotLines.length){
        legend(tr('Spot de l’année'),spotX,W-L-spotX);
        c.fillStyle=main;pin(c,spotX+6,VAL-36,40);c.fillStyle=cream;c.beginPath();c.arc(spotX+26,VAL-20,6,0,Math.PI*2);c.fill();
        c.fillStyle=ink;c.font=font(700,spotPx,BODY);spotLines.forEach((t,i)=>c.fillText(t,spotTX,VAL+i*(spotPx+8)));
      }
      /* L’adresse du site, seule en pied, discrète. */
      c.textAlign='center';c.fillStyle=ink2;c.font=font(600,26,BODY);try{c.letterSpacing='1px';}catch(_){}c.fillText(SITE,W/2,H-40);try{c.letterSpacing='0px';}catch(_){}c.textAlign='left';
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
