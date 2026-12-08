/* Ocean Buddy : « Raconte ta session » (feuille en 4 écrans, moins de 30 secondes) et partage avec la tribu.
   - Proposée juste après « J'ai surfé ici » (app.js, logSession) ; reprise depuis le carnet du Profil pendant 30 jours.
   - Le retour est d'abord PRIVÉ : il est rangé dans la session du carnet (champ « retour »), sauvegardé par saveState() et
     synchronisé par le compte existant (genre « session »). Les photos (1 à 3, recompressées ici, sans leurs métadonnées)
     restent dans l'appareil (IndexedDB) et ne partent qu'au partage.
   - « Partager avec la tribu » n'apparaît que si le serveur répond « ouvert » (interrupteur RETOURS_OUVERTS du Worker) ;
     sinon le carnet privé fonctionne seul. Partager demande le compte, la case « 15 ans et plus » et les règles ;
     sans réseau, l'envoi attend dans oceanbuddy_retours_envoi_v1 (5 au plus) et repart au retour du réseau.
   - App iPhone : les chemins des retours ne sont pas encore dans la liste du pont natif (mobile/client.js, ACCOUNT_PATH) :
     la partie publique reste donc fermée dans l'app jusqu'à la version App Store qui les ajoute ; les photos aussi
     (capacité native « photos », à venir avec la description d'usage de l'appareil photo).
   - Règles de démarrage (AGENTS.md) : rien n'est écrit sur l'accueil ; la feuille est en position fixe, créée au geste.
   Modèle et textes (fr, en, es) : session-retour-model.js. Styles : session-retour.css. */
