/* Ocean Buddy : la feuille « Donne ton avis » (20 secondes), la question rapide et l’écran Merci.
   - Avec un envoi possible (app iPhone : OceanMobile.postAvis par CapacitorHttp ; site : seulement sur
     https://oceanbuddy.app, fetch de même origine avec X-OB-CSRF: 1), le formulaire : note facultative, type, message,
     e-mail facultatif, champ piège, chronomètre. Sinon (ocean-buddy.pages.dev, GitHub Pages) : e-mail et Instagram.
   - Erreurs visibles (400, 413, 429, 503, réseau) avec l’adresse e-mail de repli ; le texte reste dans la feuille.
   - Aucune file d’attente hors connexion, aucun stockage du texte : brouillon en mémoire seulement, jusqu’à l’envoi.
   - Jamais de lien de note App Store ici, quelle que soit la note donnée (règle 5.6.3).
   Modèle : avis-model.js ; liens : social-links.js ; sollicitations : demandes.js. Styles : avis.css. */
(() => {
  'use strict';
  const M=window.OceanAvisModel,S=window.OceanSocial;
  if(!M||!S)return;
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const t=s=>window.obT?obT(s):s;
  const ESSAI='ob_avis_essai';
  const reduced=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- Où l’avis peut partir ---------- */
  const native=()=>!!window.OceanMobile?.native;
  /* Essai local : http://127.0.0.1…/?avis=essai (la requête part vers /api/v1/avis du serveur local, jamais en production). */
  function essai(){
    if(location.protocol!=='http:'||!['localhost','127.0.0.1'].includes(location.hostname))return false;
    try{if(/(?:^|[?&])avis=essai(?:&|$)/.test(location.search))sessionStorage.setItem(ESSAI,'1');return sessionStorage.getItem(ESSAI)==='1';}catch(_){return false;}
  }
  function peutEnvoyer(){
    if(native())return typeof window.OceanMobile.postAvis==='function';
    return (location.protocol==='https:'&&location.hostname==='oceanbuddy.app')||essai();
  }
  async function version(){
    try{const v=native()&&window.OceanMobile.appVersion?await OceanMobile.appVersion():'';if(v)return String(v);}catch(_){}
    return M.WEB_VERSION;
  }
  /* Statut HTTP de l’envoi ; 0 quand rien n’a pu partir (pas de réseau, délai dépassé). */
  async function post(payload){
    if(native()){
      try{const r=await window.OceanMobile.postAvis(payload);return Number(r&&r.status)||0;}catch(_){return 0;}
    }
    try{
      const opts={method:'POST',headers:{'Content-Type':'application/json','X-OB-CSRF':'1'},body:JSON.stringify(payload),credentials:'same-origin',cache:'no-store'};
      if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)opts.signal=AbortSignal.timeout(20000);
      return (await fetch('/api/v1/avis',opts)).status;
    }catch(_){return 0;}
  }
  const lang=()=>{const l=window.OB_I18N?.lang;return M.LANGS.includes(l)?l:'fr';};
  const spotName=id=>{const s=typeof SPOTS!=='undefined'?SPOTS.find(x=>x.id===id):null;if(!s)return '';return window.SpotName?SpotName.parts(s.name).main:String(s.name).split(' — ')[0];};
  const catalogSpot=id=>typeof SPOTS!=='undefined'&&SPOTS.some(s=>s.id===id&&!s.custom&&!s.archived);
  async function mailUrl(spot){
    return S.feedbackMail({t,version:await version(),platform:native()?'iPhone':t('site web'),lang:lang(),spotName:spot?spotName(spot):''});
  }

  /* ---------- Feuille ---------- */
  const ICON={
    close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    /* Note n (1 à 5) : une vague de plus en plus haute, de « Bof » à « Génial ». */
    wave:n=>{const a=1.2+n*1.5;return `<svg viewBox="0 0 32 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10Q5.5 ${(10-a).toFixed(1)} 9 10T16 10T23 10T30 10"/></svg>`;}
  };
  const NOTES=['Bof','Moyen','Bien','Très bien','Génial'];
  const GENRE_LABELS={idee:'Une idée',bug:'Un bug',coeur:'Un coup de cœur',spot_manquant:'Un spot qui manque',spot_souci:'Un souci sur ce spot',autre:'Autre'};
  const CHOIX_LABELS={spots:'Plus de spots',previsions:'Des prévisions plus précises',pratique:'Plus d’infos pratiques',voyages:'Préparer mes voyages',autre:'Autre chose'};
  let wrap=null,opener=null,draft=null;
  const isOpen=()=>!!wrap;

  function frame(html,label){
    /* L’élément qui a ouvert la feuille reçoit le focus à la fermeture (pas un bouton de la feuille précédente). */
    const from=document.activeElement;
    close(true);
    if(from&&!from.closest?.('.avis-wrap'))opener=from;
    wrap=document.createElement('div');wrap.className='avis-wrap';
    wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-labelledby','avisTitle');
    if(label)wrap.setAttribute('aria-label',label);
    wrap.innerHTML=`<div class="avis-card"><button type="button" class="avis-x" data-avis-close aria-label="Fermer">${ICON.close}</button><div class="avis-body">${html}</div></div>`;
    document.body.append(wrap);
    S.apply(wrap);
    wrap.addEventListener('click',e=>{if(e.target===wrap||e.target.closest('[data-avis-close]'))close();});
    wrap.addEventListener('keydown',trap);
    if(reduced())wrap.classList.add('open');else requestAnimationFrame(()=>wrap&&wrap.classList.add('open'));
    setTimeout(()=>{(wrap&&($('[data-avis-first]',wrap)||$('.avis-x',wrap)))?.focus({preventScroll:true});},60);
    return wrap;
  }
  function trap(e){
    if(e.key==='Escape'){e.stopPropagation();close();return;}
    if(e.key!=='Tab'||!wrap)return;
    const f=$$('button:not([disabled]):not([tabindex="-1"]),a[href],input:not([tabindex="-1"]),textarea',wrap).filter(el=>el.offsetParent!==null);
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
  function close(quick){
    const w=wrap;if(!w)return;
    wrap=null;
    /* Question fermée sans réponse partie : « Pas maintenant » vaut pour toujours ; après un envoi qui n’a pas pu
       réussir (pas de réseau, serveur plein, trop d’envois), elle reviendra un autre jour (demandes.js). */
    if(draft&&draft.question&&!draft.done&&!quick){
      if(draft.echec)window.OceanDemandes?.questionReportee?.();
      else window.OceanDemandes?.questionRepondue?.('refusee');
    }
    if(draft&&draft.question)draft=null;
    if(quick||reduced()){w.remove();}
    else{w.classList.remove('open');setTimeout(()=>w.remove(),260);}
    if(!quick)try{opener?.focus?.({preventScroll:true});}catch(_){}
  }

  /* Choix uniques (note, type, réponse à la question) : boutons radio, flèches du clavier, retoucher la note l’efface. */
  function radios(group,onPick){
    group.addEventListener('click',e=>{
      const b=e.target.closest('[role=radio]');if(!b)return;
      const was=b.getAttribute('aria-checked')==='true';
      $$('[role=radio]',group).forEach(x=>{x.setAttribute('aria-checked','false');x.tabIndex=-1;});
      if(was&&group.dataset.toggle!=null){onPick(null);($('[role=radio]',group)).tabIndex=0;return;}
      b.setAttribute('aria-checked','true');b.tabIndex=0;onPick(b.dataset.v);
    });
    group.addEventListener('keydown',e=>{
      if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
      const all=$$('[role=radio]',group),i=all.indexOf(document.activeElement);if(i<0)return;
      e.preventDefault();const n=all[(i+(e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1)+all.length)%all.length];n.focus();n.click();
    });
  }
  /* o.name : nom lu par le lecteur d’écran (vagues de la note) ; o.first : premier élément focalisé à l’ouverture ;
     o.tab : option atteinte par Tab quand rien n’est coché (la première du groupe). Une seule option par groupe est
     dans l’ordre de tabulation : la cochée, sinon la première. */
  const attrs=o=>[...(o.name?[['aria-label',o.name],['title',o.name]]:[]),...(o.first?[['data-avis-first','']]:[])].map(([k,v])=>k+'="'+esc(v)+'"').join(' ');
  const radioHtml=(v,label,on,o={})=>`<button type="button" role="radio" aria-checked="${on?'true':'false'}" tabindex="${on||o.tab?0:-1}" data-v="${esc(v)}" ${attrs(o)}>${label}</button>`;
  const potHtml='<div class="avis-pot" aria-hidden="true"><label>Site web<input name="site" type="text" tabindex="-1" autocomplete="off"></label></div>';

  function alertBox(form,kind){
    const box=$('.avis-alert',form);if(!box)return;
    if(!kind){box.hidden=true;box.innerHTML='';return;}
    const text={reseau:'Pas de réseau. Ton message reste ici : renvoie-le quand tu as du réseau.',trop_vite:'Tu nous as déjà écrit plusieurs fois. Réessaie dans un moment.',echec:'Le message n’est pas parti. Réessaie plus tard ou écris-nous par e-mail :'}[kind];
    const mail=kind==='reseau'?'':`<a class="avis-mail" href="${esc(S.mailto({subject:t('Mon avis sur Ocean Buddy')}))}" translate="no" data-no-i18n>${esc(S.EMAIL)}</a>`;
    box.innerHTML=`<p>${text}</p>${kind==='trop_vite'?'<p>Tu peux aussi nous écrire par e-mail :</p>':''}${mail}`;
    box.hidden=false;
  }
  function fieldError(form,name,msg){
    const el=$(`[data-err="${name}"]`,form);if(!el)return;
    el.hidden=!msg;el.textContent=msg||'';
    const input=$(`[name="${name}"]`,form);if(input){input.toggleAttribute('aria-invalid',!!msg);if(msg)input.setAttribute('aria-invalid','true');}
  }

  async function submit(form,state,{onDone,onFail}){
    const btn=$('.avis-send',form);if(btn.disabled)return;
    const built=M.build({id:state.id,note:state.note,genre:state.genre,choix:state.choix,texte:$('[name=texte]',form)?.value,email:$('[name=email]',form)?.value,site:$('[name=site]',form)?.value,t:0},{v:M.WEB_VERSION,p:native()?'ios':'web',l:lang(),e:state.ecran,s:state.spot});
    fieldError(form,'texte',built.errors.texte?(built.errors.texte==='long'?'Ton message est trop long.':state.question?'Choisis une réponse ou écris quelques mots.':'Écris au moins quelques mots.'):'');
    fieldError(form,'email',built.errors.email?'Cette adresse e-mail semble incomplète.':'');
    alertBox(form,null);
    if(!built.ok){($('[aria-invalid=true]',form)||$('[name=texte]',form))?.focus();return;}
    btn.disabled=true;btn.textContent='Envoi…';
    /* Un vrai humain met plus de 2 s : le serveur ignore en silence un envoi plus rapide (robots). On attend donc
       que 2 s soient passées plutôt que de perdre une réponse donnée d’un seul geste. */
    const spent=Date.now()-state.opened;if(spent<2100)await new Promise(r=>setTimeout(r,2100-spent));
    const payload={...built.payload,t:Date.now()-state.opened,contexte:{...built.payload.contexte,v:M.contexte({v:await version()}).v}};
    const status=await post(payload),out=M.outcome(status);
    btn.disabled=false;btn.textContent='Envoyer';
    if(out==='ok'){
      /* Avis envoyé : aucune autre demande aujourd’hui (demandes.js), pas de fenêtre de note juste après (review-prompt.js,
         part native). Aucune donnée de l’avis n’est transmise, surtout pas la note. */
      window.OceanDemandes?.avisEnvoye?.();try{window.OceanNoteApp?.avisEnvoye?.();}catch(_){}
      onDone(payload);return;
    }
    alertBox(form,out);
    onFail?.(out);
    $('.avis-alert',form)?.scrollIntoView?.({block:'nearest',behavior:reduced()?'auto':'smooth'});
  }

  /* Formulaire « Ton avis sur Ocean Buddy » (ecran : liste fermée d’avis-model.js ; spot : page « Le coin »). */
  function openForm(ecran,spot){
    if(!draft||draft.question||draft.spot!==spot)draft={id:M.newId(n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return a;}),note:null,genre:spot?'spot_souci':null,texte:'',email:'',spot};
    const st={...draft,ecran,opened:Date.now()};
    const genres=M.GENRES.filter(g=>g!=='spot_souci'||spot);
    const w=frame(`<form class="avis-form" novalidate>
      <h2 id="avisTitle" tabindex="-1">Ton avis sur Ocean Buddy</h2>
      ${spot?`<p class="avis-spot" translate="no" data-no-i18n>${esc(spotName(spot))}</p>`:''}
      <fieldset class="avis-set"><legend>Ta note <small>Facultatif</small></legend>
        <div class="avis-waves" role="radiogroup" aria-label="Ta note" data-toggle>${NOTES.map((n,i)=>radioHtml(i+1,ICON.wave(i+1),st.note===i+1,{name:n,first:st.note?st.note===i+1:i===0,tab:!st.note&&i===0})).join('')}</div>
        <div class="avis-scale"><span>Bof</span><b class="avis-note-l" aria-hidden="true"></b><span>Génial</span></div>
      </fieldset>
      <fieldset class="avis-set"><legend>C’est plutôt</legend>
        <div class="avis-chips" role="radiogroup" aria-label="C’est plutôt" data-toggle>${genres.map((g,i)=>radioHtml(g,GENRE_LABELS[g],st.genre===g,{tab:!st.genre&&i===0})).join('')}</div>
      </fieldset>
      <label class="avis-l" for="avisTexte">Ton message</label>
      <textarea id="avisTexte" name="texte" rows="4" maxlength="${M.TEXTE_MAX}" placeholder="${spot?'Ce qui est faux ou ce qui manque sur ce spot…':'Ce qui te plaît, ce qui manque, ce qui coince…'}">${esc(st.texte)}</textarea>
      <div class="avis-under"><p class="avis-err" data-err="texte" role="alert" hidden></p><span class="avis-count" translate="no" data-no-i18n>0 / ${M.TEXTE_MAX}</span></div>
      <label class="avis-l" for="avisEmail">Ton e-mail pour te répondre <small>Facultatif</small></label>
      <input id="avisEmail" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="${M.EMAIL_MAX}" value="${esc(st.email)}">
      <p class="avis-err" data-err="email" role="alert" hidden></p>
      <p class="avis-help">Il sert seulement à te répondre. Si tu as moins de 15 ans, laisse l’e-mail vide.</p>
      ${potHtml}
      <p class="avis-fine">Avec ton message partent la version de l’app, ta langue et l’écran d’où tu écris. <a href="privacy.html" target="_blank" rel="noopener">Confidentialité</a></p>
      <div class="avis-alert" hidden></div>
      <button type="submit" class="avis-send">Envoyer</button>
      <p class="avis-alt"><a data-ob-link="message">Tu préfères Instagram ? Écris-nous en message privé.</a></p>
    </form>`);
    const form=$('form',w),area=$('[name=texte]',form),count=$('.avis-count',form),label=$('.avis-note-l',form);
    const paintNote=()=>{label.textContent=st.note?t(NOTES[st.note-1]):'';};
    const paintCount=()=>{count.textContent=`${area.value.length} / ${M.TEXTE_MAX}`;};
    paintNote();paintCount();
    radios($('.avis-waves',form),v=>{st.note=v?Number(v):null;draft.note=st.note;paintNote();});
    radios($('.avis-chips',form),v=>{st.genre=v||null;draft.genre=st.genre;});
    area.addEventListener('input',()=>{draft.texte=area.value;paintCount();if(area.value.trim().length>=M.TEXTE_MIN)fieldError(form,'texte','');});
    $('[name=email]',form).addEventListener('input',e=>{draft.email=e.target.value;const v=M.clean(e.target.value);if(!v||M.isEmail(v))fieldError(form,'email','');});
    form.addEventListener('submit',e=>{e.preventDefault();submit(form,st,{onDone:p=>{draft=null;merci(!!p.email);}});});
  }

  /* Merci : signé Thomas, avec Instagram ; jamais de lien de note App Store. */
  function merci(withEmail){
    frame(`<div class="avis-merci">
      <img src="assets/poulpy/adulte/voyageur-320.webp" alt="" width="96" height="96" decoding="async">
      <h2 id="avisTitle" tabindex="-1" data-avis-first>Merci !</h2>
      <p>Ton message est bien arrivé. Je le lis, promis.</p>
      ${withEmail?'<p>Je te réponds par e-mail dans la semaine.</p>':''}
      <p class="avis-sign">Thomas</p>
      <a class="avis-btn" data-ob-link="instagram">Suis-nous sur Instagram</a>
      <button type="button" class="avis-btn is-soft" data-avis-close>Fermer</button>
    </div>`);
  }

  /* Sans envoi possible (site hors oceanbuddy.app) : e-mail prérempli, Instagram, adresse à copier. */
  async function openMail(ecran,spot){
    const w=frame(`<div class="avis-p0">
      <h2 id="avisTitle" tabindex="-1">Ton avis compte</h2>
      <p>${spot?'Une info fausse ou qui manque sur ce spot ? Écris-nous, on corrige.':'Ce qui te plaît, ce qui manque, ce qui coince : écris-nous, on lit tout.'}</p>
      <a class="avis-btn avis-mailto" href="${esc(S.mailto())}" data-avis-first>Écrire un e-mail</a>
      <a class="avis-btn is-soft" data-ob-link="message">Écrire sur Instagram</a>
      <p class="avis-addr"><span data-ob-email translate="no" data-no-i18n></span><button type="button" class="avis-copy">Copier l’adresse</button></p>
    </div>`);
    void ecran;
    const a=$('.avis-mailto',w);mailUrl(spot).then(u=>{if(a)a.href=u;});
    $('.avis-copy',w).addEventListener('click',()=>copy(S.EMAIL));
  }
  async function copy(text){
    let ok=false;
    try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);ok=true;}}catch(_){}
    if(!ok)try{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();ok=document.execCommand('copy');ta.remove();}catch(_){}
    if(typeof toast==='function')toast(ok?'Adresse copiée':'Copie impossible : sélectionne l’adresse.');
  }

  /* Question rapide : une seule fois dans la vie de l’app (demandes.js décide du moment). */
  function question(){
    if(!peutEnvoyer())return false;
    draft={question:true,id:M.newId(n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return a;}),choix:null};
    const st={...draft,ecran:'question',opened:Date.now()};
    const w=frame(`<form class="avis-form avis-q" novalidate>
      <h2 id="avisTitle" tabindex="-1">Une question rapide</h2>
      <p class="avis-lead">Qu’est-ce qui te manque le plus dans Ocean Buddy ?</p>
      <div class="avis-choix" role="radiogroup" aria-label="Qu’est-ce qui te manque le plus dans Ocean Buddy ?">${M.CHOIX.map((c,i)=>radioHtml(c,CHOIX_LABELS[c],false,{first:i===0,tab:i===0})).join('')}</div>
      <label class="avis-l" for="avisQTexte">Dis-en plus <small>Facultatif</small></label>
      <textarea id="avisQTexte" name="texte" rows="3" maxlength="${M.TEXTE_MAX}"></textarea>
      <p class="avis-err" data-err="texte" role="alert" hidden></p>
      ${potHtml}
      <p class="avis-fine">Avec ton message partent la version de l’app, ta langue et l’écran d’où tu écris. <a href="privacy.html" target="_blank" rel="noopener">Confidentialité</a></p>
      <div class="avis-alert" hidden></div>
      <button type="submit" class="avis-send">Envoyer</button>
      <button type="button" class="avis-later" data-avis-close>Pas maintenant</button>
    </form>`);
    const form=$('form',w);
    radios($('.avis-choix',form),v=>{st.choix=v||null;fieldError(form,'texte','');});
    form.addEventListener('submit',e=>{e.preventDefault();submit(form,st,{onFail:out=>{if(draft&&draft.question)draft.echec=out;},onDone:()=>{
      draft.done=true;window.OceanDemandes?.questionRepondue?.('envoyee');
      frame(`<div class="avis-merci is-short"><h2 id="avisTitle" tabindex="-1" data-avis-first>Merci, c’est noté !</h2><button type="button" class="avis-btn is-soft" data-avis-close>Fermer</button></div>`);
    }});});
    return true;
  }

  function open(o={}){
    const ecran=M.ECRANS.includes(o.ecran)?o.ecran:'commu',spot=o.spot&&catalogSpot(o.spot)?o.spot:null;
    if(peutEnvoyer())openForm(ecran,spot);else openMail(ecran,spot);
  }
  /* Tout élément [data-avis-open="écran"] ouvre la feuille (Profil, Réglages, Parle-nous, Le coin). */
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-avis-open]');if(!b||b.closest('.avis-wrap'))return;
    e.preventDefault();
    if(document.getElementById('settingsModal')?.classList.contains('open')&&b.closest('#settingsModal')&&typeof closeSettings==='function')closeSettings();
    open({ecran:b.dataset.avisOpen,spot:b.dataset.avisSpot});
  });

  /* Réglages, « À propos » : « Noter sur l’App Store », dans l’app iPhone seulement (lien permanent permis par Apple). */
  const rate=document.getElementById('setRate');
  if(rate&&native()&&window.Capacitor?.getPlatform?.()==='ios')rate.hidden=false;

  window.OceanAvis={open,question,close:()=>close(),isOpen,peutEnvoyer,mailUrl};
})();
