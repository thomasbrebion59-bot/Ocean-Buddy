/* Ocean Buddy : « Ajouté par les membres » sur la fiche d’un spot (page « Le coin »), et la feuille « Contribuer ».
   Un membre complète ou corrige la fiche, ou laisse un commentaire ; l’équipe relit CHAQUE ajout avant qu’il soit visible.
   - FERMÉ par défaut : rien ne s’affiche et rien n’est demandé au serveur tant qu’il ne répond pas ouvert:true à
     /api/v1/apports/etat (une seule question par visite ; fermé = aucun autre appel). Contrat : server/ob-api/APPORTS-CONTRAT.md.
   - Où : https://oceanbuddy.app (même origine, cookies HttpOnly, X-OB-CSRF), l’app iPhone avec la capacité « account »
     (OceanMobile.account.request), ou l’essai local http://localhost…/?apports=essai (scripts/apports-essai.mjs).
   - La fiche officielle ne change jamais : la section est à part, chaque carte dit qui l’a ajoutée et quand elle a été vérifiée.
   - Les textes des membres sont toujours écrits comme du texte (échappés), jamais traduits ni interprétés.
   - Aucun brouillon stocké : le texte reste en mémoire dans la feuille jusqu’à l’envoi.
   - Écrire demande un profil public à jour (« Ton profil public » : profil-model.js, GET et PUT /api/v1/profil/moi) :
     la feuille s’ouvre une fois par visite en touchant « Contribuer » s’il manque, ou depuis le refus du serveur.
   Modèle : apports-model.js. Crochet : OceanCommunity.mountSpot (community.js). Styles : contrib.css (+ feuille d’avis.css). */
