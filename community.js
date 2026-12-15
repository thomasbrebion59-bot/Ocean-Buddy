/* Ocean Buddy : écran « Parle-nous » (#community), à la place de l’ancienne communauté publique, éteinte.
   Plan « Avis et communauté », phase 1 : carte d’ouverture signée Thomas, « Quoi de neuf » (nouveautes.js), « Écris-nous »
   (Donne ton avis, Instagram en message privé, e-mail), « La commu sur Instagram » et, dans l’app iPhone seulement, le lien
   permanent « Noter sur l’App Store » (permis par Apple dans un écran que la personne ouvre elle-même).
   Aucun appel réseau à l’affichage, sauf les questions d’état des services de contribution (une fois par visite ; celle
   des apports, écran ouvert seulement) et, écran ouvert, service ouvert et compte connecté, le compteur des décisions non lues (« Tes contributions » : proposer.js, suivi.js). Le nom « La commu » attend le jour où les gens se
   verront entre eux dans l’app (phase 4). L’ancien code (connexion Supabase, fil, modération) est retiré ; les anciennes
   clés restent effacées par privacy.js. Nom global gardé : OceanCommunity {render, mountSpot, refresh, checkService}
   (navigation.js, app.js). mountSpot pose la ligne « Une info fausse ou qui manque sur ce spot ? » dans la page « Le coin »
   d’une fiche (#spotFeedback, fiche.css). Styles : community.css. */