(()=>{
  'use strict';
  const M=window.OceanSessionRetourModel;
  if(!M||window.OceanSessionRetour)return;
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lang=()=>{const l=String((window.OB_I18N&&OB_I18N.lang)||document.documentElement.lang||'fr').slice(0,2);return M.LANGS.includes(l)?l:'en';};
  const t=(k,...v)=>M.t(lang(),k,...v);
  const NT=' translate="no" data-no-i18n';
  const FILE_KEY='oceanbuddy_retours_envoi_v1',REGLES_KEY='oceanbuddy_retours_regles_v1',ESSAI='ob_retours_essai',OUVERT_KEY='ob_retours_ouvert';
  const reduced=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rand=n=>{const a=new Uint8Array(n);if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else for(let i=0;i<n;i++)a[i]=Math.floor(Math.random()*256);return a;};
  const readJSON=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v;}catch(_){return d;}};
  const writeJSON=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}};

  /* ---------- carnet (sessions d'app.js, portée globale) ---------- */
  const carnet=()=>typeof sessions!=='undefined'&&Array.isArray(sessions)?sessions:[];
  const cle=s=>(Number(s&&s.ts)||0)+'-'+((s&&(s.id||s.spot))||'');
  const trouver=k=>carnet().find(s=>cle(s)===k)||null;
  const spotDe=s=>typeof SPOTS!=='undefined'&&s?SPOTS.find(x=>x.id===s.id)||null:null;
  const nomSpot=s=>{const sp=spotDe(s);if(sp&&window.SpotName)try{return SpotName.parts(sp.name).main;}catch(_){}return String((sp&&sp.name)||s.spot||'').split(' — ')[0];};
  function enregistrer(){
    try{if(typeof saveState==='function')saveState();}catch(_){}
    try{window.OceanMobile?.persist?.();}catch(_){}
    try{if(typeof renderSessions==='function')renderSessions();}catch(_){}
  }

  /* ---------- serveur : seulement là où les retours peuvent vraiment partir ---------- */
  const native=()=>!!window.OceanMobile?.native;
  function essai(){
    if(location.protocol!=='http:'||!['localhost','127.0.0.1'].includes(location.hostname))return false;
    try{if(/(?:^|[?&])retours=essai(?:&|$)/.test(location.search))sessionStorage.setItem(ESSAI,'1');return sessionStorage.getItem(ESSAI)==='1';}catch(_){return false;}
  }
  const webPossible=()=>(location.protocol==='https:'&&location.hostname==='oceanbuddy.app')||essai();
  const nativePossible=()=>native()&&window.OceanMobile.capabilities?.retours===true&&typeof window.OceanMobile.account?.request==='function';
  const serveurPossible=()=>native()?nativePossible():webPossible();
  /* { status, data } ; status 0 quand rien n'a pu partir. */
  async function appel(path,{method='GET',body,brut}={}){
    if(native()){
      if(!nativePossible()||brut)return {status:404,data:null};
      try{return {status:200,data:await window.OceanMobile.account.request(path,{method,body})};}
      catch(e){return {status:Number(e&&e.status)||0,data:e&&e.code?{error:e.code}:null};}
    }
    const go=async()=>{
      const opts={method,credentials:'same-origin',cache:'no-store',headers:{'content-type':brut?brut.type:'application/json','x-ob-csrf':'1'}};
      if(brut)opts.body=brut;else if(body!==undefined)opts.body=JSON.stringify(body);
      if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)opts.signal=AbortSignal.timeout(20000);
      const r=await fetch('/api/v1'+path,opts);return {status:r.status,data:await r.json().catch(()=>null)};
    };
    try{
      let r=await go();
      /* Session du compte expirée : un rafraîchissement, puis un seul nouvel essai (comme account-sync.js). */
      if(r.status===401&&method!=='GET'){const f=await fetch('/api/v1/auth/refresh',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json','x-ob-csrf':'1'},body:'{}'}).catch(()=>null);if(f&&f.ok)r=await go();}
      return r;
    }catch(_){return {status:0,data:null};}
  }
  /* Le serveur dit-il « ouvert » ? GET /api/v1/retours/etat : {ouvert, photos, regles, ageMin…}. Réponse gardée 5 minutes ;
     fermé par défaut, et fermé hors des adresses prévues. */
  let serveurMem=null;
  async function etatServeur(){
    const ferme={ouvert:false,photos:false,regles:M.REGLES_VERSION};
    if(!serveurPossible())return ferme;
    const now=Date.now();
    if(serveurMem&&now-serveurMem.t<3e5)return serveurMem.v;
    try{const c=JSON.parse(sessionStorage.getItem(OUVERT_KEY)||'null');if(c&&now-c.t<3e5&&c.v){serveurMem=c;return c.v;}}catch(_){}
    const r=await appel('/retours/etat');
    const d=r.status===200&&r.data&&typeof r.data==='object'?r.data:null;
    const v=d&&d.ouvert===true?{ouvert:true,photos:d.photos===true,regles:typeof d.regles==='string'&&d.regles.length<=20?d.regles:M.REGLES_VERSION}:ferme;
    serveurMem={t:now,v};try{sessionStorage.setItem(OUVERT_KEY,JSON.stringify(serveurMem));}catch(_){}
    return v;
  }
  const ouvert=async()=>(await etatServeur()).ouvert;
  const compteLie=()=>{try{return !!(window.OceanAccount?.state?.().linked);}catch(_){return false;}};
  /* Règles et âge acceptés pour la version en cours (gardé sur l'appareil ; le serveur le garde dans le profil public). */
  const versionRegles=()=>(serveurMem&&serveurMem.v&&serveurMem.v.regles)||M.REGLES_VERSION;
  const reglesAcceptees=()=>{const r=readJSON(REGLES_KEY,null);return !!(r&&r.v===versionRegles()&&r.age===true);};

  /* ---------- photos : recompressées (JPEG, 2048 px au plus, métadonnées retirées), gardées dans l'appareil ---------- */
  const photosPossibles=()=>!native()||window.OceanMobile?.capabilities?.photos===true;
  let dbp=null;
  function db(){
    if(dbp)return dbp;
    dbp=new Promise((ok,ko)=>{try{const q=indexedDB.open('ob-retours-photos',1);q.onupgradeneeded=()=>q.result.createObjectStore('photos');q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error);}catch(e){ko(e);}});
    dbp.catch(()=>{dbp=null;});return dbp;
  }
  async function idb(mode,fn){const d=await db();return new Promise((ok,ko)=>{const tx=d.transaction('photos',mode),st=tx.objectStore('photos');const r=fn(st);tx.oncomplete=()=>ok(r&&'result' in r?r.result:undefined);tx.onerror=()=>ko(tx.error);});}
  const photoCle=(rid,n)=>rid+'#'+n;
  async function photosDe(rid,n){
    const out=[];
    for(let i=1;i<=n;i++){try{const b=await idb('readonly',st=>st.get(photoCle(rid,i)));if(b)out.push(b);}catch(_){}}
    return out;
  }
  async function rangerPhotos(rid,blobs){
    try{
      await idb('readwrite',st=>{for(let i=1;i<=M.MAX.photos;i++)st.delete(photoCle(rid,i));blobs.forEach((b,i)=>st.put(b,photoCle(rid,i+1)));});
      return blobs.length;
    }catch(_){return 0;}
  }
  async function compresser(file){
    let src=null,w=0,h=0;
    try{src=await createImageBitmap(file,{imageOrientation:'from-image'});w=src.width;h=src.height;}
    catch(_){
      src=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=URL.createObjectURL(file);});
      w=src.naturalWidth;h=src.naturalHeight;
    }
    const c=M.tailleCible(w,h),cv=document.createElement('canvas');cv.width=c.w;cv.height=c.h;
    cv.getContext('2d').drawImage(src,0,0,c.w,c.h);
    try{src.close?.();}catch(_){}
    if(src instanceof HTMLImageElement)URL.revokeObjectURL(src.src);
    for(const q of [.88,.8,.7]){const b=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',q));if(b&&b.size<=M.MAX.photoOctets)return b;}
    return null;
  }

  /* ---------- icônes ---------- */
  const IC={
    x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    wave:n=>{const a=1.2+n*1.5;return `<svg viewBox="0 0 32 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10Q5.5 ${(10-a).toFixed(1)} 9 10T16 10T23 10T30 10"/></svg>`;},
    plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>',
    check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  };

  /* ---------- la feuille ---------- */
  let wrap=null,etat=null,opener=null;
  function fermer(){
    if(!wrap)return;
    const w=wrap,s=etat;wrap=null;etat=null;
    (s?.urls||[]).forEach(u=>{try{URL.revokeObjectURL(u);}catch(_){}});
    w.classList.remove('open');
    setTimeout(()=>w.remove(),reduced()?0:260);
    try{opener?.focus?.({preventScroll:true});}catch(_){}
    opener=null;
    try{s?.apres?.();}catch(_){}
  }
  function cadre(){
    if(wrap)wrap.remove();
    opener=document.activeElement;
    wrap=document.createElement('div');wrap.className='sr-wrap';
    wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-labelledby','srTitre');
    wrap.setAttribute('translate','no');wrap.setAttribute('data-no-i18n','');wrap.lang=lang();
    wrap.innerHTML='<div class="sr-card"><div class="sr-poignee" aria-hidden="true"></div><div class="sr-zone"></div></div>';
    document.body.append(wrap);
    wrap.addEventListener('click',onClick);
    wrap.addEventListener('input',onInput);
    wrap.addEventListener('change',onChange);
    wrap.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();fermer();}else if(e.key==='Tab')piege(e);});
    if(reduced())wrap.classList.add('open');else requestAnimationFrame(()=>wrap&&wrap.classList.add('open'));
  }
  function piege(e){
    const f=$$('button:not([disabled]),input:not([disabled]),textarea,a[href]',wrap).filter(x=>x.offsetParent!==null);if(!f.length)return;
    const a=f[0],z=f[f.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}
  }

  const pastille=(groupe,val,label,on,extra='')=>`<button type="button" class="sr-pill${extra}" data-g="${esc(groupe)}" data-v="${esc(val)}" aria-pressed="${on?'true':'false'}">${esc(label)}</button>`;
  const ligne=(titre,html,aide)=>`<div class="sr-ligne" role="group" aria-label="${esc(titre)}"><div class="sr-l">${esc(titre)}${aide?` <small>${esc(aide)}</small>`:''}</div><div class="sr-pills">${html}</div></div>`;

  function vueEtape(){
    const r=etat.r,n=etat.etape,now=Date.now();
    const titre={1:'e1',2:'e2',3:'e3',4:'e4'}[n];
    let corps='';
    if(n===1){
      const auj=M.jour(now),hi=M.hier(now),autre=r.date!==auj&&r.date!==hi;
      const min=M.jour(now-M.MAX.joursRaconter*864e5);
      corps=ligne(t('date'),pastille('date','auj',t('aujourdhui'),r.date===auj)+pastille('date','hier',t('hier'),r.date===hi)+pastille('date','autre',t('autre'),autre)
          +(autre||etat.autreJour?`<input class="sr-date" type="date" min="${min}" max="${auj}" value="${esc(r.date)}" aria-label="${esc(t('autre'))}">`:''))
        +ligne(t('moment'),M.MOMENTS.map(m=>pastille('moment',m,t('moment.'+m),r.moment===m)).join(''))
        +(etat.activites.length>1?ligne(t('activite'),etat.activites.map(a=>pastille('activite',a,t('act.'+a),r.activite===a)).join('')):'')
        +ligne(t('niveau'),M.NIVEAUX.map(v=>pastille('niveau',v,t('niveau.'+v),r.niveau===v)).join(''));
    }else if(n===2){
      corps=`<p class="sr-aide">${esc(t('e2aide'))}</p>`+M.questionsPour(r.activite).map(q=>ligne(t('q.'+q.id),q.valeurs.map(v=>pastille('choix:'+q.id,v,t(q.id+'.'+v),r.choix[q.id]===v)).join(''))).join('');
    }else if(n===3){
      corps=`<div class="sr-ligne" role="radiogroup" aria-label="${esc(t('note'))}"><div class="sr-l">${esc(t('note'))} <small>${esc(t('noteAide'))}</small></div><div class="sr-vagues">`
          +[1,2,3,4,5].map(i=>`<button type="button" role="radio" data-g="note" data-v="${i}" aria-checked="${r.note===i?'true':'false'}" aria-label="${i} / 5"${r.note&&i<=r.note?' class="is-plein"':''}>${IC.wave(i)}</button>`).join('')+'</div></div>'
        +ligne(t('pourNiveau'),M.RESSENTIS.map(v=>pastille('ressenti',v,t('ressenti.'+v),r.ressenti===v)).join(''))
        +ligne(t('alertes'),M.alertesPour(r.activite).map(id=>pastille('alertes',id,t('a.'+id),r.alertes.includes(id),' is-alerte')).join(''),t('troisMax'))
        +ligne(t('points'),M.pointsPour(r.activite).map(id=>pastille('points',id,t('p.'+id),r.points.includes(id))).join(''),t('troisMax'));
    }else{
      const reste=M.MAX.conseil-M.nettoyerConseil(r.conseil).length;
      /* Partage fermé : le conseil reste une note du carnet, et on le dit (personne d'autre ne le lira). */
      corps=`<label class="sr-l" for="srConseil">${esc(t('conseil'))} <small>${esc(t('facultatif'))}${etat.ouvert?'':' · '+esc(t('conseilPrive'))}</small></label>
        <textarea id="srConseil" class="sr-conseil" maxlength="${M.MAX.conseil}" rows="2" placeholder="${esc(t('conseilExemple'))}">${esc(r.conseil)}</textarea>
        <div class="sr-compte" aria-live="polite">${reste}</div>`
        +(photosPossibles()?`<div class="sr-l">${esc(t('photos'))} <small>${etat.blobs.length} / ${M.MAX.photos}</small></div>
        <div class="sr-photos">${etat.urls.map((u,i)=>`<div class="sr-photo"><img src="${esc(u)}" alt=""><button type="button" data-act="photo-retirer" data-i="${i}" aria-label="${esc(t('retirerPhoto'))}">${IC.x}</button></div>`).join('')}
        ${etat.blobs.length<M.MAX.photos?`<label class="sr-photo-add">${IC.cam}<span>${esc(t('ajouterPhoto'))}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple data-act="photos"></label>`:''}</div>
        <p class="sr-aide">${esc(t('photosAide'))}</p>`:'');
    }
    const manque=M.manquants(r,n===2?1:n,now).length>0;
    const dejaPartage=(trouver(etat.cle)?.retour?.partage?.etat)==='envoye',share=etat.ouvert&&!dejaPartage;
    const pied=n<4
      ?`<button type="button" class="sr-cta" data-act="suivant"${manque?' disabled':''}>${esc(t('continuer'))}</button>`
      :`${share?`<button type="button" class="sr-cta" data-act="partager">${esc(t('partager'))}</button>`:''}<button type="button" class="sr-cta${share?' is-doux':''}" data-act="garder">${esc(t('garder'))}</button>`;
    $('.sr-zone',wrap).innerHTML=`
      <header class="sr-tete">
        <div class="sr-prog" aria-hidden="true">${[1,2,3,4].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</div>
        <div class="sr-sur"><span>${esc(etat.nomSpot)}</span><span>${esc(t('etape',n))}</span></div>
        <h2 id="srTitre" tabindex="-1">${esc(n===1?t('titre'):t(titre))}</h2>
        ${n===1?`<p class="sr-sous">${esc(t('sous'))}</p>`:''}
        <button type="button" class="sr-x" data-act="fermer" aria-label="${esc(t('fermer'))}">${IC.x}</button>
      </header>
      <div class="sr-corps">${corps}</div>
      <footer class="sr-pied">${pied}<button type="button" class="sr-lien" data-act="${n===1?'plustard':'precedent'}">${esc(n===1?t('plusTard'):t('precedent'))}</button></footer>`;
    entrer();
  }
  function entrer(){
    if(reduced())return;
    const c=$('.sr-corps',wrap);if(!c)return;
    c.classList.remove('is-entre');void c.offsetWidth;c.classList.add('is-entre');
  }
  function focusTitre(){setTimeout(()=>{$('#srTitre',wrap)?.focus({preventScroll:true});},40);}

  function onInput(e){
    if(!etat||!etat.r)return;
    if(e.target.id==='srConseil'){
      etat.r.conseil=e.target.value;
      const c=$('.sr-compte',wrap);if(c)c.textContent=String(M.MAX.conseil-M.nettoyerConseil(e.target.value).length);
    }
  }
  async function onChange(e){
    if(!etat||!etat.r)return;
    if(e.target.classList.contains('sr-date')){if(M.jourValide(e.target.value,Date.now()))etat.r.date=e.target.value;majPied();return;}
    if(e.target.dataset.act==='photos'){
      const files=[...(e.target.files||[])].slice(0,M.photosRestantes(etat.blobs.length));
      for(const f of files){try{const b=await compresser(f);if(b&&etat){etat.blobs.push(b);etat.urls.push(URL.createObjectURL(b));}}catch(_){}}
      if(etat)vueEtape();
    }
  }
  function majPied(){const b=$('[data-act="suivant"]',wrap);if(b)b.disabled=M.manquants(etat.r,etat.etape===2?1:etat.etape,Date.now()).length>0;}
  function choisir(g,v,btn){
    const r=etat.r,now=Date.now();
    if(g==='date'){if(v==='auj'){r.date=M.jour(now);etat.autreJour=false;}else if(v==='hier'){r.date=M.hier(now);etat.autreJour=false;}else{etat.autreJour=true;}vueEtape();return;}
    if(g==='moment'||g==='niveau'||g==='ressenti')r[g]=r[g]===v?null:v;
    else if(g==='activite'){if(r.activite!==v){r.activite=v;r.choix={};r.points=[];r.alertes=[];}}
    else if(g==='note')r.note=Number(v);
    else if(g.startsWith('choix:')){const q=g.slice(6);if(r.choix[q]===v)delete r.choix[q];else r.choix[q]=v;}
    else if(g==='points'||g==='alertes'){r[g]=M.bascule(r[g],v,g==='points'?M.pointsPour(r.activite):M.alertesPour(r.activite));}
    /* Mise à jour sur place (pas de nouveau rendu : le défilement et le focus restent). */
    const groupe=btn.closest('.sr-pills,.sr-vagues');
    if(g==='note'){$$('[data-g="note"]',wrap).forEach(b=>{const i=Number(b.dataset.v);b.setAttribute('aria-checked',String(i===r.note));b.classList.toggle('is-plein',i<=r.note);});}
    else if(groupe)$$('[data-g]',groupe).forEach(b=>{
      const val=b.dataset.v;let on=false;
      if(g.startsWith('choix:'))on=r.choix[g.slice(6)]===val;else if(g==='points'||g==='alertes')on=r[g].includes(val);else on=r[g]===val;
      b.setAttribute('aria-pressed',String(on));
    });
    if(btn.getAttribute('aria-pressed')==='true'&&!reduced()){btn.classList.remove('is-pop');void btn.offsetWidth;btn.classList.add('is-pop');}
    if(g==='activite')vueEtape();else majPied();
  }
  async function onClick(e){
    if(e.target===wrap){fermer();return;}
    const pill=e.target.closest('[data-g]');
    if(pill&&etat?.r){choisir(pill.dataset.g,pill.dataset.v,pill);return;}
    const b=e.target.closest('[data-act]');if(!b||!etat)return;
    const a=b.dataset.act;
    if(a==='fermer'||a==='plustard'){fermer();return;}
    if(a==='precedent'){etat.etape=Math.max(1,etat.etape-1);vueEtape();focusTitre();return;}
    if(a==='suivant'){
      if(M.manquants(etat.r,etat.etape===2?1:etat.etape,Date.now()).length)return;
      etat.etape++;
      if(etat.etape===4&&etat.ouvert===null){etat.ouvert=false;ouvert(etat.spotId).then(v=>{if(etat&&etat.etape===4&&v){etat.ouvert=true;vueEtape();}else if(etat)etat.ouvert=v;});}
      vueEtape();focusTitre();$('.sr-card',wrap)?.scrollTo?.(0,0);return;
    }
    if(a==='photo-retirer'){const i=Number(b.dataset.i);const u=etat.urls[i];if(u)URL.revokeObjectURL(u);etat.urls.splice(i,1);etat.blobs.splice(i,1);vueEtape();return;}
    if(a==='garder'||a==='partager'){const ok=await garder();if(!ok)return;if(a==='garder'){window.toast?.(t('enregistre'));fermer();}else vuePartage();return;}
    if(a==='connecter'){const after=etat.apres;etat.apres=null;fermer();try{window.OceanAccount?.open?.();}catch(_){}try{after?.();}catch(_){}return;}
    if(a==='envoyer'){await partager();return;}
    if(a==='retirer'){await retirer(b);return;}
  }

  /* Range le retour dans la session du carnet (privé), avec le nombre de photos réellement gardées. */
  async function garder(){
    const s=trouver(etat.cle);if(!s)return false;
    const r=etat.r;r.conseil=M.nettoyerConseil(r.conseil);
    r.photos=etat.blobs.length?await rangerPhotos(r.id,etat.blobs):(r.photos?await rangerPhotos(r.id,[]):0);
    const v=M.valider(r,Date.now());if(!v.ok)return false;
    const avant=s.retour&&s.retour.partage;
    s.retour=M.normaliser({...r,partage:avant});
    enregistrer();
    return true;
  }

  /* ---------- partage avec la tribu ---------- */
  function vuePartage(msg){
    const s=trouver(etat.cle);if(!s||!s.retour){fermer();return;}
    etat.r=null;etat.etape=5;
    const lie=compteLie(),regles=reglesAcceptees()||!!(etat.profil&&etat.profil.aJour),sig=etat.signe===true;
    const anon=M.anonyme(lang(),s.retour.niveau),pseudo=etat.profil&&etat.profil.pseudo;
    if(lie&&!etat.profil&&!etat.profilDemande){etat.profilDemande=true;
      appel('/profil/moi').then(r=>{if(!etat||etat.etape!==5||r.status!==200||!r.data)return;
        const pr=r.data.profil||null;etat.profil={pseudo:pr&&typeof pr.pseudo==='string'?pr.pseudo:null,aJour:r.data.aJour===true};
        if(etat.profil.aJour)writeJSON(REGLES_KEY,{v:versionRegles(),age:true,le:Date.now()});
        if(etat.profil.pseudo||etat.profil.aJour)vuePartage(msg);});}
    const corps=lie
      ?`${regles?'':`<label class="sr-case"><input type="checkbox" data-act="age"${etat.age?' checked':''}><span>${esc(t('age'))} <a href="community-rules.html" target="_blank" rel="noopener">${esc(t('regles'))}</a></span></label>`}
        ${pseudo?`<label class="sr-case is-switch"><input type="checkbox" data-act="signer"${sig?' checked':''}><span>${esc(t('signer',pseudo))}<small>${esc(t('signerAide',anon))}</small></span></label>`:''}
        ${msg?`<p class="sr-msg" role="alert">${esc(msg)}</p>`:''}`
      :`<p class="sr-msg is-info">${esc(t('compteRequis'))}</p>`;
    const pied=lie
      ?`<button type="button" class="sr-cta" data-act="envoyer"${!regles&&!etat.age?' disabled':''}>${esc(t('envoyer'))}</button>`
      :`<button type="button" class="sr-cta" data-act="connecter">${esc(t('seConnecter'))}</button>`;
    $('.sr-zone',wrap).innerHTML=`
      <header class="sr-tete">
        <div class="sr-sur"><span>${esc(etat.nomSpot)}</span></div>
        <h2 id="srTitre" tabindex="-1">${esc(t('partageTitre'))}</h2>
        <p class="sr-sous">${esc(t('partageSous'))}</p>
        <button type="button" class="sr-x" data-act="fermer" aria-label="${esc(t('fermer'))}">${IC.x}</button>
      </header>
      <div class="sr-corps">${resume(s.retour)}${corps}</div>
      <footer class="sr-pied">${pied}<button type="button" class="sr-lien" data-act="fermer">${esc(t('plusTard'))}</button></footer>`;
    $$('input[type=checkbox]',wrap).forEach(i=>i.addEventListener('change',()=>{
      if(i.dataset.act==='age'){etat.age=i.checked;const b=$('[data-act="envoyer"]',wrap);if(b)b.disabled=!i.checked;}
      if(i.dataset.act==='signer')etat.signe=i.checked;
    }));
    entrer();focusTitre();
  }
  /* Aperçu compact d'un retour (ce que la session contient), sans texte superflu. */
  function resume(r){
    const choix=Object.entries(r.choix||{}).map(([q,v])=>`<span>${esc(t(q+'.'+v))}</span>`).join('');
    const al=(r.alertes||[]).map(id=>`<span class="is-alerte">${esc(t('a.'+id))}</span>`).join('');
    const pts=(r.points||[]).map(id=>`<span>${esc(t('p.'+id))}</span>`).join('');
    const quand=dateCourte(r.date)+', '+t('moment.'+r.moment).toLowerCase();
    return `<div class="sr-resume">
      <div class="sr-resume-tete"><b>${esc(t('act.'+r.activite))}</b><span>${esc(quand)}</span><span class="sr-mini-vagues" aria-label="${r.note} / 5">${[1,2,3,4,5].map(i=>`<i class="${i<=r.note?'on':''}"></i>`).join('')}</span></div>
      <div class="sr-resume-tags">${al}${choix}${pts}${choix||al||pts?'':`<span>${esc(t('aucunChoix'))}</span>`}</div>
      <div class="sr-resume-ressenti">${esc(t('ressenti.'+r.ressenti))}</div>
      ${r.conseil?`<p class="sr-resume-conseil">${lang()==='en'?'“':'« '}${esc(r.conseil)}${lang()==='en'?'”':' »'}</p>`:''}
      ${etat&&etat.urls&&etat.urls.length?`<div class="sr-resume-photos">${etat.urls.map(u=>`<img src="${esc(u)}" alt="">`).join('')}</div>`:''}
    </div>`;
  }
  const LOC={fr:'fr-FR',en:'en-US',es:'es-ES'};
  function dateCourte(d){try{return new Date(d+'T12:00:00').toLocaleDateString(LOC[lang()]||'en-US',{weekday:'short',day:'numeric',month:'short'});}catch(_){return d;}}

  async function partager(){
    const s=trouver(etat.cle);if(!s||!s.retour)return;
    const accepte=reglesAcceptees()||!!(etat.profil&&etat.profil.aJour);
    if(!accepte&&!etat.age){vuePartage(t('err.regles_requises'));return;}
    const b=$('[data-act="envoyer"]',wrap);if(b){b.disabled=true;b.classList.add('is-busy');}
    const res=await envoyer({id:s.retour.id,cle:etat.cle,spot:s.id,signe:etat.signe===true&&!!(etat.profil&&etat.profil.pseudo),profil:!accepte});
    if(!wrap)return;
    if(res.etat==='envoye'){
      const plus=[s.retour.photos?t('photosVerif'):'',s.retour.conseil?t('conseilVerif'):''].filter(Boolean).join(' ');
      window.toast?.(t('envoye')+(plus?' '+plus:''),4200);fermer();return;
    }
    if(res.etat==='file'){window.toast?.(res.raison==='retours_pleins'?t('err.retours_pleins'):t('enFile'),3600);fermer();return;}
    if(res.raison==='regles_requises'&&etat.profil)etat.profil.aJour=false;
    vuePartage(t('err.'+res.raison)!=='err.'+res.raison?t('err.'+res.raison):t('err.autre'));
  }

  /* Un envoi : 1. profil public (règles et case 15 ans et plus, la première fois) ; 2. le retour ; 3. ses photos.
     L'état est rangé dans la session du carnet ; ce qui n'a pas pu partir attend dans la file. */
  async function envoyer(item){
    const s=trouver(item.cle);if(!s||!s.retour)return {etat:'refuse',raison:'autre'};
    let res=null;
    const srv=navigator.onLine?await etatServeur():{ouvert:true};
    if(!navigator.onLine)res={etat:'file',raison:'reseau'};
    else if(!srv.ouvert)res={etat:'prive',raison:'retours_fermes'};
    if(!res&&item.profil){
      const r=await appel('/profil/moi',{method:'PUT',body:{regles:versionRegles(),age15:true}});
      if(r.status===200){writeJSON(REGLES_KEY,{v:versionRegles(),age:true,le:Date.now()});item={...item,profil:false};}
      else res=M.lireReponse(r.status,r.data);
    }
    if(!res&&!item.photosSeules){
      const payload=M.versServeur(s.retour,{spot:item.spot,signe:item.signe,regles:versionRegles()});
      const r=await appel('/retours',{method:'POST',body:payload});res=M.lireReponse(r.status,r.data);
      if(res.raison==='regles_requises')try{localStorage.removeItem(REGLES_KEY);}catch(_){}
    }else if(!res)res={etat:'envoye'};
    const avant=s.retour.partage||{};
    let photos=Number(avant.photos)||0;
    if(res.etat==='envoye'&&s.retour.photos>photos&&srv.photos){
      photos=await envoyerPhotos(s.retour,photos);
      if(photos<0){photos=-photos-1;res={...res,photosReseau:true};}
    }
    const p={etat:res.etat==='prive'?undefined:res.etat,le:Date.now()};
    if(res.raison)p.raison=res.raison;if(res.conseil||avant.conseil)p.conseil=res.conseil||avant.conseil;if(item.signe)p.signe=true;if(photos)p.photos=photos;
    if(p.etat)s.retour.partage=p;else delete s.retour.partage;
    let file=readJSON(FILE_KEY,[]);
    const garder=res.etat==='file'||res.photosReseau;
    file=garder?M.fileAjouter(file,{id:item.id,cle:item.cle,spot:item.spot,signe:item.signe===true,profil:item.profil===true,photosSeules:res.etat==='envoye',le:Date.now()}):M.fileRetirer(file,item.id);
    writeJSON(FILE_KEY,file);
    enregistrer();
    return res;
  }
  /* Photos : demande d'une place (POST /retours/photos/demande), puis envoi de l'image (PUT, corps brut). Invisibles au
     public tant que le fondateur ne les a pas validées. Rend le nombre de photos envoyées ; -(n+1) si le réseau a coupé. */
  async function envoyerPhotos(r,deja){
    const blobs=await photosDe(r.id,r.photos);
    let n=deja;
    for(let i=deja;i<blobs.length;i++){
      const b=blobs[i];
      const d=await appel('/retours/photos/demande',{method:'POST',body:{retour:r.id,type:'image/jpeg',octets:b.size}});
      if(d.status===0)return -(n+1);
      if(d.status!==201||!d.data||typeof d.data.envoi!=='string'||!d.data.envoi.startsWith('/api/v1/'))break;
      const e=await appel(d.data.envoi.slice(7),{method:'PUT',brut:b.type==='image/jpeg'?b:new Blob([b],{type:'image/jpeg'})});
      if(e.status===0)return -(n+1);
      if(e.status!==200)break;
      n++;
    }
    return n;
  }
  /* Reprise de la file au retour du réseau ou au démarrage (sans rien afficher sur l'accueil). */
  let vidage=null;
  function vider(){
    if(vidage||!serveurPossible()||!compteLie()||!navigator.onLine)return vidage;
    const file=readJSON(FILE_KEY,[]);if(!file.length)return null;
    vidage=(async()=>{for(const it of file){const res=await envoyer(it);if(res.etat==='file'&&(res.raison==='reseau'||res.raison==='retours_pleins'))break;}})().finally(()=>{vidage=null;});
    return vidage;
  }

  /* ---------- ouverture ---------- */
  function ouvrir(session,{apres,etape}={}){
    if(!session)return false;
    const k=cle(session),sp=spotDe(session);
    const activites=sp&&typeof spotSports==='function'?spotSports(sp).filter(a=>M.ACTIVITES.includes(a)):[];
    const niveau=typeof chosenLevel!=='undefined'?chosenLevel:null;
    const r=session.retour?M.normaliser(session.retour):M.brouillon({session,activites,niveau,now:Date.now(),id:M.nouvelId(rand)});
    if(!activites.includes(r.activite))activites.unshift(r.activite);
    cadre();
    etat={cle:k,spotId:session.id,nomSpot:nomSpot(session),activites,r,etape:etape||1,blobs:[],urls:[],ouvert:null,apres,age:false,signe:false};
    if(session.retour&&r.photos)photosDe(r.id,r.photos).then(bs=>{if(!etat||etat.cle!==k)return;etat.blobs=bs;etat.urls=bs.map(b=>URL.createObjectURL(b));if(etat.etape===4)vueEtape();});
    vueEtape();focusTitre();
    return true;
  }
  /* Après « J'ai surfé ici » : la feuille monte sur la fiche ; « apres » est appelé à la fermeture. */
  function proposer(session,opts){return ouvrir(session,opts);}
  /* ---------- un retour déjà partagé : son état sur le serveur, et « Retirer de la tribu » ---------- */
  let miensMem=null;
  async function lireMiens(force){
    if(!serveurPossible()||!compteLie())return null;
    if(!force&&miensMem&&Date.now()-miensMem.t<6e4)return miensMem.v;
    const r=await appel('/retours/miens');
    if(r.status!==200)return null;
    miensMem={t:Date.now(),v:M.lireMiens(r.data)};
    return miensMem.v;
  }
  /* Range l'état lu (masqué, conseil refusé…) dans le carnet ; rend true si quelque chose a changé. */
  function rangerStatuts(miens){
    let change=false;
    for(const s of carnet()){
      const p=s&&s.retour&&s.retour.partage;if(!p||p.etat!=='envoye'||!miens[s.retour.id])continue;
      const n=M.appliquerStatut(p,miens[s.retour.id]);
      if(JSON.stringify(n)!==JSON.stringify(p)){s.retour.partage=n;change=true;}
    }
    return change;
  }
  /* Au passage sur le Profil : le carnet montre « Masquée » si la modération a masqué un retour partagé. */
  async function majStatuts(){
    if(!carnet().some(s=>s&&s.retour&&s.retour.partage&&s.retour.partage.etat==='envoye'))return;
    const m=await lireMiens(false);if(m&&rangerStatuts(m))enregistrer();
  }
  addEventListener('ocean:navigate',e=>{if(e.detail==='profile')majStatuts().catch(()=>{});});

  function statutHtml(st){
    if(!st)return `<p class="sr-aide">${esc(t('statutIndispo'))}</p>`;
    const m=x=>t('m.'+(x||'autre'));
    const l=[];
    l.push(st.etat==='masque'?`<li class="is-alerte">${esc(t('st.masque',m(st.motif)))}</li>`:`<li class="is-ok">${esc(t('st.visible'))}</li>`);
    if(st.conseil==='attente'||st.conseil==='publie')l.push(`<li>${esc(t('st.conseil.'+st.conseil))}</li>`);
    if(st.conseil==='refuse'||st.conseil==='masque')l.push(`<li class="is-alerte">${esc(t('st.conseil.'+st.conseil,m(st.motif)))}</li>`);
    if(st.photos.validees)l.push(`<li>${esc(t('st.photos.validees',st.photos.validees))}</li>`);
    if(st.photos.attente)l.push(`<li>${esc(t('st.photos.attente',st.photos.attente))}</li>`);
    for(const x of st.photos.refusees)l.push(`<li class="is-alerte">${esc(t('st.photos.refusee',m(x)))}</li>`);
    return `<ul class="sr-statut">${l.join('')}</ul>`;
  }
  function vueStatut(s){
    cadre();
    etat={cle:cle(s),spotId:s.id,nomSpot:nomSpot(s),activites:[],r:null,etape:6,blobs:[],urls:[],ouvert:null,age:false,signe:false,confirmer:false};
    const lie=compteLie();
    $('.sr-zone',wrap).innerHTML=`
      <header class="sr-tete">
        <div class="sr-sur"><span>${esc(etat.nomSpot)}</span></div>
        <h2 id="srTitre" tabindex="-1">${esc(t('statutTitre'))}</h2>
        <p class="sr-sous">${esc(t('statutSous'))}</p>
        <button type="button" class="sr-x" data-act="fermer" aria-label="${esc(t('fermer'))}">${IC.x}</button>
      </header>
      <div class="sr-corps">${resume(s.retour)}<div class="sr-statut-zone" aria-live="polite">${lie?`<p class="sr-aide">${esc(t('chargement'))}</p>`:`<p class="sr-msg is-info">${esc(t('compteRequis'))}</p>`}</div>
        <p class="sr-aide sr-retirer-aide" hidden>${esc(t('retirerAide'))}</p></div>
      <footer class="sr-pied">${lie?`<button type="button" class="sr-cta is-doux" data-act="retirer">${esc(t('retirer'))}</button>`:`<button type="button" class="sr-cta" data-act="connecter">${esc(t('seConnecter'))}</button>`}<button type="button" class="sr-lien" data-act="fermer">${esc(t('fermer'))}</button></footer>`;
    entrer();focusTitre();
    if(!lie)return;
    const k=etat.cle;
    lireMiens(true).then(m=>{
      if(!etat||etat.cle!==k||etat.etape!==6)return;
      const st=m?m[s.retour.id]:null;
      const z=$('.sr-statut-zone',wrap);if(z)z.innerHTML=statutHtml(st||null);
      if(m&&rangerStatuts(m))enregistrer();
    }).catch(()=>{});
  }
  /* Deux gestes : le premier montre ce qui va se passer, le second retire (POST /retours/retirer, photos comprises). */
  async function retirer(b){
    const s=trouver(etat.cle);if(!s||!s.retour)return;
    if(!etat.confirmer){
      etat.confirmer=true;b.textContent=t('retirerConfirmer');b.classList.remove('is-doux');b.classList.add('is-danger');
      const a=$('.sr-retirer-aide',wrap);if(a)a.hidden=false;return;
    }
    b.disabled=true;b.classList.add('is-busy');
    const r=await appel('/retours/retirer',{method:'POST',body:{id:s.retour.id}});
    if(!wrap)return;
    if(r.status===200||r.status===404){
      delete s.retour.partage;
      writeJSON(FILE_KEY,M.fileRetirer(readJSON(FILE_KEY,[]),s.retour.id));
      miensMem=null;enregistrer();
      window.toast?.(t('retire'),3600);fermer();return;
    }
    b.disabled=false;b.classList.remove('is-busy');
    window.toast?.(r.status===401?t('err.compte'):t('err.autre'),3600);
  }

  /* Depuis le carnet : session partagée → son état et « Retirer de la tribu » ; racontée → aperçu (et partage si ouvert) ;
     sinon la feuille. */
  async function depuisCarnet(k){
    const s=trouver(k);if(!s)return;
    if(!s.retour){if(M.peutRaconter(s,Date.now()))ouvrir(s);return;}
    if(s.retour.partage&&s.retour.partage.etat==='envoye'){vueStatut(s);return;}
    ouvrir(s,{etape:4});
    const ok=await ouvert(s.id);
    if(!etat||etat.cle!==k)return;
    etat.ouvert=ok;if(ok)vueEtape();
  }
  /* Repère du carnet (Profil) : bouton « Raconter » pendant 30 jours, sinon l'état du retour. */
  function carnetHtml(s){
    const e=M.etatCarnet(s,Date.now());if(!e)return '';
    const k=esc(cle(s));
    if(e==='a_raconter')return `<button type="button" class="sr-carnet is-raconter" data-sr-cle="${k}"${NT}>${esc(t('raconter'))}</button>`;
    const n=s.retour.note||0;
    return `<button type="button" class="sr-carnet is-${e}" data-sr-cle="${k}"${NT} aria-label="${esc(t('carnet.'+e))}, ${n} / 5"><span class="sr-mini-vagues" aria-hidden="true">${[1,2,3,4,5].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</span><span>${esc(t('carnet.'+e))}</span></button>`;
  }
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-sr-cle]');if(!b||b.closest('.sr-wrap'))return;e.preventDefault();e.stopPropagation();depuisCarnet(b.dataset.srCle);},true);

  addEventListener('online',()=>{vider();});
  const plusTard=()=>setTimeout(()=>{try{vider();}catch(_){}},4000);
  if(window.OceanBoot&&typeof OceanBoot.after==='function')OceanBoot.after(plusTard);else addEventListener('ocean:home-ready',plusTard,{once:true});

  window.OceanSessionRetour={proposer,ouvrir,carnetHtml,depuisCarnet,vider,fermer,isOpen:()=>!!wrap,
    _test:{ouvert,compteLie,reglesAcceptees,serveurPossible}};
})();
