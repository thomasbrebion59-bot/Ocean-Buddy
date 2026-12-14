/* « Ton année d’océan » : l’écran (14 déc. 2026). Le calcul est dans annee-model.js.
   Chargé à la demande par trips.js, du 10 décembre au 15 janvier seulement : aucun coût le reste de l’année.
   Des cartes plein écran qu’on passe d’un toucher ; chaque fond est la photo d’un spot du carnet de la personne.
   Animations : transform et opacity seulement, coupées avec « réduire les animations ». */
(()=>{
  'use strict';
  const M=window.OceanYearModel;if(!M||typeof document==='undefined')return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tr=(k,...v)=>{let out=typeof obT==='function'?obT(k):k;v.forEach((x,i)=>{out=out.split('{'+i+'}').join(x);});return out;};
  const locale=()=>window.OB_LOCALE||'fr-FR';
  const monthName=(m,style='long')=>new Intl.DateTimeFormat(locale(),{month:style}).format(new Date(2026,m,15));
  const cap=v=>v.charAt(0).toUpperCase()+v.slice(1);
  const nb=n=>new Intl.NumberFormat(locale()).format(n);
  const sportName=id=>tr(((typeof SPORTMAP!=='undefined'&&SPORTMAP[id]?.label)||id).replace(/\s*\(.*\)/,''));
  const icon=id=>typeof sportIcon==='function'?sportIcon(id):'';
  const photo=(id,w)=>id&&typeof spotPhotoUrl==='function'?spotPhotoUrl(id,w)||'':'';
  const srcset=id=>id&&typeof spotPhotoSrcset==='function'?spotPhotoSrcset(id):'';
  const spotOf=id=>typeof SPOTS!=='undefined'?SPOTS.find(s=>s.id===id)||null:null;
  const still=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const period=runs=>window.SpotDataModel?SpotDataModel.periodText(runs,m=>monthName(m),window.OB_I18N?.lang||'fr'):'';
  const sessionsTxt=n=>tr(n>1?'{0} sessions':'{0} session',nb(n));
  const range=(a,b)=>{const f=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short',timeZone:'UTC'}),x=new Date(a+'T12:00:00Z'),y=new Date(b+'T12:00:00Z');try{return f.formatRange(x,y);}catch(_){return f.format(x)+' – '+f.format(y);}};
  const X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ARROW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const SHARE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>';

  function read(now=Date.now()){
    const W=M.season(now);
    const S=M.stats({year:W.year,now,
      sessions:typeof sessions!=='undefined'?sessions:[],
      trips:window.OceanTrips?.list?.()||[],
      favs:typeof favs!=='undefined'?[...favs]:[],
      spots:typeof SPOTS!=='undefined'?SPOTS:[],
      table:window.OCEAN_SEASON_LEVELS||null});
    const list=M.cards(S);
    return {W,S,list,back:M.backdrops(S,list)};
  }
  const bg=(id,eager)=>photo(id,960)?`<div class="oy-bg"><img src="${esc(photo(id,960))}"${srcset(id)} sizes="(max-width:759px) 100vw, 430px" alt="" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="async"></div>`:'<div class="oy-bg oy-bg-plain"></div>';
  const fig=(n,label)=>`<li class="oy-in"><b data-count="${n}" translate="no">${nb(n)}</b><span>${esc(label)}</span></li>`;

  const CARD={
    cover:(S,back)=>`${bg(back.cover,true)}<div class="oy-body oy-end">
      <p class="oy-eyebrow oy-in" translate="no">Ocean Buddy</p>
      <p class="oy-year oy-in" translate="no">${S.year}</p>
      <h2 class="oy-title oy-in">${esc(tr('Ton année d’océan'))}</h2>
      <p class="oy-lead oy-in">${esc(S.total>1?tr('{0} sessions dans ton carnet. Voici ce qu’elles racontent.',nb(S.total)):S.total===1?tr('Une session dans ton carnet, et tes voyages de l’année.'):tr('Tes voyages de l’année, en quelques cartes.'))}</p>
      <p class="oy-hint oy-in">${esc(tr('Touche pour continuer'))}${ARROW}</p></div>
      <img class="oy-poulpy oy-in" src="assets/poulpy/adulte/fete.webp" alt="" width="1254" height="1254" decoding="async">`,
    numbers:(S,back)=>{
      const faces=S.places.filter(p=>photo(p.id,480)).slice(0,5),more=S.places.length-faces.length;
      return `${bg(back.numbers)}<div class="oy-body oy-end">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton carnet {0}',S.year))}</p>
      <ul class="oy-figs">${fig(S.total,tr(S.total>1?'sessions':'session'))}${fig(S.places.length,tr(S.places.length>1?'spots':'spot'))}${S.countries.length?fig(S.countries.length,tr(S.countries.length>1?'pays différents':'pays')):''}</ul>
      ${faces.length?`<div class="oy-faces oy-in">${faces.map(p=>`<img src="${esc(photo(p.id,480))}" alt="${esc(p.name)}" loading="lazy" decoding="async">`).join('')}${more>0?`<span translate="no">+${more}</span>`:''}</div>`:''}
      <p class="oy-foot oy-in">${esc([S.countries.slice(0,4).map(c=>tr(c)).join(', '),tr(S.days>1?'{0} jours à l’eau':'{0} jour à l’eau',nb(S.days))].filter(Boolean).join(' · '))}</p></div>`;},
    sport:(S,back)=>{
      const top=S.sports[0],many=S.sports.length>1,shown=S.sports.slice(0,4);
      return `${bg(back.sport)}<div class="oy-body oy-end">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton sport de l’année'))}</p>
      <div class="oy-sport-ico oy-in">${icon(top.id)}</div>
      <h2 class="oy-big oy-in">${esc(sportName(top.id))}</h2>
      <p class="oy-lead oy-in">${esc(many?tr('{0} sur {1}',sessionsTxt(top.count),nb(S.total)):tr('Toutes tes sessions de l’année.'))}</p>
      ${many?`<div class="oy-split oy-in" aria-hidden="true">${shown.map((s,i)=>`<i class="oy-s${i}" style="flex:${s.count}"></i>`).join('')}</div>
      <ul class="oy-legend oy-in">${shown.map((s,i)=>`<li><i class="oy-s${i}"></i><span>${esc(sportName(s.id))}</span><b translate="no">${nb(s.count)}</b></li>`).join('')}</ul>`:''}</div>`;},
    spot:(S,back)=>{
      const p=S.topSpot,when=period(p.runs);
      return `${bg(back.spot)}<div class="oy-body oy-end">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton spot de l’année'))}</p>
      <h2 class="oy-big oy-in" translate="no">${esc(p.name)}</h2>
      ${p.country?`<p class="oy-lead oy-in">${esc(tr(p.country))}</p>`:''}
      <div class="oy-chips oy-in"><span>${esc(sessionsTxt(p.count))}</span>${when?`<span>${esc(cap(when))}</span>`:''}</div>
      ${p.id?`<button type="button" class="oy-link oy-in" data-oy="spot" data-id="${esc(p.id)}">${esc(tr('Revoir la fiche'))}${ARROW}</button>`:''}</div>`;},
    month:(S,back)=>{
      const max=S.bestCount;
      return `${bg(back.month)}<div class="oy-body oy-end">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton mois le plus actif'))}</p>
      <h2 class="oy-big oy-in">${esc(cap(monthName(S.bestMonth)))}</h2>
      <p class="oy-lead oy-in">${esc(tr('{0} ce mois-là.',sessionsTxt(S.bestCount)))}</p>
      <div class="oy-months oy-in" role="img" aria-label="${esc(tr('Sessions par mois'))}">${S.months.map((n,m)=>`<span class="${m===S.bestMonth?'best':n?'':'none'}"><b translate="no">${n||''}</b><i style="--h:${n?Math.max(.12,n/max).toFixed(3):.04};--d:${m}"></i><em translate="no">${esc(monthName(m,'narrow'))}</em></span>`).join('')}</div>
      <p class="oy-foot oy-in">${esc(tr('À l’eau {0} mois sur 12.',S.activeMonths))}</p></div>`;},
    trips:(S,back)=>`${bg(back.trips)}<div class="oy-body oy-end">
      <p class="oy-eyebrow oy-in">${esc(tr('Tes voyages'))}</p>
      <h2 class="oy-big oy-in">${esc(tr(S.trips.length>1?'{0} voyages':'{0} voyage',nb(S.trips.length)))}</h2>
      <ul class="oy-trips">${S.trips.slice(0,4).map(t=>`<li class="oy-in">${photo(t.spotId,480)?`<img src="${esc(photo(t.spotId,480))}" alt="" loading="lazy" decoding="async">`:''}<span><b translate="no">${esc(t.name)}</b><small>${esc([range(t.start,t.end),tr(t.steps>1?'{0} étapes':'{0} étape',t.steps),t.km?nb(t.km)+' km':''].filter(Boolean).join(' · '))}</small></span></li>`).join('')}</ul>
      <p class="oy-foot oy-in">${esc([S.tripDays?tr(S.tripDays>1?'{0} jours de voyage':'{0} jour de voyage',nb(S.tripDays)):'',S.tripKm?tr('{0} km entre tes spots',nb(S.tripKm)):''].filter(Boolean).join(' · '))}</p></div>`,
    share:(S,back)=>{
      const cells=[S.total?[nb(S.total),tr(S.total>1?'sessions':'session')]:null,S.places.length?[nb(S.places.length),tr(S.places.length>1?'spots':'spot')]:null,S.countries.length?[nb(S.countries.length),tr(S.countries.length>1?'pays différents':'pays')]:null,S.trips.length?[nb(S.trips.length),tr(S.trips.length>1?'voyages':'voyage')]:null].filter(Boolean).slice(0,3);
      const next=S.next.slice(0,3).map(n=>({...n,spot:spotOf(n.id)})).filter(n=>n.spot);
      return `<div class="oy-bg oy-bg-plain"></div><div class="oy-body oy-scroll">
      <div class="oy-poster oy-in">${photo(back.share,960)?`<img src="${esc(photo(back.share,960))}" alt="" loading="lazy" decoding="async">`:''}
        <div><p class="oy-poster-year" translate="no">${S.year}</p><p class="oy-poster-title">${esc(tr('Mon année d’océan'))}</p>
        <dl>${cells.map(([n,l])=>`<div><dt translate="no">${n}</dt><dd>${esc(l)}</dd></div>`).join('')}</dl>
        ${S.sports[0]||S.topSpot?`<p class="oy-poster-line">${S.sports[0]?icon(S.sports[0].id):''}<span>${esc([S.sports[0]?sportName(S.sports[0].id):'',S.topSpot?S.topSpot.name:''].filter(Boolean).join(' · '))}</span></p>`:''}
        <p class="oy-poster-foot" translate="no">oceanbuddy.app</p></div></div>
      <div class="oy-actions oy-in"><button type="button" class="oy-send" data-oy="share">${SHARE}${esc(tr('Partager mon année'))}</button><button type="button" class="oy-again" data-oy="again">${esc(tr('Revoir'))}</button></div>
      ${next.length?`<div class="oy-nextbox oy-in"><p>${esc(next.length>1?tr('En {0}, {1} de tes favoris sont dans leur meilleure période.',monthName(S.nextMonth),next.length):tr('En {0}, un de tes favoris est dans sa meilleure période.',monthName(S.nextMonth)))}</p><div>${next.map(n=>`<button type="button" data-oy="spot" data-id="${esc(n.id)}">${photo(n.id,480)?`<img src="${esc(photo(n.id,480))}" alt="" loading="lazy" decoding="async">`:''}<span translate="no">${esc(String(n.spot.name).split(' — ')[0])}</span></button>`).join('')}</div></div>`:''}</div>`;}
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
  function countUp(card){
    card.querySelectorAll('[data-count]').forEach(el=>{
      const to=+el.dataset.count;
      if(still()||!to){el.textContent=nb(to);return;}
      const t0=performance.now(),dur=Math.min(1100,500+to*30);
      const tick=now=>{const k=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=nb(Math.round(to*e));if(k<1&&state&&card.classList.contains('on'))requestAnimationFrame(tick);else el.textContent=nb(to);};
      el.textContent=nb(0);requestAnimationFrame(tick);
    });
  }
  function show(i,dir=1){
    if(!state)return;
    const n=state.list.length;i=Math.max(0,Math.min(n-1,i));state.i=i;
    const cards=[...dlg.querySelectorAll('.oy-card')],bars=[...dlg.querySelectorAll('.oy-bars i')];
    cards.forEach((c,k)=>{const on=k===i;c.classList.toggle('on',on);c.classList.toggle('back',on&&dir<0);c.setAttribute('aria-hidden',on?'false':'true');c.inert=!on;});
    bars.forEach((b,k)=>{b.classList.toggle('done',k<i);b.classList.toggle('on',k===i);});
    dlg.querySelector('.oy-prev').disabled=i===0;dlg.querySelector('.oy-next').disabled=i===n-1;
    dlg.querySelector('.oy-live').textContent=tr('Carte {0} sur {1}',i+1,n);
    countUp(cards[i]);
  }
  function close(){if(!dlg)return;try{dlg.close();}catch(_){}}
  function open(now){
    const R=read(now);if(!R.list.length)return false;
    if(!dlg){
      dlg=document.createElement('dialog');dlg.className='oy';dlg.setAttribute('data-no-i18n','');dlg.setAttribute('translate','no');
      document.body.appendChild(dlg);
      dlg.addEventListener('close',()=>{state=null;dlg.innerHTML='';document.documentElement.classList.remove('oy-open');});
      dlg.addEventListener('keydown',e=>{if(!state)return;if(e.key==='ArrowRight'){e.preventDefault();show(state.i+1,1);}if(e.key==='ArrowLeft'){e.preventDefault();show(state.i-1,-1);}});
      /* Glisser d’un doigt : 40 px suffisent ; le toucher simple reste aux deux zones de côté. */
      let x0=null,y0=0;
      dlg.addEventListener('pointerdown',e=>{x0=e.clientX;y0=e.clientY;});
      dlg.addEventListener('pointerup',e=>{if(x0===null||!state)return;const dx=e.clientX-x0,dy=e.clientY-y0;x0=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5){state.swiped=Date.now();show(state.i+(dx<0?1:-1),dx<0?1:-1);}});
      dlg.addEventListener('click',e=>{
        if(!state)return;
        if(e.target===dlg){close();return;}
        if(Date.now()-(state.swiped||0)<350)return;
        const b=e.target.closest('[data-oy]');
        /* Toucher la carte elle-même : le tiers gauche revient en arrière, le reste avance (comme une story). */
        if(!b){
          if(e.target.closest('a,button,input'))return;
          const r=dlg.querySelector('.oy-stage').getBoundingClientRect();
          if(e.clientX<r.left||e.clientX>r.right)return;
          if(e.clientX-r.left<r.width*.3)show(state.i-1,-1);else show(state.i+1,1);
          return;
        }
        const a=b.dataset.oy;
        if(a==='close')close();
        if(a==='prev')show(state.i-1,-1);
        if(a==='next')show(state.i+1,1);
        if(a==='again')show(0,-1);
        if(a==='spot'){const id=b.dataset.id;close();try{openSpot(id);}catch(_){}}
        if(a==='share')share(b);
      });
    }
    state={...R,i:0};
    dlg.setAttribute('aria-label',tr('Ton année d’océan {0}',R.S.year));
    dlg.innerHTML=`<div class="oy-stage">
      <div class="oy-cards">${R.list.map(id=>`<section class="oy-card oy-${id}" data-card="${id}">${CARD[id](R.S,R.back)}</section>`).join('')}</div>
      <div class="oy-top"><div class="oy-bars" aria-hidden="true">${R.list.map(()=>'<i><b></b></i>').join('')}</div><button type="button" class="oy-close" data-oy="close" aria-label="${esc(tr('Fermer'))}">${X}</button></div>
      <p class="oy-live" aria-live="polite"></p></div>
      <button type="button" class="oy-prev" data-oy="prev" aria-label="${esc(tr('Carte précédente'))}">${ARROW}</button><button type="button" class="oy-next" data-oy="next" aria-label="${esc(tr('Carte suivante'))}">${ARROW}</button>`;
    document.documentElement.classList.add('oy-open');
    if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
    show(0);
    poster(R).catch(()=>{});
    return true;
  }

  /* ---------- Image à partager (1080 × 1920) ----------
     Préparée dès l’ouverture : au toucher de « Partager », la feuille de partage part tout de suite (iOS exige un geste récent). */
  let posterJob=null,posterKey='';
  const load=src=>new Promise((res,rej)=>{const im=new Image();im.decoding='async';im.onload=()=>res(im);im.onerror=rej;im.src=src;});
  function poster(R){
    const key=JSON.stringify([R.S.year,R.S.total,R.S.places.length,R.S.countries.length,R.S.trips.length,R.back.share,window.OB_I18N?.lang]);
    if(posterJob&&key===posterKey)return posterJob;
    posterKey=key;
    posterJob=(async()=>{
      const S=R.S,W=1080,H=1920,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
      const css=getComputedStyle(document.body),v=n=>css.getPropertyValue(n).trim();
      const deep=v('--t-deep')||v('--t-main'),acc=v('--t-acc'),on=v('--t-on-main'),scrim=v('--t-scrim');
      try{await Promise.all([document.fonts.load('800 200px "Barlow Condensed"'),document.fonts.load('600 40px "Figtree"')]);}catch(_){}
      c.fillStyle=deep;c.fillRect(0,0,W,H);
      const src=photo(R.back.share,960);
      if(src)try{const im=await load(src),k=Math.max(W/im.naturalWidth,H/im.naturalHeight),w=im.naturalWidth*k,h=im.naturalHeight*k;c.drawImage(im,(W-w)/2,(H-h)/2,w,h);}catch(_){}
      const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'transparent');g.addColorStop(.38,'transparent');g.addColorStop(1,scrim);
      c.globalAlpha=.94;c.fillStyle=g;c.fillRect(0,0,W,H);c.globalAlpha=.3;c.fillStyle=scrim;c.fillRect(0,0,W,H);c.globalAlpha=1;
      c.textBaseline='alphabetic';c.fillStyle=acc;c.font='800 330px "Barlow Condensed", Impact, sans-serif';c.fillText(String(S.year),72,1160);
      c.fillStyle=on;c.font='800 104px "Barlow Condensed", Impact, sans-serif';c.fillText(tr('Mon année d’océan').toUpperCase(),76,1270);
      const cells=[S.total?[nb(S.total),tr(S.total>1?'sessions':'session')]:null,S.places.length?[nb(S.places.length),tr(S.places.length>1?'spots':'spot')]:null,S.countries.length?[nb(S.countries.length),tr(S.countries.length>1?'pays différents':'pays')]:null,S.trips.length?[nb(S.trips.length),tr(S.trips.length>1?'voyages':'voyage')]:null].filter(Boolean).slice(0,3);
      cells.forEach(([n,l],i)=>{const x=76+i*320;c.fillStyle=on;c.font='800 150px "Barlow Condensed", Impact, sans-serif';c.fillText(n,x,1490);c.globalAlpha=.86;c.font='600 38px "Figtree", system-ui, sans-serif';c.fillText(l,x,1548);c.globalAlpha=1;});
      const line=[S.sports[0]?sportName(S.sports[0].id):'',S.topSpot?S.topSpot.name:''].filter(Boolean).join(' · ');
      if(line){c.fillStyle=on;c.font='700 48px "Figtree", system-ui, sans-serif';c.fillText(line,76,1668,W-152);}
      c.globalAlpha=.8;c.fillStyle=on;c.font='700 36px "Figtree", system-ui, sans-serif';c.fillText('oceanbuddy.app',76,1808);c.globalAlpha=1;
      return new Promise(res=>cv.toBlob(res,'image/jpeg',.9));
    })();
    posterJob.catch(()=>{posterJob=null;});
    return posterJob;
  }
  const say=m=>{try{toast(m);}catch(_){}};
  const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob);});
  async function share(btn){
    if(!state)return;
    const year=state.S.year,name='ocean-buddy-'+year+'.jpg',text=tr('Mon année d’océan {0}',year)+' · oceanbuddy.app';
    btn.disabled=true;
    try{
      const blob=await poster(state);if(!blob)throw Error('image');
      const Cap=window.Capacitor,P=Cap?.Plugins;
      if(Cap?.isNativePlatform?.()&&P?.Share&&P?.Filesystem){
        const f=await P.Filesystem.writeFile({path:name,data:await b64(blob),directory:'CACHE'});
        await P.Share.share({title:'Ocean Buddy',text,files:[f.uri],dialogTitle:tr('Partager mon année')});
      }else{
        const file=typeof File==='function'?new File([blob],name,{type:'image/jpeg'}):null;
        if(file&&navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:'Ocean Buddy',text});
        else{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);say('Image enregistrée.');}
      }
    }catch(err){if(err?.name!=='AbortError')say('Partage impossible sur cet appareil.');}
    btn.disabled=false;
  }
  window.OceanYear={read,entryHtml,open,close,poster:()=>state?poster(state):null};
})();