(() => {
  'use strict';
  const $=(s,r=document)=>r.querySelector(s);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const S=window.OceanSocial;
  /* La note App Store : seulement dans l’app iPhone (jamais sur le site ni sur Android). */
  const ios=()=>!!window.OceanMobile?.native&&window.Capacitor?.getPlatform?.()==='ios';
  const chev='<svg class="pv-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>';
  const IC={
    msg:'<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>',
    mail:'<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
    star:'<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    list:'<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
    law:'<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 4v16M7 20h10M5 7h14"/><path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/></svg>',
    flag:'<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>',
    pin:'<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><path d="M12 7.5v5M9.5 10h5"/></svg>'
  };
  let allNews=false;
  const lang=()=>document.documentElement.lang||'fr';
  function day(iso){
    try{return new Date(iso+'T12:00:00').toLocaleDateString(lang(),{day:'numeric',month:'long'});}catch(_){return iso;}
  }
  function newsHtml(){
    const all=window.OceanNouveautes?.liste?.()||[],shown=allNews?all:all.slice(0,3);
    if(!all.length)return '';
    return `<section class="pn-sec" aria-labelledby="pnNewsT">
      <div class="ui-head"><h2 class="ui-title" id="pnNewsT">Quoi de neuf</h2>${all.length>3?`<button type="button" class="ui-link" data-pn-news aria-expanded="${allNews}">${allNews?'Voir moins':'Tout voir'}</button>`:''}</div>
      <ol class="pn-news ui-card">${shown.map(n=>`<li><small translate="no" data-no-i18n>${esc(day(n.date))}</small><b>${esc(n.titre)}</b><span>${esc(n.ligne)}</span></li>`).join('')}</ol>
    </section>`;
  }
  function render(){
    const host=$('#communityContent');if(!host)return;
    host.innerHTML=`<header class="pv-sub-head pn-head"><h1 tabindex="-1">Parle-nous</h1><p>Nouveautés et avis</p></header>
    <div class="pn">
      <section class="pn-intro ui-card">
        <img src="assets/poulpy/adulte/voyageur-320.webp" alt="" width="84" height="84" loading="lazy" decoding="async">
        <div><h2>Ocean Buddy grandit avec toi</h2>
        <p>Dis-nous ce qui te plaît, ce qui manque, ce qui coince. Je lis chaque message, et c’est avec eux que je choisis les prochaines nouveautés.</p>
        <p class="pn-sign">Thomas, créateur d’Ocean Buddy</p></div>
      </section>
      ${newsHtml()}
      <section class="pn-sec" aria-labelledby="pnTalkT">
        <div class="ui-head"><h2 class="ui-title" id="pnTalkT">Écris-nous</h2></div>
        <button type="button" class="ui-btn pn-avis" data-avis-open="commu">Donne ton avis</button>
        <div class="pv-list pn-list">
          <a class="pv-row" data-ob-link="message">${IC.msg}<span class="pn-row-t"><b>Sur Instagram</b><small>En message privé</small></span>${chev}</a>
          <a class="pv-row pn-mail" href="${esc(S?S.mailto():'')}">${IC.mail}<span class="pn-row-t"><b>Par e-mail</b><small data-ob-email translate="no" data-no-i18n></small></span>${chev}</a>
        </div>
      </section>
      ${contribHtml()}
      <section class="pn-sec pn-insta ui-card" aria-labelledby="pnInstaT">
        <h2 class="ui-title" id="pnInstaT">La commu sur Instagram</h2>
        <p>Les nouveautés, les prochains spots et les coulisses. C’est là qu’on discute.</p>
        <a class="ui-btn is-soft pn-follow" data-ob-link="instagram"><span>Suis-nous sur Instagram</span><small data-ob-handle translate="no" data-no-i18n></small></a>
      </section>
      ${ios()?`<section class="pn-sec pn-store ui-card" aria-labelledby="pnStoreT">
        <h2 class="ui-title" id="pnStoreT">Une note sur l’App Store</h2>
        <p>Ta note aide d’autres voyageurs à trouver l’app.</p>
        <a class="ui-btn is-soft pn-rate" data-ob-link="review">${IC.star}<span>Noter sur l’App Store</span></a>
      </section>`:''}
      <p class="pn-legal"><a href="privacy.html" target="_blank" rel="noopener">Confidentialité</a><a href="support.html" target="_blank" rel="noopener">Assistance</a></p>
    </div>`;
    S?.apply(host);
    /* E-mail prérempli dans la langue de l’app, avec la vraie version (lue de façon asynchrone dans l’app iPhone). */
    window.OceanAvis?.mailUrl?.().then(u=>{const a=$('.pn-mail',host);if(a&&u)a.href=u;}).catch(()=>{});
    proposeRow(host);
    /* Les lignes « Mes décisions » et « Mes signalements » posent deux questions au serveur (état des apports, puis
       décisions non lues) : seulement écran ouvert, jamais au chargement du script pendant le rideau de démarrage.
       L’ouverture de l’écran (ocean:navigate « community ») refait ce rendu. */
    if(ecranOuvert())suiviRows(host);
    majContrib(host);
  }
  function ecranOuvert(){return document.body?.dataset?.screen==='community';}
  /* « Tes contributions » : un seul endroit pour retrouver « Mes propositions », « Mes décisions », « Mes signalements » et
     « Il manque un spot ? Propose-le ». Chaque ligne a sa règle (proposer.js, suivi.js) ; le bloc reste caché tant qu’aucune
     ligne n’est visible. Les emplacements sont retirés quand leur ligne ne vient pas (filets entre lignes intacts). */
  function contribHtml(){
    const SM=window.OceanSuiviModel;if(!SM)return '';
    return `<section class="pn-sec pn-contrib" aria-labelledby="pnContribT" data-pn-contrib hidden>
        <div class="ui-head"><h2 class="ui-title" id="pnContribT" translate="no" data-no-i18n>${esc(SM.libelle('section',{traduire:window.obT,lang:lang()}))}</h2></div>
        <div class="pv-list pn-list" data-pn-contrib-list>
          <span class="pn-slot" data-pn-miennes-slot hidden></span>
          ${miennesRow()}
          <span class="pn-slot" data-pn-suivi-slot hidden></span>
          <span class="pn-propose-slot" data-pn-propose-slot hidden></span>
        </div>
      </section>`;
  }
  function majContrib(host){
    const sec=$('[data-pn-contrib]',host||document);if(!sec)return;
    sec.hidden=!sec.querySelector('.pv-row');
  }
  /* « Il manque un spot ? Propose-le » (proposer.js) : une seule ligne, seulement si le service est ouvert. */
  function proposeRow(host){
    const C=window.OceanContrib,PM=window.OceanPropositionsModel;
    if(!C||typeof C.propositionsPossibles!=='function'||!PM)return;
    C.propositionsPossibles().then(ok=>{
      const slot=$('[data-pn-propose-slot]',host);if(!slot)return;
      if(!ok){slot.hidden=true;slot.innerHTML='';slot.remove();return;}
      const t=k=>PM.libelle(k,{traduire:window.obT,lang:lang()});
      slot.outerHTML=`<button type="button" class="pv-row pn-propose" data-pn-propose>${IC.pin}<span class="pn-row-t"><b>${esc(t('entree'))}</b><small>${esc(t('entreeAide'))}</small></span>${chev}</button>`;
      majContrib(host);
    }).catch(()=>{});
  }
  /* « Mes décisions » et « Mes signalements » (suivi.js) : compte connecté, service ouvert ou drapeau local. Aucun appel
     avant le toucher, sauf le compteur des décisions non lues (une fois par visite, service ouvert seulement). */
  function suiviRows(host){
    const C=window.OceanContrib,SM=window.OceanSuiviModel;
    if(!C||typeof C.suiviPossible!=='function'||!SM)return;
    C.suiviPossible().then(ok=>{
      const slot=$('[data-pn-suivi-slot]',host);if(!slot)return;
      if(!ok){slot.remove();majContrib(host);return;}
      slot.outerHTML=suiviHtml(SM,C.decisionsNonLuesConnues?.()||0);
      majContrib(host);
      return C.decisionsNonLues().then(()=>pastille());
    }).catch(()=>{});
  }
  function suiviHtml(SM,n){
    const v=SM.lignes(n,{traduire:window.obT,lang:lang()});
    return `<button type="button" class="pv-row pn-propose pn-suivi" data-pn-decisions>${IC.law}<span class="pn-row-t"><b>${esc(v.decisions.titre)}</b><small>${esc(v.decisions.aide)}</small></span>${v.decisions.pastille?`<span class="pn-badge" aria-hidden="true">${esc(v.decisions.pastille)}</span>`:''}${chev}</button>
      <button type="button" class="pv-row pn-propose pn-suivi" data-pn-signalements>${IC.flag}<span class="pn-row-t"><b>${esc(v.signalements.titre)}</b><small>${esc(v.signalements.aide)}</small></span>${chev}</button>`;
  }
  /* La pastille suit le compteur (lu à l’ouverture de « Mes décisions ») ; jamais d’appel ici. */
  function pastille(){
    const C=window.OceanContrib,SM=window.OceanSuiviModel,row=$('[data-pn-decisions]');if(!row||!SM)return;
    const v=SM.lignes(C?.decisionsNonLuesConnues?.()||0,{traduire:window.obT,lang:lang()}).decisions;
    row.querySelector('.pn-row-t small').textContent=v.aide;
    const b=row.querySelector('.pn-badge');
    if(!v.pastille){if(b)b.remove();return;}
    if(b){b.textContent=v.pastille;return;}
    row.querySelector('.pn-row-t').insertAdjacentHTML('afterend',`<span class="pn-badge" aria-hidden="true">${esc(v.pastille)}</span>`);
  }

  /* « Mes propositions » : visible dès qu’un compte connecté a déjà proposé sur cet appareil (drapeau local), même service
     fermé ou règles changées, pour suivre ou retirer ses propositions. Aucun appel réseau tant que la personne ne l’ouvre pas. */
  function miennesRow(){
    const C=window.OceanContrib,PM=window.OceanPropositionsModel;
    if(!C||typeof C.miennesPossibles!=='function'||!PM||!C.miennesPossibles())return '';
    const t=k=>PM.libelle(k,{traduire:window.obT,lang:lang()});
    return `<button type="button" class="pv-row pn-propose pn-miennes" data-pn-miennes>${IC.list}<span class="pn-row-t"><b>${esc(t('miennes'))}</b><small>${esc(t('miennesAide'))}</small></span>${chev}</button>`;
  }

  /* Page « Le coin » d’une fiche : une ligne pour signaler une info fausse ou qui manque. Spot personnel : rien. */
  function mountSpot(id){
    const host=$('#dPages')||$('#detail .detail-body');if(!host||!id)return;
    let box=$('#spotFeedback');
    if(!box){box=document.createElement('section');box.id='spotFeedback';box.className='pn-spot';host.append(box);}
    const known=typeof SPOTS!=='undefined'&&SPOTS.some(s=>s.id===id&&!s.custom&&!s.archived);
    if(!known){box.innerHTML='';box.style.display='none';return;}
    box.style.display='';
    if(box.dataset.spot!==id||!box.querySelector('p')){
      box.dataset.spot=id;
      box.innerHTML=`<p>Une info fausse ou qui manque sur ce spot ? <button type="button" class="pn-spot-btn" data-avis-open="spot" data-avis-spot="${esc(id)}">${esc(window.obT?obT('Dis-le-nous.'):'Dis-le-nous.')}</button></p>`;
    }
    /* « Ajouté par les membres » (contrib.js) : au-dessus de la ligne, seulement si le service est ouvert. */
    try{window.OceanContrib?.mountSpot(id,box);}catch(e){console.warn('contrib',e);}
  }

  document.addEventListener('click',e=>{
    const p=e.target.closest('[data-pn-propose]');
    if(p){window.OceanContrib?.proposerSpot?.(p);return;}
    if(e.target.closest('[data-pn-miennes]')){window.OceanContrib?.mesPropositions?.();return;}
    if(e.target.closest('[data-pn-decisions]')){window.OceanContrib?.mesDecisions?.();return;}
    if(e.target.closest('[data-pn-signalements]')){window.OceanContrib?.mesSignalements?.();return;}
    const b=e.target.closest('[data-pn-news]');if(!b)return;
    allNews=!allNews;render();$('[data-pn-news]')?.focus({preventScroll:true});
  });
  const refresh=()=>render(),checkService=()=>render();
  window.OceanCommunity={render,mountSpot,refresh,checkService};
  window.addEventListener('ocean:navigate',e=>{if(e.detail==='community')render();});
  /* Service fermé entre-temps par le serveur : la ligne disparaît. */
  document.addEventListener('ob:propositions',()=>{const r=$('[data-pn-propose]');if(r)r.remove();majContrib();});
  /* Drapeau « j’ai déjà proposé » changé (envoi, liste vide) : la ligne « Mes propositions » suit, sans appel réseau. */
  document.addEventListener('ob:propositions-miennes',()=>{const r=$('[data-pn-miennes]');
    if(r&&!window.OceanContrib?.miennesPossibles?.())r.remove();
    else if(!r){const after=$('[data-pn-miennes-slot]'),h=miennesRow();if(after&&h)after.insertAdjacentHTML('afterend',h);}
    majContrib();});
  /* Premier signalement suivi (contrib.js) : les lignes « Mes décisions » et « Mes signalements » arrivent, sans appel de plus. */
  document.addEventListener('ob:suivi',()=>{if(ecranOuvert()&&!$('[data-pn-decisions]')&&$('[data-pn-suivi-slot]'))suiviRows(document);});
  document.addEventListener('ob:decisions-lues',()=>pastille());
  render();
})();