(() => {
  'use strict';
  const M=window.OceanApportsModel;if(!M||window.OceanContrib)return;
  /* « Ton profil public » : facultatif ici (absent, la feuille ne s’ouvre pas et le refus du serveur reste une ligne). */
  const P=window.OceanProfilModel||null;
  const LP=k=>P?P.libelle(k,o()):k;
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const T=s=>window.obT?obT(s):s;
  /* Date courte pour l’écran (« 14 déc. 2026 »), dans la langue de l’app. */
  const jour=(v,l)=>new Intl.DateTimeFormat(l,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z'));
  /* profilLu : la dernière lecture du profil retenue (voir plus bas), déclarée ici parce que o() la lit. */
  let profilLu=null;
  const o=x=>({traduire:T,lang:window.OB_I18N?.lang||document.documentElement.lang||'fr',jour,ageRelation:profilLu?.ageRelation,...x});
  const L=k=>M.libelle(k,o());
  const reduced=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const dire=m=>{try{if(m&&typeof toast==='function')toast(m);}catch(_){}};
  const NO='translate="no" data-no-i18n';

  /* ---------- où le service peut être demandé ---------- */
  const MOB=window.OceanMobile;
  const NATIVE=!!(MOB&&MOB.native&&MOB.capabilities&&MOB.capabilities.account===true&&MOB.account&&typeof MOB.account.request==='function');
  function essai(){
    if(location.protocol!=='http:'||!['localhost','127.0.0.1'].includes(location.hostname))return false;
    try{if(/(?:^|[?&])apports=essai(?:&|$)/.test(location.search))sessionStorage.setItem('ob_apports_essai','1');return sessionStorage.getItem('ob_apports_essai')==='1';}catch(_){return false;}
  }
  const possible=()=>NATIVE||(location.protocol==='https:'&&location.hostname==='oceanbuddy.app')||essai();

  /* ---------- appels au serveur : {status, data} ; status 0 quand rien n’a pu partir ---------- */
  async function raw(method,path,body){
    if(NATIVE){
      try{return {status:200,data:await MOB.account.request(path,{method,body})};}
      catch(e){return {status:Number(e&&e.status)||0,data:e&&typeof e.code==='string'?{error:e.code,...(typeof e.raison==='string'?{raison:e.raison}:{}),...(typeof e.champ==='string'&&/^[a-z_]{1,20}$/.test(e.champ)?{champ:e.champ}:{})}:null};}
    }
    try{
      const opts={method,credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json','x-ob-csrf':'1'},body:body===undefined?undefined:JSON.stringify(body)};
      if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)opts.signal=AbortSignal.timeout(20000);
      const r=await fetch('/api/v1'+path,opts);
      return {status:r.status,data:await r.json().catch(()=>null)};
    }catch(_){return {status:0,data:null};}
  }
  /* Session expirée : un seul essai de renouvellement, puis la même demande. */
  async function api(method,path,body){
    let r=await raw(method,path,body);
    if(r.status===401){const k=await raw('POST','/auth/refresh',{});if(k.status>=200&&k.status<300)r=await raw(method,path,body);}
    return r;
  }
  /* L’état du service : demandé une fois par visite. Seule une panne passagère (pas de réseau, trop de demandes, erreur du
     serveur) n’est pas retenue : nouvel essai à la prochaine fiche, au plus une fois par minute. */
  const passager=s=>s===0||s===429||(s>=500&&s!==503);
  let etatP=null,etatApres=0;
  function etat(){
    if(!possible())return Promise.resolve({ouvert:false});
    if(etatP)return etatP;
    if(Date.now()<etatApres)return Promise.resolve({ouvert:false});
    return etatP=raw('GET','/apports/etat').then(r=>{
      if(passager(r.status)){etatP=null;etatApres=Date.now()+60000;}
      return M.lireEtat(r.status===200?r.data:null);
    });
  }

  /* ---------- pictogrammes (trait, couleur du texte) ---------- */
  const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const IC={
    acces:svg('<path d="M5 20c2-5 0-7 3-10s6 0 8-6"/><circle cx="17" cy="4" r="1.6"/><circle cx="5" cy="20" r="1.6"/>'),
    parking:svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3"/>'),
    dangers:svg('<path d="M12 4 3 19h18z"/><path d="M12 10v4M12 16.6v.1"/>'),
    periode:svg('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    materiel:svg('<path d="M12 3c3 3 4.5 6.5 4.5 10S15 19 12 21c-3-2-4.5-4.5-4.5-8S9 6 12 3z"/><path d="M12 8v9"/>'),
    sur_place:svg('<path d="M4 10h16l-1.5 9h-13z"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
    niveau:svg('<path d="M5 19v-4M10 19v-8M15 19V8M20 19V5"/>'),
    autre:svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.1"/>'),
    commentaire:svg('<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>'),
    check:svg('<path d="M5 12.5 10 17 19 7.5"/>'),
    plus:svg('<path d="M12 5v14M5 12h14"/>'),
    merci:svg('<path d="M12 20s-7-4.3-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.7 12 20 12 20z"/>'),
    points:svg('<path d="M6 12h.01M12 12h.01M18 12h.01"/>'),
    membre:svg('<circle cx="12" cy="9" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
    close:svg('<path d="M6 6l12 12M18 6 6 18"/>')
  };

  /* ---------- la section de la fiche ---------- */
  let cur=null;            /* {spot, lect, miens} */
  const masques=new Set(); /* empreintes masquées pendant cette visite (le serveur les retient pour le compte) */
  const noeud=()=>$('#spotApports');
  const suivi=()=>{try{return localStorage.getItem('ob_apports_miens')==='1';}catch(_){return false;}};

  /* Pastille de l’auteur : son initiale s’il signe, une silhouette sinon ; teinte tirée de son empreinte (jetons du thème). */
  function pastille(a){
    const mix=Math.round(parseInt(a.auteur.h.slice(0,2),16)/255*100);
    return `<span class="ct-av" style="--ct-mix:${mix}%" aria-hidden="true" ${NO}>${a.auteur.pseudo?esc([...a.auteur.pseudo][0].toUpperCase()):IC.membre}</span>`;
  }
  function carteHtml(a){
    return `<article class="ct-card" data-ct-id="${esc(a.id)}">
      <p class="ct-txt" ${NO}>${esc(a.texte)}</p>
      <footer class="ct-foot">
        <span class="ct-who">${pastille(a)}<b ${NO}>${esc(a.auteurNom)}</b>${a.marque?`<i ${NO}>${esc(a.marque)}</i>`:''}${a.etiquette?`<i class="is-fix" ${NO}>${esc(a.etiquette)}</i>`:''}</span>
        <span class="ct-line"><span class="ct-ok" ${NO}>${IC.check}${esc(a.verifie)}</span>
        <span class="ct-acts">${a.mien?'':`<button type="button" class="ct-merci" data-ct-merci aria-pressed="${a.monMerci}" ${NO}>${IC.merci}<span>${esc(L('merci'))}</span></button>`}
        <button type="button" class="ct-more" data-ct-more aria-label="${esc(L('plus'))}" ${NO}>${IC.points}</button></span></span>
      </footer>
    </article>`;
  }
  function miensHtml(){
    const l=(cur&&cur.miens||[]).filter(a=>a.spot===cur.spot&&a.etat!=='visible');
    if(!l.length)return '';
    return `<div class="ct-mine"><h4 ${NO}>${esc(L('tesAjouts'))}</h4>${l.map(a=>{const e=M.etatAffiche(a,o());
      return `<div class="ct-mine-row" data-ct-mien="${esc(a.id)}"><p ${NO}>${esc(a.texte)}</p><span class="ct-state is-${esc(e.etat)}" ${NO}>${esc(e.libelle)}</span>${e.detail&&e.etat==='refuse'?`<small ${NO}>${esc(e.detail)}</small>`:''}<button type="button" class="ct-drop" data-ct-drop ${NO}>${esc(L('retirer'))}</button></div>`;}).join('')}</div>`;
  }
  /* Redessiner sans perdre le focus : le bouton équivalent (même carte, même geste) le reprend. */
  const GESTES=['data-ct-merci','data-ct-more','data-ct-drop','data-ct-next','data-ct-open'];
  function render(){
    const n=noeud();if(!n||!cur)return;
    const actif=typeof n.contains==='function'&&n.contains(document.activeElement)?document.activeElement:null;
    const id=actif&&(actif.closest('[data-ct-id]')?.dataset.ctId||actif.closest('[data-ct-mien]')?.dataset.ctMien)||null;
    const geste=actif?GESTES.find(g=>actif.hasAttribute(g)):null;
    dessiner(n);
    if(!actif||n.hidden)return;
    const zone=id&&/^c_[a-z0-9]{16,32}$/.test(id)?(n.querySelector(`[data-ct-id="${id}"]`)||n.querySelector(`[data-ct-mien="${id}"]`)):n;
    const cible=(zone&&geste&&zone.querySelector(`[${geste}]`))||(zone&&zone!==n&&zone.querySelector('button'))||n.querySelector('.ct-add,.ct-btn');
    try{cible?.focus({preventScroll:true});}catch(_){}
  }
  function dessiner(n){
    const v=M.vue(cur.lect,o({masques:[...masques]}));
    if(v.etat==='ferme'){n.innerHTML='';n.hidden=true;return;}
    n.hidden=false;
    if(v.etat==='spot_ferme'){n.innerHTML=`<p class="ct-closed" ${NO}>${esc(v.message)}</p>`;return;}
    const b=v.boutons;
    if(v.etat==='vide'){
      n.innerHTML=`<section class="ct ct-empty" aria-labelledby="ctT">
        <span class="ct-badge" aria-hidden="true">${IC.plus}</span>
        <h3 id="ctT" ${NO}>${esc(v.invitation.titre)}</h3><p ${NO}>${esc(v.invitation.texte)}</p>
        <div class="ct-cta"><button type="button" class="ct-btn" data-ct-open="info" ${NO}>${esc(b.completer)}</button>
        <button type="button" class="ct-btn is-soft" data-ct-open="commentaire" ${NO}>${esc(b.commenter)}</button></div>
        ${miensHtml()}</section>`;
      return;
    }
    const groupe=g=>`<div class="ct-group"><h4 ${NO}><span class="ct-ic is-${esc(g.rubrique)}">${IC[g.rubrique]||IC.autre}</span>${esc(g.titre)}</h4>${g.apports.map(carteHtml).join('')}</div>`;
    n.innerHTML=`<section class="ct" aria-labelledby="ctT">
      <header class="ct-head"><h3 id="ctT" ${NO}>${esc(v.titre)}</h3><button type="button" class="ct-add" data-ct-open ${NO}>${IC.plus}<span>${esc(b.contribuer)}</span></button></header>
      <p class="ct-relu" ${NO}>${IC.check}<span>${esc(v.relu)}</span></p>
      <div class="ct-list">${v.infos?v.infos.groupes.map(groupe).join(''):''}
      ${v.commentaires?`<div class="ct-group"><h4 ${NO}><span class="ct-ic">${IC.commentaire}</span>${esc(v.commentaires.titre)}</h4>${v.commentaires.apports.map(carteHtml).join('')}</div>`:''}</div>
      ${v.voirPlus?`<button type="button" class="ct-next" data-ct-next ${NO}>${esc(v.voirPlus)}</button>`:''}
      ${miensHtml()}</section>`;
  }
  async function charger(spot){
    const r=await raw('GET','/apports?spot='+encodeURIComponent(spot));
    if(!cur||cur.spot!==spot)return;
    cur.lect=M.lireListe(r.status===200?r.data:null,spot);
    cur.echec=passager(r.status);
    render();
    if(cur.lect.ouvert&&(suivi()||window.OceanAccount?.state?.().linked))chargerMiens(spot);
  }
  async function chargerMiens(spot){
    const r=await api('GET','/apports/miens');
    if(!cur||cur.spot!==spot)return;
    const m=M.lireMiens(r.status===200?r.data:null);
    cur.miens=m.ouvert?m.apports:[];
    render();
  }
  async function mountSpot(id,box){
    box=box||$('#spotFeedback');if(!box||!id)return;
    let n=noeud();
    if(!n){n=document.createElement('div');n.id='spotApports';n.hidden=true;}
    if(n.parentNode!==box||box.firstChild!==n)box.prepend(n);
    /* Même fiche rouverte : rien à redemander, sauf après une panne passagère. */
    if(cur&&cur.spot===id&&!cur.echec)return render();
    cur={spot:id,lect:{ouvert:false},miens:[],echec:false};
    n.innerHTML='';n.hidden=true;
    if(!possible())return;
    const e=await etat();
    if(!cur||cur.spot!==id)return;
    if(!e.ouvert){cur.echec=!etatP;return;}
    charger(id);
  }

  /* ---------- feuilles (cadre de la feuille d’avis : avis.css) ---------- */
  let wrap=null,opener=null;
  /* Texte commencé puis feuille fermée (geste de travers, connexion du compte) : gardé EN MÉMOIRE seulement, pour ce spot
     et ce formulaire, jusqu’à l’envoi ou au rechargement de la page. */
  let brouillon=null;
  function frame(html){
    /* Bouton d’origine, rendu au focus à la fermeture. Une feuille qui en remplace une autre garde celui de la première ;
       <body> (focus perdu, toucher sur WebKit) n’en est jamais un : à défaut, le bouton « Contribuer » de la section. */
    const from=document.activeElement,remplace=!!wrap;
    fermer(true);
    if(from&&from!==document.body&&!from.closest?.('.ct-wrap'))opener=from;
    else if(!remplace)opener=null;
    wrap=document.createElement('div');wrap.classList.add('avis-wrap','ct-wrap');
    wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-labelledby','ctSheetT');
    wrap.innerHTML=`<div class="avis-card"><button type="button" class="avis-x" data-ct-close aria-label="${esc(L('fermer'))}" ${NO}>${IC.close}</button><div class="avis-body">${html}</div></div>`;
    document.body.append(wrap);
    wrap.addEventListener('click',e=>{if(e.target===wrap||e.target.closest('[data-ct-close]'))fermer();});
    wrap.addEventListener('keydown',piege);
    if(reduced())wrap.classList.add('open');else requestAnimationFrame(()=>wrap&&wrap.classList.add('open'));
    setTimeout(()=>{(wrap&&($('[data-ct-first]',wrap)||$('.avis-x',wrap)))?.focus({preventScroll:true});},60);
    return wrap;
  }
  function piege(e){
    if(e.key==='Escape'){e.stopPropagation();fermer();return;}
    if(e.key!=='Tab'||!wrap)return;
    const f=$$('button:not([disabled]):not([tabindex="-1"]),a[href],input:not([tabindex="-1"]),textarea,summary',wrap).filter(el=>el.offsetParent!==null);
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
  function fermer(vite){
    const w=wrap;if(!w)return;
    wrap=null;
    try{w.garde?.();}catch(_){}
    if(vite||reduced())w.remove();else{w.classList.remove('open');setTimeout(()=>w.remove(),260);}
    /* Le bouton d’origine a pu être redessiné entre-temps : à défaut, le bouton « Contribuer » de la section. */
    if(!vite)try{(opener&&opener.isConnected?opener:$('#spotApports .ct-add,#spotApports .ct-btn'))?.focus?.({preventScroll:true});}catch(_){}
  }
  /* Choix uniques : boutons radio, flèches du clavier. */
  function radios(group,onPick){
    group.addEventListener('click',e=>{
      const b=e.target.closest('[role=radio]');if(!b)return;
      $$('[role=radio]',group).forEach(x=>{x.setAttribute('aria-checked','false');x.tabIndex=-1;});
      b.setAttribute('aria-checked','true');b.tabIndex=0;onPick(b.dataset.v);
    });
    group.addEventListener('keydown',e=>{
      if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
      const all=$$('[role=radio]',group),i=all.indexOf(document.activeElement);if(i<0)return;
      e.preventDefault();const n=all[(i+(e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1)+all.length)%all.length];n.focus();n.click();
    });
  }
  /* tab : option atteinte par Tab quand rien n’est coché ; first : premier élément focalisé à l’ouverture de la feuille. */
  const radio=(v,label,on,{tab=false,first=false}={})=>`<button type="button" role="radio" aria-checked="${on?'true':'false'}" tabindex="${on||tab?0:-1}" data-v="${esc(v)}" ${NO}${first?' data-ct-first':''}>${label}</button>`;
  const nomSpot=id=>{const s=typeof SPOTS!=='undefined'?SPOTS.find(x=>x.id===id):null;if(!s)return '';return window.SpotName?SpotName.parts(s.name).main:String(s.name).split(' — ')[0];};
  const octets=n=>{const b=new Uint8Array(n);crypto.getRandomValues(b);return b;};

  /* Choisir : compléter la fiche, ou commenter. */
  function ouvrirChoix(spot){
    const w=frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(L('choixTitre'))}</h2><p class="avis-spot" ${NO}>${esc(nomSpot(spot))}</p>
      <div class="ct-choice">
        <button type="button" data-ct-pick="info" data-ct-first ${NO}><span class="ct-ic">${IC.plus}</span><b>${esc(L('completer'))}</b><small>${esc(L('completerAide'))}</small></button>
        <button type="button" data-ct-pick="commentaire" ${NO}><span class="ct-ic">${IC.commentaire}</span><b>${esc(L('commenter'))}</b><small>${esc(L('commenterAide'))}</small></button>
      </div><p class="avis-fine ct-fine" ${NO}>${IC.check}<span>${esc(L('relu'))}</span></p>`);
    w.addEventListener('click',e=>{const b=e.target.closest('[data-ct-pick]');if(b)ouvrirFormulaire(spot,b.dataset.ctPick);});
  }
  /* Le formulaire. Le texte reste dans la feuille tant que l’envoi n’a pas réussi. */
  function ouvrirFormulaire(spot,type){
    const f=M.formulaire(type,o());
    /* Signer (pseudo visible) : réservé aux membres qui ont répondu « Oui » à « As-tu 18 ans ou plus ? » (profil-model.js). */
    const sig=P?P.signature(profilLu):'libre';
    const b=brouillon&&brouillon.spot===spot&&brouillon.type===f.type?brouillon:null;
    const st={id:M.nouvelId(octets),rubrique:b?b.rubrique:null,nature:b?b.nature:'ajout',origine:b?b.origine:null};
    const chips=(nom,question,choix,val)=>`<div class="avis-chips" role="radiogroup" aria-label="${esc(question)}" data-ct-g="${nom}">${choix.map((c,i)=>radio(c.v,esc(c.libelle),c.v===val,{tab:val==null&&i===0})).join('')}</div>`;
    const w=frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(f.titre)}</h2><p class="avis-spot" ${NO}>${esc(nomSpot(spot))}</p>
      <form class="avis-form ct-form" novalidate>
        ${f.rubriques?`<fieldset class="avis-set"><legend ${NO}>${esc(f.rubriques.question)}</legend>${chips('rubrique',f.rubriques.question,f.rubriques.choix,st.rubrique)}<p class="avis-err" role="alert" data-err="rubrique" hidden ${NO}></p></fieldset>
        <div class="ct-seg" role="radiogroup" aria-label="${esc(f.titre)}" data-ct-g="nature">${f.natures.map(c=>radio(c.v,esc(c.libelle),c.v===st.nature)).join('')}</div>`:''}
        <label class="avis-l" for="ctTexte" ${NO}>${esc(L('tonTexte'))}</label>
        <textarea id="ctTexte" name="texte" rows="4" maxlength="${f.texteMax*2}" aria-describedby="ctTexteErr" placeholder="${esc(st.nature==='correction'?f.placeholder.correction:f.placeholder.ajout)}" ${f.rubriques?'':'data-ct-first'} ${NO}></textarea>
        <div class="avis-under"><p class="avis-err" role="alert" id="ctTexteErr" data-err="texte" hidden ${NO}></p><span class="avis-count" ${NO}>0 / ${f.texteMax}</span></div>
        <fieldset class="avis-set"><legend ${NO}>${esc(f.origines.question)}${f.origines.obligatoire?'':` <small>${esc(L('facultatif'))}</small>`}</legend>${chips('origine',f.origines.question,f.origines.choix,st.origine)}<p class="avis-err" role="alert" data-err="origine" hidden ${NO}></p></fieldset>
        ${sig==='reserve'?`<label class="ct-sign is-off"><input type="checkbox" name="signe" disabled aria-describedby="ctSigneAide"><span ${NO}>${esc(f.signer)}</span></label>
        <p class="ct-aide ct-reserve" id="ctSigneAide" ${NO}>${esc(P.reserve(profilLu,o()))}</p>`:`<label class="ct-sign"><input type="checkbox" name="signe"><span ${NO}>${esc(f.signer)}</span></label>`}
        <div class="avis-alert" role="alert" hidden></div>
        <button type="submit" class="avis-send" ${NO}>${esc(f.envoyer)}</button>
        <p class="avis-fine ct-fine" ${NO}>${IC.check}<span>${esc(f.relu)} ${esc(f.regles)}</span></p>
      </form>`);
    const form=$('form',w),ta=$('textarea',form),count=$('.avis-count',form);
    const err=(nom,msg)=>{const el=$(`[data-err="${nom}"]`,form);if(el){el.hidden=!msg;el.textContent=msg||'';}
      if(nom==='texte'){if(msg)ta.setAttribute('aria-invalid','true');else ta.removeAttribute('aria-invalid');}};
    if(b){ta.value=b.texte;$('[name=signe]',form).checked=b.signe&&sig!=='reserve';}
    brouillon=null;
    w.garde=()=>{brouillon=ta.value.trim()?{spot,type:f.type,texte:ta.value,rubrique:st.rubrique,nature:st.nature,origine:st.origine,signe:$('[name=signe]',form).checked}:null;};
    $$('[data-ct-g]',form).forEach(g=>radios(g,v=>{st[g.dataset.ctG]=v;err(g.dataset.ctG,'');
      if(g.dataset.ctG==='nature')ta.placeholder=v==='correction'?f.placeholder.correction:f.placeholder.ajout;}));
    const compte=()=>{const n=[...ta.value.trim()].length;count.textContent=n+' / '+f.texteMax;count.classList.toggle('is-over',n>f.texteMax);};
    ta.addEventListener('input',()=>{compte();err('texte','');});
    compte();
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      const btn=$('.avis-send',form),box=$('.avis-alert',form);if(btn.disabled)return;
      box.hidden=true;box.innerHTML='';
      err('rubrique',f.rubriques&&!st.rubrique?L('choisisRubrique'):'');
      err('origine',f.origines.obligatoire&&!st.origine?L('choisisOrigine'):'');
      /* La langue du texte : celle de l’interface (GENS-CONTRAT.md § 2.2), toujours envoyée. */
      const signe=sig!=='reserve'&&$('[name=signe]',form).checked===true;
      const c=M.corpsApport({id:st.id,spot,type:f.type,...(f.rubriques?{rubrique:st.rubrique,nature:st.nature}:{}),origine:st.origine,texte:ta.value,signe,langue:o().lang});
      if(!c.ok){
        if(c.erreur==='texte_refuse'){err('texte',M.issue(422,{error:'texte_refuse',raison:c.raison},o()).message);ta.focus();}
        else ($('[data-ct-g="rubrique"] [tabindex="0"]',form)||$('[data-ct-g="origine"] [tabindex="0"]',form))?.focus();
        return;
      }
      /* Signer sans avoir répondu à la question sur l’âge : la feuille du profil d’abord, puis ce formulaire revient avec le texte. */
      if(signe&&sig==='a_confirmer')return ouvrirProfil(profilLu,()=>ouvrirFormulaire(spot,f.type));
      btn.disabled=true;const label=btn.textContent;btn.textContent=L('envoi');
      const r=await api('POST','/apports',c.corps),i=M.issue(r.status,r.data,o());
      if(i.ok&&M.lireEnvoi(r.data)){
        try{localStorage.setItem('ob_apports_miens','1');}catch(_){}
        w.garde=null;brouillon=null;
        /* Feuille fermée pendant l’envoi : pas de fenêtre qui surgit, une ligne suffit. */
        if(wrap===w)ouvrirMerci(f);else dire(f.envoye.titre);
        if(cur&&cur.spot===spot)chargerMiens(spot);return;
      }
      btn.disabled=false;btn.textContent=label;
      if(i.etat==='ferme'){fermer();etatP=null;if(cur){cur.lect={ouvert:false};render();}return;}
      if(i.etat==='texte'){err('texte',i.message);ta.focus();return;}
      /* Réponse reçue mais illisible : l’ajout est peut-être arrivé ; renvoyer est sans risque (même identifiant). */
      box.innerHTML=`<p ${NO}>${esc(i.ok?M.issue(400,null,o()).message:i.message)}</p>${suites(i)}${i.etat==='profil'&&P?`<button type="button" class="avis-btn is-soft" data-ct-profil ${NO}>${esc(LP(i.code==='profil_requis'?'creer':'majProfil'))}</button>`:''}`;
      box.hidden=false;
    });
    /* La feuille du compte (ou « Mes décisions ») s’ouvre à la place de celle-ci (jamais deux feuilles) ; le texte attend dans le brouillon. */
    suivre(w);
    /* Pas de profil, ou règles changées : la feuille du profil remplace celle-ci, puis le formulaire revient avec le texte. */
    w.addEventListener('click',async e=>{
      const b=e.target.closest('[data-ct-profil]');if(!b||b.disabled)return;
      b.disabled=true;const lu=await lireProfil(true);b.disabled=false;
      if(wrap!==w)return;
      const box=$('.avis-alert',form),revenir=()=>ouvrirFormulaire(spot,f.type);
      if(P.aDemander(lu))return ouvrirProfil(lu,revenir);
      if(lu.etat==='a_jour')return revenir();
      const i=lu.etat==='compte'?M.issue(401,null,o()):M.issue(lu.etat==='passager'?0:503,null,o());
      box.innerHTML=`<p>${esc(i.message)}</p>${i.etat==='compte'&&window.OceanAccount?.open?`<button type="button" class="avis-btn is-soft" data-ct-compte>${esc(L('connecter'))}</button>`:''}`;box.hidden=false;
    });
  }
  /* ---------- « Ton profil public » (profil-model.js) ----------
     Une seule question au serveur par visite (gardée en mémoire), sauf panne passagère ; relue après un refus du serveur. */
  /* profilLu : la dernière lecture retenue, pour savoir sans attendre si la personne peut signer (ouvrirFormulaire). */
  let profilP=null,profilDemande=false;
  function lireProfil(force){
    if(!P)return Promise.resolve({etat:'ferme'});
    if(profilP&&!force)return profilP;
    const q=profilP=api('GET','/profil/moi').then(r=>{const lu=P.lireProfilMoi(r.status,r.data);if(profilP===q){if(lu.etat==='passager')profilP=null;else profilLu=lu;}return lu;});
    return q;
  }
  /* ensuite : ce qui s’ouvre une fois le profil enregistré (le choix « Compléter / Commenter », ou le formulaire du brouillon). */
  function ouvrirProfil(lu,ensuite){
    const v=P.vue(lu,o());
    if(v.etat==='ferme')return ensuite&&ensuite();
    const check=(c)=>`<button type="button" role="checkbox" aria-checked="${c.on?'true':'false'}" data-v="${esc(c.v)}" ${NO}>${esc(c.libelle)}</button>`;
    const w=frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(v.titre)}</h2><p class="avis-spot ct-intro" ${NO}>${esc(v.intro)}</p>
      <form class="avis-form ct-form ct-profil" novalidate>
        <label class="avis-l" for="ctPseudo" ${NO}>${esc(v.pseudo.libelle)} <small>${esc(v.facultatif)}</small></label>
        <input id="ctPseudo" name="pseudo" type="text" autocomplete="nickname" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${v.pseudo.max}" value="${esc(v.pseudo.valeur)}" placeholder="${esc(v.pseudo.placeholder)}" aria-describedby="ctPseudoAide ctPseudoErr" data-ct-first ${NO}>
        <p class="avis-err" role="alert" id="ctPseudoErr" data-err="pseudo" hidden ${NO}></p>
        <p class="ct-aide" id="ctPseudoAide" ${NO}>${esc(v.pseudo.aide)}</p>
        <fieldset class="avis-set"><legend ${NO}>${esc(v.activites.question)} <small>${esc(v.facultatif)}</small></legend><div class="avis-chips" role="group" aria-label="${esc(v.activites.question)}" data-ct-acts>${v.activites.choix.map(check).join('')}</div></fieldset>
        <fieldset class="avis-set"><legend ${NO}>${esc(v.niveau.question)} <small>${esc(v.facultatif)}</small></legend><div class="avis-chips" role="radiogroup" aria-label="${esc(v.niveau.question)}" data-ct-niveau>${v.niveau.choix.map(c=>radio(c.v,esc(c.libelle),c.on)).join('')}</div></fieldset>
        <details class="ct-regles"><summary ${NO}>${esc(v.regles.titre)}</summary><ul>${v.regles.points.map(t=>`<li ${NO}>${esc(t)}</li>`).join('')}</ul></details>
        <label class="ct-sign ct-oblig"><input type="checkbox" name="age15" aria-describedby="ctAgeErr"><span ${NO}>${esc(v.age.libelle)}</span></label>
        <p class="avis-err" role="alert" id="ctAgeErr" data-err="age15" hidden ${NO}></p>
        <fieldset class="avis-set ct-age18" data-ct-age18 ${v.age18.visible?'':'hidden'}><legend id="ctAge18Q" ${NO}>${esc(v.age18.question)}</legend><div class="avis-chips" role="radiogroup" aria-labelledby="ctAge18Q" aria-describedby="ctAge18Err" data-ct-age18g>${radio('oui',esc(v.age18.oui),false,{tab:true})}${radio('non',esc(v.age18.non),false)}</div><p class="avis-err" role="alert" id="ctAge18Err" data-err="age18" hidden ${NO}></p></fieldset>
        <label class="ct-sign ct-oblig"><input type="checkbox" name="accord" aria-describedby="ctAccordErr"><span ${NO}>${esc(v.accord.libelle)}</span></label>
        <p class="avis-err" role="alert" id="ctAccordErr" data-err="accord" hidden ${NO}></p>
        <div class="avis-alert" role="alert" hidden></div>
        <button type="submit" class="avis-send" ${NO}>${esc(v.envoyer)}</button>
      </form>`);
    const form=$('form',w),pseudo=$('#ctPseudo',form),age=$('[name=age15]',form),accord=$('[name=accord]',form),box=$('.avis-alert',form);
    const age18g=$('[data-ct-age18g]',form),champs={pseudo,age15:age,age18:age18g,accord};
    const err=(nom,msg)=>{const el=$(`[data-err="${nom}"]`,form);if(el){el.hidden=!msg;el.textContent=msg||'';}
      const c=champs[nom];if(c){if(msg)c.setAttribute('aria-invalid','true');else c.removeAttribute('aria-invalid');}};
    /* La question d’âge : le focus va au choix atteint par Tab (« Oui » tant que rien n’est choisi). */
    const viser=k=>k==='age18'?$('[role=radio][tabindex="0"]',age18g):champs[k];
    let niveau=lu.profil&&lu.profil.niveau||'';
    radios($('[data-ct-niveau]',form),x=>{niveau=x;});
    /* « As-tu 18 ans ou plus ? » : rien de choisi d’avance (null) ; « Oui » = true, « Non » = false. */
    let age18=null;
    radios(age18g,x=>{age18=x==='oui'?true:x==='non'?false:null;err('age18','');});
    $('[data-ct-acts]',form).addEventListener('click',e=>{const b=e.target.closest('[role=checkbox]');if(b)b.setAttribute('aria-checked',b.getAttribute('aria-checked')==='true'?'false':'true');});
    pseudo.addEventListener('input',()=>err('pseudo',''));
    age.addEventListener('change',()=>err('age15',''));accord.addEventListener('change',()=>err('accord',''));
    w.addEventListener('click',e=>{if(e.target.closest('[data-ct-compte]')){fermer(true);try{window.OceanAccount.open();}catch(_){}}});
    const ordre=['pseudo','age15','age18','accord'];
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      const btn=$('.avis-send',form);if(btn.disabled)return;
      box.hidden=true;box.innerHTML='';ordre.forEach(k=>err(k,''));
      const opt=o({ageMin:lu.ageMin});
      const c=P.corpsProfil(lu,{pseudo:pseudo.value,activites:$$('[data-ct-acts] [aria-checked=true]',form).map(b=>b.dataset.v),niveau:niveau||null,age15:age.checked,age18,accord:accord.checked});
      if(!c.ok){
        const k=ordre.filter(x=>c.erreurs[x]);
        k.forEach(x=>err(x,P.messageErreur(x,c.erreurs[x],opt)));
        if(k.length)viser(k[0])?.focus();
        return;
      }
      btn.disabled=true;const label=btn.textContent;btn.textContent=P.libelle('envoi',o());
      const r=await api('PUT','/profil/moi',c.corps),i=P.issueProfil(r.status,r.data,opt);
      if(i.ok){
        const nv=P.lireProfilMoi(200,r.data);
        /* Réponse illisible : ce qui vient d’être envoyé est retenu (la question d’âge n’est pas reposée). */
        profilLu=nv.etat==='ferme'?{...lu,etat:'a_jour',...(typeof c.corps.age18==='boolean'?{age18:c.corps.age18}:{})}:nv;
        profilP=Promise.resolve(profilLu);profilDemande=true;
        /* La feuille suivante dit déjà que c’est fait ; une ligne seulement quand rien ne s’enchaîne. */
        if(wrap===w&&ensuite)ensuite();else{if(wrap===w)fermer();dire(P.libelle('enregistre',o()));}
        return;
      }
      btn.disabled=false;btn.textContent=label;
      /* Le serveur attend la réponse sur l’âge : la question s’affiche si elle était cachée. */
      if(i.etat==='champ'&&i.champ==='age18'&&!P.questionAge(lu)){lu={...lu,ageQuestion:true,age18:null};$('[data-ct-age18]',form).hidden=false;}
      if(i.etat==='champ'){err(i.champ,i.message);viser(i.champ)?.focus();return;}
      if(i.etat==='perime'){
        /* Règles changées entre-temps : la nouvelle version est relue, la case doit être cochée à nouveau. */
        const nv=await lireProfil(true);if(nv.regles)lu={...lu,regles:nv.regles};
        accord.checked=false;err('accord',i.message);accord.focus();return;
      }
      box.innerHTML=`<p>${esc(i.message)}</p>${i.etat==='compte'&&window.OceanAccount?.open?`<button type="button" class="avis-btn is-soft" data-ct-compte>${esc(L('connecter'))}</button>`:''}`;
      box.hidden=false;
    });
  }
  /* « Contribuer » : une seule fois par visite, le profil est demandé avant d’écrire ; il manque ou les règles ont changé :
     sa feuille d’abord, puis ce que la personne voulait faire. Sans compte (401) : rien ici, le refus du serveur guide. */
  async function contribuer(spot,type,bouton){
    const suite=()=>type?ouvrirFormulaire(spot,type):ouvrirChoix(spot);
    if(!P||profilDemande)return suite();
    if(bouton.getAttribute('aria-busy')==='true')return;
    bouton.setAttribute('aria-busy','true');
    const lu=await lireProfil();
    bouton.removeAttribute('aria-busy');
    if(!cur||cur.spot!==spot)return;
    if(lu.etat!=='passager')profilDemande=true;
    if(P.aDemander(lu))return ouvrirProfil(lu,suite);
    suite();
  }
  function ouvrirMerci(f){
    frame(`<div class="avis-merci"><img src="assets/poulpy/adulte/voyageur.webp" alt="" width="96" height="96" decoding="async">
      <h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(f.envoye.titre)}</h2><p ${NO}>${esc(f.envoye.texte)}</p>
      <button type="button" class="avis-btn" data-ct-close data-ct-first ${NO}>${esc(L('fermer'))}</button></div>`);
  }
  /* Compte connecté sur cet appareil : l’état d’account-sync.js (chargé tard), ou sa copie locale (même clé, lecture seule). */
  const connecte=()=>{try{const st=window.OceanAccount?.state?.()??JSON.parse(localStorage.getItem('oceanbuddy_sync_v1')||'null');return !!st&&st.linked===true;}catch(_){return false;}};
  /* Les boutons qui suivent un refus : se connecter (401), lire pourquoi le compte est restreint (« Mes décisions »). */
  const suites=i=>`${i.etat==='compte'&&window.OceanAccount?.open?`<button type="button" class="avis-btn is-soft" data-ct-compte ${NO}>${esc(L('connecter'))}</button>`:''}${i.etat==='restreint'&&typeof window.OceanContrib?.mesDecisions==='function'?`<button type="button" class="avis-btn is-soft" data-ct-decisions ${NO}>${esc(L('mesDecisions'))}</button>`:''}`;
  /* Gestes communs à toutes les feuilles : la feuille du compte, ou « Mes décisions », remplace celle-ci (jamais deux). */
  function suivre(w){
    w.addEventListener('click',e=>{
      if(e.target.closest('[data-ct-compte]')){fermer(true);try{window.OceanAccount.open();}catch(_){}return;}
      /* « Mes décisions » remplace cette feuille (frame la ferme et garde le bouton d’origine) : ne pas la fermer avant,
         le bouton touché quitterait la page et le focus tomberait sur <body>. */
      if(e.target.closest('[data-ct-decisions]')){let ok=false;try{ok=window.OceanContrib.mesDecisions()!==false;}catch(_){}if(!ok)fermer();}
    });
    return w;
  }
  /* Un geste qui demande un compte (« Merci », « Masquer cet auteur ») fait sans compte : une feuille courte pour se connecter. */
  function ouvrirCompte(i){
    suivre(frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(i.message)}</h2>
      ${window.OceanAccount?.open?`<button type="button" class="avis-btn" data-ct-compte data-ct-first ${NO}>${esc(L('connecter'))}</button>`:''}
      <button type="button" class="avis-later" data-ct-close ${NO}>${esc(L('annuler'))}</button>`));
  }
  /* Plus d’actions sur une carte : retirer le mien ; signaler (dont « Contenu illégal ») ou masquer l’auteur pour celui d’un autre. */
  function ouvrirActions(a){
    const spot=cur.spot;
    const w=suivre(frame(a.mien?`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(L('retirerConfirme'))}</h2><p class="ct-quote" ${NO}>${esc(a.texte)}</p>
        <div class="avis-alert" role="alert" hidden></div>
        <button type="button" class="avis-btn" data-ct-retirer data-ct-first ${NO}>${esc(L('retirer'))}</button><button type="button" class="avis-later" data-ct-close ${NO}>${esc(L('annuler'))}</button>`
      :`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(L('signalerTitre'))}</h2><p class="ct-quote" ${NO}>${esc(a.texte)}</p>
        <form class="avis-form ct-signal" novalidate><div class="avis-choix" role="radiogroup" aria-labelledby="ctSheetT">${M.MOTIFS.map((m,i)=>radio(m,esc(L('signal.'+m)),false,{tab:i===0,first:i===0})).join('')}</div>
        <div class="ct-illegal" data-ct-illegal hidden>
          <p class="ct-aide" ${NO}>${esc(L('illegalIntro'))}</p>
          <label class="avis-l" for="ctExpl" ${NO}>${esc(L('illegalExplication'))}</label>
          <textarea id="ctExpl" rows="5" maxlength="${M.EXPLICATION_MAX*2}" aria-describedby="ctExplErr" placeholder="${esc(L('illegalPlaceholder'))}" ${NO}></textarea>
          <div class="avis-under"><p class="avis-err" role="alert" id="ctExplErr" data-err="explication" hidden ${NO}></p><span class="avis-count" ${NO}>0 / ${M.EXPLICATION_MAX}</span></div>
          <label class="ct-sign ct-oblig"><input type="checkbox" name="bonneFoi" aria-describedby="ctFoiErr"><span ${NO}>${esc(L('illegalBonneFoi'))}</span></label>
          <p class="avis-err" role="alert" id="ctFoiErr" data-err="bonneFoi" hidden ${NO}></p>
        </div>
        <div class="ct-illegal-compte" data-ct-illegal-compte hidden><p ${NO}>${esc(L('illegalCompte'))}</p>${window.OceanAccount?.open?`<button type="button" class="avis-btn is-soft" data-ct-compte ${NO}>${esc(L('connecter'))}</button>`:''}</div>
        <div data-ct-prec><label class="avis-l" for="ctPrec" ${NO}>${esc(L('precision'))} <small>${esc(L('facultatif'))}</small></label><textarea id="ctPrec" rows="2" maxlength="300" ${NO}></textarea></div>
        <div class="avis-alert" role="alert" hidden></div>
        <button type="submit" class="avis-send" disabled ${NO}>${esc(L('signaler'))}</button></form>
        <button type="button" class="avis-later" data-ct-masquer ${NO}>${esc(L('masquerAuteur'))}</button>`));
    const box=$('.avis-alert',w),echec=i=>{box.innerHTML=`<p ${NO}>${esc(i.message)}</p>${suites(i)}`;box.hidden=false;};
    let motif=null;
    const ill=$('[data-ct-illegal]',w),illCompte=$('[data-ct-illegal-compte]',w),prec=$('[data-ct-prec]',w),expl=$('#ctExpl',w),foi=$('[name=bonneFoi]',w),send=$('.avis-send',w);
    const err=(nom,msg)=>{const el=w&&$(`[data-err="${nom}"]`,w);if(el){el.hidden=!msg;el.textContent=msg||'';}
      const c=nom==='explication'?expl:nom==='bonneFoi'?foi:null;if(c){if(msg)c.setAttribute('aria-invalid','true');else c.removeAttribute('aria-invalid');}};
    if(expl){const count=$('.ct-illegal .avis-count',w);
      expl.addEventListener('input',()=>{const n=[...expl.value.trim()].length;count.textContent=n+' / '+M.EXPLICATION_MAX;count.classList.toggle('is-over',n>M.EXPLICATION_MAX);err('explication','');});
      foi.addEventListener('change',()=>err('bonneFoi',''));}
    /* « Contenu illégal » : explication et bonne foi, avec un compte seulement (l’équipe doit pouvoir répondre) ; sans compte,
       le bouton pour se connecter, et rien ne part. */
    const g=$('[role=radiogroup]',w);if(g)radios(g,v=>{motif=v;box.hidden=true;box.innerHTML='';
      const illegal=v==='illegal',avec=connecte();
      ill.hidden=!(illegal&&avec);illCompte.hidden=!(illegal&&!avec);prec.hidden=illegal;send.disabled=illegal&&!avec;});
    $('form',w)?.addEventListener('submit',async e=>{
      e.preventDefault();if(send.disabled||!motif)return;
      err('explication','');err('bonneFoi','');
      const c=M.corpsSignalement(a.id,motif,motif==='illegal'?'':$('#ctPrec',w).value,motif==='illegal'?{explication:expl.value,bonneFoi:foi.checked===true}:null);
      if(!c.ok){
        if(c.erreur!=='illegal')return;
        for(const k of ['explication','bonneFoi'])err(k,c.erreurs[k]?M.issue(400,{error:c.erreurs[k]},o()).message:'');
        (c.erreurs.explication?expl:foi).focus();
        return;
      }
      send.disabled=true;
      const r=await api('POST','/apports/signaler',c.corps),i=M.issue(r.status,r.data,o());
      if(i.ok){
        /* Signalé avec un compte : l’accusé de réception, et la ligne « Mes signalements » dans Parle-nous. */
        const accuse=M.lireAccuse(r.data);
        if(accuse){try{localStorage.setItem('ob_signalements_miens','1');}catch(_){}try{document.dispatchEvent(new CustomEvent('ob:suivi'));}catch(_){}}
        fermer();dire(L(accuse?'signalSuivi':'signalEnvoye'));return;
      }
      send.disabled=false;
      if(motif==='illegal'&&['explication_requise','explication_trop_longue','bonne_foi_requise'].includes(i.code)){
        const k=i.code==='bonne_foi_requise'?'bonneFoi':'explication';err(k,i.message);(k==='bonneFoi'?foi:expl).focus();return;}
      if(motif==='illegal'&&i.etat==='compte'){ill.hidden=true;illCompte.hidden=false;send.disabled=true;$('[data-ct-compte]',illCompte)?.focus();return;}
      echec(i);
    });
    w.addEventListener('click',async e=>{
      if(e.target.closest('[data-ct-retirer]')){
        const r=await api('POST','/apports/retirer',M.corpsRetirer(a.id).corps),i=M.issue(r.status,r.data,o());
        /* Déjà retiré ailleurs (404) : c’est fait. */
        if(!i.ok&&i.etat!=='introuvable')return echec(i);
        if(cur&&cur.spot===spot){cur.lect=M.sansApport(cur.lect,a.id);cur.miens=(cur.miens||[]).filter(x=>x.id!==a.id);render();}
        fermer();dire(L('retire'));
      }else if(e.target.closest('[data-ct-masquer]')){
        const r=await api('POST','/blocages',M.corpsMasquerAuteur(a.id).corps),i=M.issue(r.status,r.data,o());
        if(!i.ok)return echec(i);
        /* Le serveur retient le masque pour tous les ajouts de cet auteur : la liste est relue. */
        masques.add(a.auteur.h);if(cur&&cur.spot===spot){render();charger(spot);}
        fermer();dire(L('auteurMasque'));
      }
    });
  }

  /* ---------- gestes dans la section ---------- */
  document.addEventListener('click',async e=>{
    const n=e.target.closest('#spotApports');if(!n||!cur||!cur.lect||!cur.lect.ouvert)return;
    const spot=cur.spot,open=e.target.closest('[data-ct-open]');
    if(open){contribuer(spot,open.dataset.ctOpen||null,open);return;}
    if(e.target.closest('[data-ct-next]')){
      const b=e.target.closest('[data-ct-next]');b.disabled=true;
      const r=await raw('GET','/apports?spot='+encodeURIComponent(spot)+'&apres='+encodeURIComponent(cur.lect.suite));
      if(!cur||cur.spot!==spot)return;
      const page=M.lireListe(r.status===200?r.data:null,spot);
      if(page.ouvert)cur.lect=M.ajouterPage(cur.lect,page);else dire(M.issue(r.status===200?0:r.status,r.data,o()).message);
      render();return;
    }
    const mien=e.target.closest('[data-ct-drop]')?.closest('[data-ct-mien]');
    if(mien){const x=(cur.miens||[]).find(y=>y.id===mien.dataset.ctMien);if(x)ouvrirActions({...x,mien:true});return;}
    const carte=e.target.closest('[data-ct-id]');if(!carte)return;
    const a=cur.lect.apports.find(x=>x.id===carte.dataset.ctId);if(!a)return;
    if(e.target.closest('[data-ct-more]')){ouvrirActions(a);return;}
    const m=e.target.closest('[data-ct-merci]');
    if(m){
      if(m.disabled)return;m.disabled=true;
      const r=await api('POST','/apports/merci',M.corpsMerci(a.id,!a.monMerci).corps),i=M.issue(r.status,r.data,o());
      if(!cur||cur.spot!==spot)return;
      if(i.ok)cur.lect=M.appliquerMerci(cur.lect,a.id,r.data);else if(i.etat==='compte'){render();return ouvrirCompte(i);}else dire(i.message);
      render();
    }
  });

  /* Avant d’écrire ailleurs que sur une fiche (« Proposer un spot », proposer.js) : même règle que « Contribuer », le profil
     public est demandé une fois par visite ; il manque ou les règles ont changé : sa feuille d’abord, puis la suite. */
  async function avecProfil(suite,bouton){
    if(!P||profilDemande)return suite();
    if(bouton&&bouton.getAttribute('aria-busy')==='true')return;
    bouton?.setAttribute('aria-busy','true');
    const lu=await lireProfil();
    bouton?.removeAttribute('aria-busy');
    if(lu.etat!=='passager')profilDemande=true;
    if(P.aDemander(lu))return ouvrirProfil(lu,suite);
    suite();
  }
  /* Outils partagés avec proposer.js : le même cadre de feuille, les mêmes appels, le même profil public. */
  const outils=Object.freeze({raw,api,passager,frame,fermer,ouverte:()=>wrap,radios,radio,IC,esc,o,NO,reduced,dire,octets,
    profil:()=>P,lireProfil,ouvrirProfil,avecProfil,etat,connecte,suites,suivre});
  window.OceanContrib={mountSpot,possible,outils};
})();
