/* Ocean Buddy : « Ils y étaient », la partie visible de la tribu sur la fiche d'un spot et dans le Profil.
   - Chapitre « Ils y étaient » dans la fiche en pages (après Sécurité) : bandeau « Au-dessus de tes repères » (jamais
     fermable), synthèse en grands chiffres et pastilles, filtre de niveau, retours récents (cartes OBUI, ui-tribu.js) avec
     photos validées, « Merci, ça m'a aidé », menu ⋯ Signaler / Masquer cet auteur ; spot sans retour : « Sois le premier à
     raconter », qui ouvre la feuille « Raconte ta session » (session-retour.js).
   - Carte « Sur place ces dernières 24 h » dans Conditions, sous le bloc « Maintenant », seulement s'il y a des retours
     frais ; une ligne « Signalé par des membres ce mois-ci » dans Sécurité, « Non vérifié ».
   - Passeport public (pseudo, activités, niveau, tampons des spots, retours, badge Membre fondateur), ouvert depuis
     l'auteur d'un retour signé ; « Mon profil public » dans le Profil.
   - FERMÉ par défaut : tant que GET /api/v1/retours/etat ne répond pas ouvert:true, rien de tout cela n'existe à l'écran
     (la fiche garde ses six chapitres, l'ancienne ligne « Une info fausse ou qui manque » reste). App iPhone : fermé tant
     que le pont natif n'a pas la capacité « retours » (version App Store à venir).
   - Règle d'or : un retour ajoute de la prudence, jamais n'en retire. Ce fichier ne touche ni au niveau du spot, ni à la
     jauge de danger, ni au verdict, ni au classement ; il ne fait que lire SpotFitModel.fit pour placer la prudence d'abord.
   - Démo locale : http://localhost…/?retours=demo charge tests/fixtures/spot-retours-demo.js (jamais servi en production).
   Modèle et textes (fr, en, es) : spot-retours-model.js. Styles : spot-retours.css. Rien n'est écrit sur l'accueil. */
(()=>{
  'use strict';
  const M=window.OceanSpotRetoursModel;
  if(!M||window.OceanSpotRetours)return;
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lang=()=>{const l=String((window.OB_I18N&&OB_I18N.lang)||document.documentElement.lang||'fr').slice(0,2);return M.LANGS.includes(l)?l:'en';};
  const t=(k,...v)=>M.t(lang(),k,...v);
  const NT='translate="no" data-no-i18n';
  const noI18n=el=>{el.setAttribute('translate','no');el.setAttribute('data-no-i18n','');el.lang=lang();return el;};
  const readJSON=(k,d,st=localStorage)=>{try{const v=JSON.parse(st.getItem(k)||'null');return v==null?d:v;}catch(_){return d;}};
  const writeJSON=(k,v,st=localStorage)=>{try{st.setItem(k,JSON.stringify(v));}catch(_){}};
  /* Clés : préférences de la personne (suivent l'effacement des données « oceanbuddy_ ») ; cache de lecture en « ob_ »
     (trop gros pour la copie native, effacé par privacy.js). */
  /* Masques : MASQUES_KEY garde les empreintes publiques masquées sur CET appareil (filtre immédiat, même sans compte) ;
     ATTENTE_KEY les ids de retours masqués sans compte, envoyés à POST /blocages {retour} à la connexion. Le serveur
     retrouve l'auteur lui-même et filtre la lecture : l'empreinte d'un retour non signé est propre à ce retour. */
  const MASQUES_KEY='oceanbuddy_retours_masques_v1',ATTENTE_KEY='oceanbuddy_retours_masques_attente_v1',MERCIS_KEY='oceanbuddy_retours_mercis_v1',CACHE_KEY='ob_retours_cache_v1';
  const ETAT_KEY='ob_retours_ouvert_vue',DEMO_KEY='ob_retours_demo',ESSAI_KEY='ob_retours_essai';
  const reduced=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- où les retours peuvent vraiment être lus ---------- */
  const native=()=>!!window.OceanMobile?.native;
  const local=()=>location.protocol==='http:'&&['localhost','127.0.0.1'].includes(location.hostname);
  function drapeau(nom,cle){
    if(!local())return false;
    try{if(new RegExp('(?:^|[?&])retours='+nom+'(?:&|$)').test(location.search))sessionStorage.setItem(cle,'1');return sessionStorage.getItem(cle)==='1';}catch(_){return false;}
  }
  const demo=()=>drapeau('demo',DEMO_KEY);
  const essai=()=>drapeau('essai',ESSAI_KEY);
  const nativePossible=()=>native()&&window.OceanMobile.capabilities?.retours===true&&typeof window.OceanMobile.account?.request==='function';
  const serveurPossible=()=>demo()||(native()?nativePossible():((location.protocol==='https:'&&location.hostname==='oceanbuddy.app')||essai()));

  /* Démo locale : faux serveur chargé à la demande, seulement sur localhost avec ?retours=demo. */
  let demoP=null;
  function demoServeur(){
    if(window.OceanSpotRetoursDemo)return Promise.resolve(window.OceanSpotRetoursDemo);
    if(!demoP)demoP=new Promise(ok=>{const s=document.createElement('script');s.src='tests/fixtures/spot-retours-demo.js';s.onload=()=>ok(window.OceanSpotRetoursDemo||null);s.onerror=()=>ok(null);document.head.append(s);});
    return demoP;
  }
  /* { status, data } ; status 0 quand rien n'a pu partir. */
  async function appel(path,{method='GET',body}={}){
    if(!serveurPossible())return {status:404,data:null};
    if(demo()){const d=await demoServeur();if(!d)return {status:0,data:null};await new Promise(r=>setTimeout(r,120));return d.repondre(path,{method,body:body===undefined?undefined:JSON.parse(JSON.stringify(body))});}
    if(native()){
      try{return {status:200,data:await window.OceanMobile.account.request(path,{method,body})};}
      catch(e){return {status:Number(e&&e.status)||0,data:e&&e.code?{error:e.code}:null};}
    }
    const go=async()=>{
      const o={method,credentials:'same-origin',cache:method==='GET'?'default':'no-store',headers:{'content-type':'application/json','x-ob-csrf':'1'}};
      if(body!==undefined)o.body=JSON.stringify(body);
      if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)o.signal=AbortSignal.timeout(15000);
      const r=await fetch('/api/v1'+path,o);return {status:r.status,data:await r.json().catch(()=>null)};
    };
    try{
      let r=await go();
      if(r.status===401&&method!=='GET'){const f=await fetch('/api/v1/auth/refresh',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json','x-ob-csrf':'1'},body:'{}'}).catch(()=>null);if(f&&f.ok)r=await go();}
      return r;
    }catch(_){return {status:0,data:null};}
  }
  /* Le serveur dit-il « ouvert » ? Réponse gardée 5 minutes ; fermé par défaut. */
  let etatMem=null;
  async function etatServeur(){
    if(!serveurPossible())return {ouvert:false};
    const now=Date.now();
    if(etatMem&&now-etatMem.t<3e5)return etatMem.v;
    const r=await appel('/retours/etat');
    const v=r.status===200?M.lireEtat(r.data):{ouvert:false};
    etatMem={t:now,v};writeJSON(ETAT_KEY,etatMem,sessionStorage);
    return v;
  }
  const compteLie=()=>{if(demo())return !!window.OceanSpotRetoursDemo?.compte;try{return !!(window.OceanAccount?.state?.().linked);}catch(_){return false;}};
  /* Photo validée : relative au site ; dans l'app, l'adresse publique ; en démo, une image du dépôt. */
  function urlPhoto(p){
    if(demo())return window.OceanSpotRetoursDemo?.photo?.(p.id)||'';
    return native()?'https://oceanbuddy.app'+p.url:p.url;
  }

  /* ---------- lecture d'un spot (cache 60 s en mémoire, dernière réponse gardée pour le hors-ligne) ---------- */
  const lectures=new Map();
  async function lire(spot,niveau,apres){
    const k=spot+'|'+(niveau||'tous')+'|'+(apres||'');
    const m=lectures.get(k);if(m&&Date.now()-m.t<6e4)return m.v;
    const q='/retours?spot='+encodeURIComponent(spot)+(niveau&&niveau!=='tous'?'&niveau='+niveau:'')+(apres?'&apres='+encodeURIComponent(apres):'')+'&n='+M.PAGE;
    const r=await appel(q);
    let v=r.status===200?M.lireLecture(r.data):null;
    if(!v&&!apres&&r.status===0){const c=readJSON(CACHE_KEY,{});const e=c[k];if(e&&e.v)v={...M.lireLecture(e.v),horsLigne:e.t};}
    if(!v)v={ouvert:false};
    if(r.status===200&&!apres&&v.ouvert){const c=readJSON(CACHE_KEY,{});c[k]={t:Date.now(),v:r.data};const ks=Object.keys(c).sort((a,b)=>c[b].t-c[a].t);ks.slice(30).forEach(x=>delete c[x]);writeJSON(CACHE_KEY,c);}
    lectures.set(k,{t:Date.now(),v});
    return v;
  }
  const masques=()=>{const l=readJSON(MASQUES_KEY,[]);return Array.isArray(l)?l.filter(h=>typeof h==='string'):[];};
  const enAttente=()=>{const l=readJSON(ATTENTE_KEY,[]);return Array.isArray(l)?l.filter(x=>M.ridValide(x)):[];};
  const mesMercis=()=>new Set(readJSON(MERCIS_KEY,[]));
  /* Masques gardés par le serveur (clés opaques, jamais des empreintes publiques) : servent au compte et à « Tout réafficher ». */
  let masquesServeur=[],blocagesLus=false;
  async function syncBlocages(){
    if(!compteLie())return;
    const attente=enAttente();
    if(blocagesLus&&!attente.length)return;
    blocagesLus=true;
    let r=null;
    for(const id of attente){
      r=await appel('/blocages',{method:'POST',body:{retour:id,masque:true}});
      if(r.status===0||r.status===401||r.status===429||r.status>=500)break;
      writeJSON(ATTENTE_KEY,enAttente().filter(x=>x!==id));
    }
    if(attente.length)lectures.clear();
    if(!r||r.status!==200)r=await appel('/blocages');
    if(r.status===200&&r.data&&Array.isArray(r.data.auteurs))masquesServeur=r.data.auteurs.filter(h=>typeof h==='string'&&/^[0-9a-f]{20}$/.test(h)).slice(0,500);
  }

  /* ---------- contexte du spot ouvert ---------- */
  const spotDe=id=>typeof SPOTS!=='undefined'?SPOTS.find(s=>s.id===id)||null:null;
  const connu=s=>!!s&&!s.custom&&!s.archived;
  const niveauPerso=()=>typeof chosenLevel!=='undefined'&&M.NIVEAUX.includes(chosenLevel)?chosenLevel:null;
  function contexte(s){
    let gaugeN=null,fitKind=null;
    try{gaugeN=typeof dangerGauge==='function'?dangerGauge(s).n:null;}catch(_){}
    try{fitKind=window.SpotFitModel?SpotFitModel.fit(s.level,gaugeN,niveauPerso()).kind:null;}catch(_){}
    let act=null;try{act=typeof detailAct==='function'?detailAct(s):(typeof spotSports==='function'?spotSports(s)[0]:null);}catch(_){}
    return {gaugeN,fitKind,userLevel:niveauPerso(),act};
  }

  /* ---------- montage et démontage sur la fiche ---------- */
  let cur=null; /* {spot, lect, filtre, liste, suite} */
  let jeton=0;
  function demonter(){
    cur=null;
    $$('#detail [data-srt]').forEach(e=>e.remove());
    try{if(typeof detailChapterSet==='function')detailChapterSet('retours',null);}catch(_){}
    const d=$('#detail');if(d&&d.dataset.page==='retours'&&typeof detailShowPage==='function')detailShowPage('',{instant:true,noFocus:true});
  }
  /* Appelé par openSpot (app.js) à chaque ouverture de fiche, à la place de l'ancien OceanCommunity.mountSpot. */
  function mountSpot(id){
    const n=++jeton;
    demonter();
    try{window.OceanCommunity?.mountSpot?.(id);}catch(_){}
    const s=spotDe(id);if(!connu(s)||!serveurPossible())return;
    (async()=>{
      const e=await etatServeur();
      if(n!==jeton||!e.ouvert)return;
      syncBlocages();
      const ctx=contexte(s),filtre=M.filtreDefaut(ctx.userLevel);
      const lect=await lire(id,filtre);
      if(n!==jeton||!lect.ouvert)return;
      /* Le filtre de niveau ne touche que la liste ; la synthèse, elle, porte sur tous les niveaux. */
      const tous=filtre==='tous'?lect:await lire(id,'tous');
      if(n!==jeton)return;
      cur={spot:id,s,ctx,lect:tous,filtre,liste:lect.recents,suite:lect.suite};
      poser();
    })().catch(err=>{try{console.warn('retours',err);}catch(_){}});
  }
  function poser(){
    if(!cur)return;
    try{if(typeof detailChapterSet==='function')detailChapterSet('retours',t('titre'),'securite');}catch(_){}
    poserOnglet();poserEntree();poserChapitre();poser24h();poserSecurite();
  }
  function poserOnglet(){
    const bar=$('#dTabs');if(!bar||$('.dtab[data-cat="retours"]',bar))return;
    const b=noI18n(document.createElement('button'));b.type='button';b.className='dtab';b.dataset.cat='retours';b.dataset.srt='';b.textContent=t('titre');
    b.addEventListener('click',()=>{if(typeof showDetailCat==='function')showDetailCat('retours');});
    const sec=$('.dtab[data-cat="securite"]',bar);if(sec)sec.after(b);else bar.append(b);
  }
  /* Accueil de la fiche : une rangée sous les six médaillons, avec les visages de ceux qui y étaient. */
  function poserEntree(){
    const meds=$('#dStart .px-meds');if(!meds)return;
    const s=cur.lect.synthese,n=s?s.retours:0,ferme=cur.lect.ferme;
    const b=noI18n(document.createElement('button'));b.type='button';b.className='srt-entree';b.dataset.srt='';
    const gens=(cur.lect.recents||[]).slice(0,3);
    const visages=gens.length?`<span class="srt-visages" aria-hidden="true">${gens.map(r=>`<i class="srt-visage${r.auteur.pseudo?'':' is-anon'}">${esc(r.auteur.pseudo?r.auteur.pseudo.charAt(0).toUpperCase():'')}</i>`).join('')}</span>`:'<span class="srt-visages is-vide" aria-hidden="true"><i class="srt-visage is-plume"></i></span>';
    const sous=ferme?t('spotFerme'):n?`${n} ${t(n>1?'c.retours':'c.retours1')}`:t('vide');
    b.innerHTML=`${visages}<span class="srt-entree-tx"><b>${esc(t('titre'))}</b><small>${esc(sous)}</small></span><svg class="srt-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
    b.addEventListener('click',()=>{if(typeof showDetailCat==='function')showDetailCat('retours');});
    meds.after(b);
  }

  /* ---------- le chapitre ---------- */
  const IC={
    alerte:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 21 20H3z"/><path d="M12 10v4M12 17.5v.01"/></svg>',
    vague:'<svg viewBox="0 0 32 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M2 12Q5.5 6 9 12T16 12T23 12T30 12"/></svg>',
    x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  function bandeauHtml(b){
    if(!b)return '';
    return `<div class="srt-bandeau is-${esc(b.kind)}" role="note">
      <span class="srt-bandeau-ic">${IC.alerte}</span>
      <div><b>${esc(t('bandeau.titre'))}</b><p>${b.danger?esc(t('bandeau.danger',b.danger))+' ':''}${esc(t('bandeau.texte'))}</p>
      <button type="button" class="srt-lien" data-srt-act="securite">${esc(t('voirSecurite'))}</button></div></div>`;
  }
  function chiffreHtml(c){
    const L=lang();
    if(c.id==='foule')return `<div class="srt-chiffre"><b>${esc(M.valeur(L,'foule',c.valeur))}</b><span>${esc(t('c.foule'))}</span></div>`;
    if(c.id==='combi')return `<div class="srt-chiffre"><b>${esc(M.valeur(L,'combi',c.valeur))}</b><span>${esc(t(c.base==='mois'?'c.combi':'c.combiAnnee'))}</span></div>`;
    return `<div class="srt-chiffre"><b>${esc(M.valeur(L,c.id,c.valeur))}</b><span>${esc(t('c.'+c.id))}</span></div>`;
  }
  /* La note : une ligne de texte sobre (jamais de grand chiffre ni de jauge) ; rien sous 5 retours (le modèle ne la donne pas). */
  function noteLigneHtml(v){
    const n=v.chiffres.find(c=>c.id==='note'),r=v.chiffres.find(c=>c.id==='retours');
    return n&&r?`<p class="srt-note-ligne">${esc(t('note.ligne',M.nombre(lang(),n.valeur),r.valeur))}</p>`:'';
  }
  const securite=()=>{const l=window.OBUI&&OBUI._labels&&OBUI._labels.ALERTES_SECURITE;return l?Object.keys(l):M.ALERTES_SECURITE;};
  const estSecurite=k=>securite().includes(k);
  const pastilles=(l,pre,alerte)=>(alerte?l.slice().sort((a,b)=>estSecurite(b.id)-estSecurite(a.id)):l).map(x=>{const sec=alerte&&estSecurite(x.id);return `<li class="srt-pastille${sec?' is-alerte':''}">${sec?IC.alerte:''}<span>${esc(t(pre+x.id))}</span><b>${x.n}</b></li>`;}).join('');
  function blocHtml(b,v){
    if(b==='chiffres')return v.chiffres.length?noteLigneHtml(v)+(v.chiffres.some(c=>c.id!=='note'&&c.id!=='retours')?`<div class="srt-chiffres">${v.chiffres.filter(c=>c.id!=='note'&&c.id!=='retours').map(chiffreHtml).join('')}</div>`:''):'';
    if(b==='alertes')return v.alertes.length?`<section class="srt-bloc"><h4>${esc(t('alertes'))}</h4><ul class="srt-pastilles">${pastilles(v.alertes,'a.',true)}</ul></section>`:'';
    if(b==='points')return v.points.length?`<section class="srt-bloc"><h4>${esc(t('points'))}</h4><ul class="srt-pastilles">${pastilles(v.points,'p.',false)}</ul></section>`:'';
    if(b==='ressenti'&&v.ressenti){const r=v.ressenti,pc=x=>Math.round(x/r.total*100);
      return `<section class="srt-bloc srt-ressenti"><h4>${esc(t('ressenti.titre',t('pluriel.'+r.niveau)))}</h4>
        <div class="srt-barre" role="img" aria-label="${esc(t('ressenti.ligne',r.trop,r.total))}"><i class="is-cordes" style="flex-grow:${r.cordes}"></i><i class="is-limite" style="flex-grow:${r.limite}"></i><i class="is-trop" style="flex-grow:${r.trop}"></i></div>
        <ul class="srt-legende"><li><i class="is-cordes"></i>${esc(t('res.cordes'))} <b>${r.cordes}</b></li><li><i class="is-limite"></i>${esc(t('res.limite'))} <b>${r.limite}</b></li><li><i class="is-trop"></i>${esc(t('res.trop'))} <b>${r.trop}</b></li></ul></section>`;}
    return '';
  }
  function filtreHtml(){
    return `<div class="srt-filtre" role="group" aria-label="${esc(t('filtreNiveau'))}">${['tous',...M.NIVEAUX].map(n=>`<button type="button" class="srt-chip" data-srt-niveau="${n}" aria-pressed="${cur.filtre===n}">${esc(n==='tous'?t('niv.tous'):t('niveau.'+n))}</button>`).join('')}</div>`;
  }
  function piedHtml(){
    return `<footer class="srt-pied"><p>${esc(t('pied'))}</p><p>${esc(t('probleme'))} <button type="button" class="srt-lien" data-avis-open="spot" data-avis-spot="${esc(cur.spot)}">${esc(t('ecris'))}</button></p></footer>`;
  }
  function poserChapitre(){
    const pages=$('#dPages');if(!pages)return;
    let box=$('#dPages>.dcat[data-cat="retours"]');
    if(!box){box=noI18n(document.createElement('div'));box.className='dcat srt';box.dataset.cat='retours';box.dataset.srt='';
      const sec=$('#dPages>.dcat[data-cat="securite"]');if(sec)sec.after(box);else pages.append(box);
      box.addEventListener('click',onChapitre);}
    const v=M.vueChapitre(cur.lect,{...cur.ctx,filtre:cur.filtre,masques:masques()});
    const tete=`<h3 class="fx-title srt-titre">${esc(t('titre'))}</h3>${bandeauHtml(v.bandeau)}`;
    const hors=cur.lect.horsLigne?`<p class="srt-note">${esc(new Date(cur.lect.horsLigne).toLocaleDateString(lang()==='en'?'en-US':lang()==='es'?'es-ES':'fr-FR',{day:'numeric',month:'short'}))}</p>`:'';
    if(v.etat==='spot_ferme'){box.innerHTML=tete+`<p class="srt-ligne">${esc(t('spotFerme'))}</p>`+piedHtml();return;}
    if(v.etat==='vide'){
      box.innerHTML=tete+'<div class="srt-vide"></div>'+piedHtml();
      $('.srt-vide',box).append(videEtat(false));
      return;
    }
    box.innerHTML=tete+hors+v.blocs.map(b=>blocHtml(b,v)).join('')+filtreHtml()+'<div class="srt-liste" aria-live="polite"></div>'
      +(cur.suite?`<button type="button" class="srt-plus" data-srt-act="plus">${esc(t('voirPlus'))}</button>`:'')
      +'<div class="srt-raconter"></div>'+piedHtml();
    remplirListe();
    $('.srt-raconter',box).append(videEtat(true));
    if(!reduced())box.classList.add('is-entre');
  }
  /* « Sois le premier à raconter » (ou, en pied d'un chapitre rempli, l'invitation compacte à raconter la sienne). */
  function videEtat(compact){
    const opts={title:compact?t('raconter'):t('vide'),text:compact?'':t('videTexte'),action:t('raconter'),onAction:raconter,compact};
    const el=window.OBUI?OBUI.emptyState(opts):Object.assign(document.createElement('button'),{type:'button',className:'srt-cta',textContent:t('raconter'),onclick:raconter});
    if(compact){el.classList.add('srt-invite');const b=$('.obt-btn',el);if(b){b.textContent=t('raconter');$('.obt-empty-title',el)?.remove();}}
    return noI18n(el);
  }
  /* Ouvre la feuille « Raconte ta session » : une session récente sur ce spot si elle existe, sinon « J'ai surfé ici ». */
  function raconter(){
    if(!cur)return;
    const s=M.sessionARaconter(typeof sessions!=='undefined'?sessions:[],cur.spot,Date.now());
    if(s&&window.OceanSessionRetour?.ouvrir)OceanSessionRetour.ouvrir(s);
    else if(typeof logSession==='function')logSession();
  }
  function remplirListe(){
    const box=$('#dPages>.dcat[data-cat="retours"] .srt-liste');if(!box||!cur)return;
    const l=M.sansMasques(cur.liste,masques());
    box.replaceChildren(...(l.length?l.map(carte):[Object.assign(noI18n(document.createElement('p')),{className:'srt-ligne',textContent:t('aucunNiveau')})]));
  }
  /* Carte d'un retour : OBUI.retourCard (apparence commune), puis textes posés dans la langue de l'app. */
  const ORDRE_CHOIX=['taille','visibilite','surface','vent','eau','foule','combi','courant'];
  function carte(r){
    const L=lang(),mien=mesMercis().has(r.id);
    const choix={};for(const k of ORDRE_CHOIX)if(r.choix[k])choix[k]=r.choix[k];
    const vue={...r,choix,ressenti:null,points:r.points.slice(),photos:r.photos.map(p=>({url:urlPhoto(p)})).filter(p=>p.url),merci:r.mercis,monMerci:mien};
    if(!window.OBUI)return document.createElement('div');
    const el=OBUI.retourCard(vue,{onMerci:merci,onSignaler:signaler,onMasquer:masquer,onAuteur:r.auteur.pseudo?()=>ouvrirPasseport(r.auteur.pseudo):undefined,maxChoix:4});
    noI18n(el);
    const pseudo=$('.obt-pseudo',el);if(pseudo)pseudo.textContent=r.auteur.pseudo||t('membre');
    const fb=$('.obt-founder',el);if(fb){fb.setAttribute('aria-label',t('fondateur'));fb.title=t('fondateur');const tx=$('.obt-founder-txt',fb);if(tx)tx.textContent=t('fondateurCourt');}
    const sub=$('.obt-who-sub',el);if(sub){const q=M.quand(L,r.date,r.moment,Date.now());sub.textContent=t('niveau.'+r.auteur.niveau)+', '+q.charAt(0).toLocaleLowerCase()+q.slice(1)+', '+t('act.'+r.activite).toLowerCase();}
    $$('.obt-alerte',el).forEach((li,i)=>{li.textContent=t('a.'+r.alertes[i]);});
    $$('.obt-choix-it',el).forEach((it,i)=>{const k=Object.keys(choix)[i];const dt=$('dt',it),dd=$('dd',it);if(dt)dt.textContent=t('q.'+k);if(dd)dd.textContent=M.valeur(L,k,choix[k]);});
    let tags=$('.obt-tags',el);
    if(!tags){tags=document.createElement('ul');tags.className='obt-tags';const ref=$('.obt-conseil',el)||$('.obt-photos',el)||$('.obt-retour-foot',el);el.insertBefore(tags,ref);}
    tags.replaceChildren(...[t('res.'+r.ressenti),...r.points.map(p=>t('p.'+p))].map((x,i)=>Object.assign(document.createElement('li'),{textContent:x,className:i?'':'is-ressenti'})));
    const mt=$('.obt-merci-txt',el);if(mt)mt.textContent=t('merci');
    const more=$('.obt-more',el);if(more)more.setAttribute('aria-label',t('options'));
    const items=$$('.obt-menu-item',el);if(items[0])items[0].textContent=t('signaler');if(items[1])items[1].textContent=t('masquer');
    $$('.obt-photos img',el).forEach(img=>{img.addEventListener('click',()=>agrandir(img.src));img.setAttribute('role','button');img.tabIndex=0;});
    return el;
  }
  async function onChapitre(e){
    const b=e.target.closest('[data-srt-act],[data-srt-niveau]');if(!b||!cur)return;
    if(b.dataset.srtNiveau){
      const n=b.dataset.srtNiveau;if(n===cur.filtre)return;
      cur.filtre=n;$$('[data-srt-niveau]',this).forEach(x=>{x.setAttribute('aria-pressed',String(x.dataset.srtNiveau===n));});
      if(!reduced()){b.classList.remove('is-pop');void b.offsetWidth;b.classList.add('is-pop');}
      const spot=cur.spot,l=await lire(spot,n);if(!cur||cur.spot!==spot||cur.filtre!==n)return;
      cur.liste=l.ouvert?l.recents:[];cur.suite=l.ouvert?l.suite:null;
      const plus=$('.srt-plus',this);if(plus)plus.hidden=!cur.suite;else if(cur.suite)$('.srt-liste',this).insertAdjacentHTML('afterend',`<button type="button" class="srt-plus" data-srt-act="plus">${esc(t('voirPlus'))}</button>`);
      remplirListe();return;
    }
    const a=b.dataset.srtAct;
    if(a==='securite'&&typeof showDetailCat==='function')showDetailCat('securite');
    if(a==='plus'&&cur.suite){
      b.disabled=true;const spot=cur.spot,f=cur.filtre,l=await lire(spot,f,cur.suite);b.disabled=false;
      if(!cur||cur.spot!==spot||cur.filtre!==f||!l.ouvert)return;
      cur.liste=M.ajouterPage(cur.liste,l.recents);cur.suite=l.suite;b.hidden=!cur.suite;remplirListe();
    }
  }

  /* ---------- actions sur un retour ---------- */
  function demanderCompte(){window.toast?.(t('compteRequis'),3200);try{window.OceanAccount?.open?.();}catch(_){}}
  async function merci(r,btn){
    if(!compteLie()){demanderCompte();return;}
    const oui=btn.getAttribute('aria-pressed')!=='true',n=$('.obt-merci-n',btn),avant=Number(n&&n.textContent)||0;
    const poser=(on,k)=>{btn.classList.toggle('is-on',on);btn.setAttribute('aria-pressed',String(on));if(n)n.textContent=k?String(k):'';};
    poser(oui,Math.max(0,avant+(oui?1:-1)));
    if(!reduced()){btn.classList.remove('is-pop');void btn.offsetWidth;btn.classList.add('is-pop');}
    const res=await appel('/retours/merci',{method:'POST',body:{retour:r.id,merci:oui}});
    if(res.status===200&&res.data){writeJSON(MERCIS_KEY,M.basculerMerci([...mesMercis()],r.id,res.data.merci===true));poser(res.data.merci===true,Number(res.data.mercis)||0);r.mercis=Number(res.data.mercis)||0;}
    else{poser(!oui,avant);if(res.status===401)demanderCompte();else window.toast?.(t('erreur'));}
  }
  /* Masquer marche aussi sans compte (lecture libre) : tout de suite sur cet appareil, puis envoyé au serveur dès qu'un
     compte est connecté, pour que le masque suive la personne et couvre les autres retours de cet auteur. */
  async function masquer(r){
    writeJSON(MASQUES_KEY,[...new Set([...masques(),r.auteur.h])].slice(-500));
    remplirListe();window.toast?.(t('masque'),3200);
    if(!compteLie()){writeJSON(ATTENTE_KEY,[...new Set([...enAttente(),r.id])].slice(-100));return;}
    const res=await appel('/blocages',{method:'POST',body:{retour:r.id,masque:true}});
    if(res.status===200&&res.data&&Array.isArray(res.data.auteurs)){masquesServeur=res.data.auteurs.slice(0,500);lectures.clear();}
    else if(res.status===0||res.status===429||res.status>=500)writeJSON(ATTENTE_KEY,[...new Set([...enAttente(),r.id])].slice(-100));
  }

  /* ---------- feuilles (même cadre que « Raconte ta session », session-retour.css) ---------- */
  let feuille=null,avantFeuille=null;
  function ouvrirFeuille(html,{onClick,titreId='srtTitre'}={}){
    fermerFeuille(true);
    avantFeuille=document.activeElement;
    const w=noI18n(document.createElement('div'));w.className='sr-wrap srt-feuille';
    w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-labelledby',titreId);
    w.innerHTML=`<div class="sr-card"><div class="sr-poignee" aria-hidden="true"></div><div class="sr-zone">${html}</div></div>`;
    document.body.append(w);feuille=w;
    w.addEventListener('click',e=>{if(e.target===w||e.target.closest('[data-srt-fermer]')){fermerFeuille();return;}onClick&&onClick(e);});
    w.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fermerFeuille();}});
    if(reduced())w.classList.add('open');else requestAnimationFrame(()=>w.classList.add('open'));
    setTimeout(()=>{$('#'+titreId,w)?.focus({preventScroll:true});},40);
    return w;
  }
  function fermerFeuille(vite){
    const w=feuille;if(!w)return;feuille=null;
    w.classList.remove('open');
    if(vite||reduced())w.remove();else setTimeout(()=>w.remove(),300);
    try{avantFeuille?.focus?.({preventScroll:true});}catch(_){}
  }
  const tete=(titre,sous)=>`<header class="sr-tete"><h2 id="srtTitre" tabindex="-1">${esc(titre)}</h2>${sous?`<p class="sr-sous">${esc(sous)}</p>`:''}<button type="button" class="sr-x" data-srt-fermer aria-label="${esc(t('fermer'))}">${IC.x}</button></header>`;

  function signaler(r){
    let motif=null;
    const w=ouvrirFeuille(tete(t('signalerTitre'),t('signalerSous'))+
      `<div class="sr-corps"><div class="sr-pills srt-motifs">${M.MOTIFS.map(m=>`<button type="button" class="sr-pill" data-motif="${m}" aria-pressed="false">${esc(t('motif.'+m))}</button>`).join('')}</div>
      <label class="srt-precision"><span>${esc(t('precision'))}</span><textarea class="sr-conseil" maxlength="300" rows="2"></textarea></label></div>
      <footer class="sr-pied"><button type="button" class="sr-cta" data-srt-envoyer disabled>${esc(t('envoyer'))}</button><button type="button" class="sr-lien" data-srt-fermer>${esc(t('annuler'))}</button></footer>`,
      {onClick:async e=>{
        const m=e.target.closest('[data-motif]');
        if(m){motif=m.dataset.motif;$$('[data-motif]',w).forEach(x=>x.setAttribute('aria-pressed',String(x===m)));$('[data-srt-envoyer]',w).disabled=false;return;}
        const go=e.target.closest('[data-srt-envoyer]');if(!go||!motif)return;
        go.disabled=true;go.classList.add('is-busy');
        const p=$('textarea',w).value.replace(/\s+/g,' ').trim().slice(0,300);
        const res=await appel('/retours/signaler',{method:'POST',body:p?{retour:r.id,motif,precision:p}:{retour:r.id,motif}});
        if(res.status===202||res.status===200){fermerFeuille();window.toast?.(t('signale'),3200);}
        else{go.disabled=false;go.classList.remove('is-busy');window.toast?.(t('erreur'));}
      }});
  }
  function agrandir(src){
    if(!src)return;
    ouvrirFeuille(`<header class="sr-tete"><h2 id="srtTitre" tabindex="-1" class="srt-sr"></h2><button type="button" class="sr-x" data-srt-fermer aria-label="${esc(t('fermer'))}">${IC.x}</button></header><img class="srt-grande" src="${esc(src)}" alt="">`);
  }

  /* ---------- passeport public ---------- */
  const nomSpot=id=>{const s=spotDe(id);if(!s)return '';try{if(window.SpotName)return SpotName.parts(s.name).main;}catch(_){}return String(s.name||'').split(' — ')[0];};
  const moisAnnee=ym=>{try{return new Date(ym+'-15T12:00:00').toLocaleDateString(lang()==='en'?'en-US':lang()==='es'?'es-ES':'fr-FR',{month:'long',year:'numeric'});}catch(_){return ym;}};
  function passeportHtml(p){
    const tampons=p.spots.filter(x=>spotDe(x.id)).map((x,i)=>`<button type="button" class="srt-tampon" data-srt-spot="${esc(x.id)}" style="--r:${((i*37)%13)-6}deg"><b>${esc(nomSpot(x.id))}</b><small>${x.dernier?esc(new Date(x.dernier+'T12:00:00').toLocaleDateString(lang()==='en'?'en-US':lang()==='es'?'es-ES':'fr-FR',{month:'short',year:'2-digit'})):''}</small>${x.n>1?`<i>${x.n}</i>`:''}</button>`).join('');
    return `<div class="srt-pass">
      <div class="srt-pass-tete"><span class="srt-pass-avatar" aria-hidden="true">${esc(p.pseudo.charAt(0).toUpperCase())}</span>
        <div><h2 id="srtTitre" tabindex="-1">${esc(p.pseudo)}</h2>
        <p>${p.niveau?esc(t('niveau.'+p.niveau)):''}${p.niveau&&p.membreDepuis?', ':''}${p.membreDepuis?esc((s=>p.niveau?s.charAt(0).toLocaleLowerCase()+s.slice(1):s)(t('membreDepuis',moisAnnee(p.membreDepuis)))):''}</p>
        ${p.fondateur?`<span class="srt-fondateur">${esc(t('fondateur'))}</span>`:''}</div>
        <button type="button" class="sr-x" data-srt-fermer aria-label="${esc(t('fermer'))}">${IC.x}</button></div>
      ${p.activites.length?`<ul class="srt-pass-acts">${p.activites.map(a=>`<li><img src="assets/pictos/sports/${esc(a)}.webp" alt="" width="40" height="40" loading="lazy" decoding="async"><span>${esc(t('act.'+a))}</span></li>`).join('')}</ul>`:''}
      <div class="srt-pass-nums"><div><b>${p.retours}</b><span>${esc(t('pRetours'))}</span></div><div><b>${p.spots.length}</b><span>${esc(t('pSpots'))}</span></div><div><b>${p.mercis}</b><span>${esc(t('pMercis'))}</span></div></div>
      <h3 class="srt-pass-h">${esc(t('tampons'))}</h3>
      ${tampons?`<div class="srt-tampons">${tampons}</div>`:`<p class="srt-ligne">${esc(t('passeportVide'))}</p>`}
    </div>`;
  }
  async function ouvrirPasseport(pseudo){
    if(!M.pseudoValide(pseudo))return;
    const w=ouvrirFeuille(`${tete(pseudo)}<p class="srt-ligne srt-attente">${esc(t('chargement'))}</p>`,{onClick:e=>{
      const sp=e.target.closest('[data-srt-spot]');if(!sp)return;fermerFeuille(true);if(typeof openSpot==='function')openSpot(sp.dataset.srtSpot);}});
    const r=await appel('/profil?pseudo='+encodeURIComponent(pseudo));
    if(feuille!==w)return;
    const p=r.status===200?M.lirePasseport(r.data):null;
    $('.sr-zone',w).innerHTML=p?passeportHtml(p):`${tete(pseudo)}<p class="srt-ligne">${esc(t('introuvable'))}</p>`;
    $('#srtTitre',w)?.focus({preventScroll:true});
  }

  /* ---------- mon profil public (Profil) ---------- */
  function poserProfil(ouvert){
    const list=$('#pvMain .pv-list');if(!list)return;
    let row=$('#pvTribu',list);
    if(!ouvert){row?.remove();return;}
    if(row)return;
    row=noI18n(document.createElement('button'));row.type='button';row.className='pv-row';row.id='pvTribu';row.dataset.srt='';
    row.innerHTML=`<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14c3 0 5 2.2 5 5"/></svg><b>${esc(t('monProfil'))}</b><svg class="pv-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>`;
    row.addEventListener('click',ouvrirMonProfil);
    list.prepend(row);
  }
  async function ouvrirMonProfil(){
    if(!compteLie()){
      ouvrirFeuille(tete(t('monProfil'),t('compteTexte'))+`<footer class="sr-pied"><button type="button" class="sr-cta" data-srt-connecter>${esc(t('seConnecter'))}</button></footer>`,
        {onClick:e=>{if(e.target.closest('[data-srt-connecter]')){fermerFeuille(true);try{window.OceanAccount?.open?.();}catch(_){}}}});
      return;
    }
    const w=ouvrirFeuille(`${tete(t('monProfil'),t('monProfilSous'))}<p class="srt-ligne srt-attente">${esc(t('chargement'))}</p>`);
    const [r,e]=await Promise.all([appel('/profil/moi'),etatServeur()]);
    if(feuille!==w)return;
    const moi=r.status===200?M.lireProfilMoi(r.data):null;
    if(!moi){$('.sr-zone',w).innerHTML=tete(t('monProfil'))+`<p class="srt-ligne">${esc(t('erreur'))}</p>`;return;}
    formulaireProfil(w,moi,e.regles||moi.regles);
  }
  function formulaireProfil(w,moi,regles){
    const p=moi.profil||{pseudo:null,activites:[],niveau:niveauPerso()};
    const etat={pseudo:p.pseudo||'',activites:new Set(p.activites),niveau:p.niveau,age:false};
    const cree=!!moi.profil,besoinAge=!cree||!moi.aJour;
    const nMasques=Math.max(masques().length,masquesServeur.length);
    $('.sr-zone',w).innerHTML=`${tete(t('monProfil'),t('monProfilSous'))}
      <div class="sr-corps">
        <label class="srt-champ"><span class="sr-l">${esc(t('pseudo'))}</span><input class="sr-date srt-pseudo" type="text" inputmode="text" autocapitalize="off" autocomplete="nickname" spellcheck="false" maxlength="20" value="${esc(etat.pseudo)}"><small>${esc(t('pseudoAide'))} ${esc(t('sansPseudo'))}</small></label>
        <div class="sr-ligne" role="group" aria-label="${esc(t('activites'))}"><div class="sr-l">${esc(t('activites'))}</div><div class="sr-pills">${M.ACTIVITES.map(a=>`<button type="button" class="sr-pill" data-srt-act-p="${a}" aria-pressed="${etat.activites.has(a)}">${esc(t('act.'+a))}</button>`).join('')}</div></div>
        <div class="sr-ligne" role="group" aria-label="${esc(t('niveau'))}"><div class="sr-l">${esc(t('niveau'))}</div><div class="sr-pills">${M.NIVEAUX.map(n=>`<button type="button" class="sr-pill" data-srt-niv-p="${n}" aria-pressed="${etat.niveau===n}">${esc(t('niveau.'+n))}</button>`).join('')}</div></div>
        ${besoinAge?`<label class="sr-case"><input type="checkbox" data-srt-age><span>${esc(t('age'))} <a href="community-rules.html" target="_blank" rel="noopener">${esc(t('regles'))}</a></span></label>`:''}
        ${nMasques?`<p class="srt-ligne">${esc(t('masques',nMasques))} <button type="button" class="srt-lien" data-srt-reafficher>${esc(t('toutReafficher'))}</button></p>`:''}
        <p class="sr-msg" role="alert" hidden></p>
      </div>
      <footer class="sr-pied"><button type="button" class="sr-cta" data-srt-enregistrer${besoinAge?' disabled':''}>${esc(t(cree?'enregistrer':'creer'))}</button>${cree&&p.pseudo?`<button type="button" class="sr-lien" data-srt-mon-pass>${esc(t('voirMonPasseport'))}</button>`:''}</footer>`;
    const msg=$('.sr-msg',w);
    const dire=s=>{msg.textContent=s;msg.hidden=!s;};
    $('.srt-pseudo',w).addEventListener('input',e=>{etat.pseudo=e.target.value;dire('');});
    $('[data-srt-age]',w)?.addEventListener('change',e=>{etat.age=e.target.checked;$('[data-srt-enregistrer]',w).disabled=!e.target.checked;});
    $('.sr-zone',w).addEventListener('click',async e=>{
      const a=e.target.closest('[data-srt-act-p]');if(a){const k=a.dataset.srtActP;etat.activites.has(k)?etat.activites.delete(k):etat.activites.add(k);a.setAttribute('aria-pressed',String(etat.activites.has(k)));return;}
      const n=e.target.closest('[data-srt-niv-p]');if(n){etat.niveau=etat.niveau===n.dataset.srtNivP?null:n.dataset.srtNivP;$$('[data-srt-niv-p]',w).forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.srtNivP===etat.niveau)));return;}
      if(e.target.closest('[data-srt-reafficher]')){
        writeJSON(MASQUES_KEY,[]);writeJSON(ATTENTE_KEY,[]);masquesServeur=[];lectures.clear();e.target.closest('p').remove();window.toast?.(t('reaffiches'));
        appel('/blocages',{method:'POST',body:{tous:true,masque:false}});
        remplirListe();return;
      }
      if(e.target.closest('[data-srt-mon-pass]')){const ps=p.pseudo;fermerFeuille(true);ouvrirPasseport(ps);return;}
      const go=e.target.closest('[data-srt-enregistrer]');if(!go)return;
      const c=M.corpsProfil({pseudo:etat.pseudo,activites:[...etat.activites],niveau:etat.niveau,cree,age:besoinAge?etat.age:undefined,regles});
      if(!c.ok){dire(t('err.'+c.erreur));return;}
      go.disabled=true;go.classList.add('is-busy');
      const r=await appel('/profil/moi',{method:'PUT',body:c.corps});
      go.disabled=false;go.classList.remove('is-busy');
      if(r.status===200){
        if(c.corps.age15)writeJSON('oceanbuddy_retours_regles_v1',{v:regles,age:true,le:Date.now()});
        fermerFeuille();window.toast?.(t('enregistre'));return;
      }
      const code=r.data&&r.data.error;
      dire(t('err.'+code)!=='err.'+code?t('err.'+code):t('erreur'));
    });
  }

  /* ---------- Conditions : « Sur place ces dernières 24 h » ; Sécurité : une ligne signalée ---------- */
  function poser24h(){
    const c=M.carte24h(cur.lect);if(!c)return;
    const meteo=$('#dPages>.dcat[data-cat="meteo"]');if(!meteo)return;
    const L=lang();
    const box=noI18n(window.OBUI?OBUI.slot('sur-place-24h'):document.createElement('section'));box.classList.add('srt-24h');box.dataset.srt='';
    const tags=[c.taille?`<li>${esc(M.valeur(L,'taille',c.taille))}</li>`:'',c.foule?`<li>${esc(M.valeur(L,'foule',c.foule))}</li>`:'',c.alerte?(estSecurite(c.alerte)?`<li class="is-alerte">${IC.alerte}${esc(t('a.'+c.alerte))}</li>`:`<li>${esc(t('a.'+c.alerte))}</li>`):''].join('');
    box.innerHTML=`<button type="button" class="srt-24h-carte"><span class="srt-24h-tete"><b>${esc(t('sur24'))}</b><span>${esc(t(c.n>1?'n24.n':'n24.1',c.n))}</span></span>${tags?`<ul class="srt-24h-tags">${tags}</ul>`:''}<small>${esc(t('mesure'))}</small></button>`;
    $('button',box).addEventListener('click',()=>{if(typeof showDetailCat==='function')showDetailCat('retours');});
    /* Sous « Maintenant » (ordre 1), après « Ton créneau » (ordre 5), avant les prochains jours (#spotWeek). */
    const week=$('#spotWeek',meteo);if(week)week.before(box);else meteo.append(box);
  }
  function poserSecurite(){
    const l=M.ligneSecurite(cur.lect);if(!l)return;
    const host=$('#dDangers');if(!host)return;
    const p=noI18n(document.createElement('p'));p.className='srt-sec';p.dataset.srt='';
    p.innerHTML=`${IC.alerte}<span>${esc(t('sec.ligne',t('a.'+l.alerte).toLowerCase()))} <small>${esc(t('sec.nonVerifie'))}</small></span>`;
    host.after(p);
  }

  /* ---------- Profil : la rangée n'existe que si le serveur répond ouvert ---------- */
  async function majProfil(){if(!serveurPossible()){poserProfil(false);return;}const e=await etatServeur();poserProfil(e.ouvert);}
  addEventListener('ocean:navigate',e=>{if(e.detail==='profile')majProfil();});
  const plusTard=()=>setTimeout(()=>{majProfil().catch(()=>{});},4500);
  if(window.OceanBoot&&typeof OceanBoot.after==='function')OceanBoot.after(plusTard);else addEventListener('ocean:home-ready',plusTard,{once:true});
  /* Après une session racontée ou partagée, la liste se relit au prochain passage (cache vidé). */
  addEventListener('online',()=>lectures.clear());

  /* Lecture d'un spot pour la story « Vis-le avant » (VisLeAvantModel, extras.retoursLecture) : même cache et même repli
     hors ligne que la fiche ; {ouvert:false} si les retours sont fermés ou injoignables. Ne lève jamais. */
  async function lecture(spot,niveau){try{return await lire(spot,niveau);}catch(_){return {ouvert:false};}}
  /* Accès pour la façade window.OceanRecits (recits.js) : même chemin réseau (site, app iPhone, démo), même état « ouvert »
     gardé 5 minutes, même cache de lecture. Rien de neuf ici : ces fonctions existaient déjà, elles sont seulement exposées. */
  /* Auteur (empreinte publique) d'un récit déjà lu par la fiche ou la story : lectures en mémoire, puis dernière lecture
     gardée pour le hors-ligne. null si ce récit n'a pas été lu sur cet appareil. */
  function auteurDe(id){
    if(!M.ridValide(id))return null;
    const dans=v=>{if(!v||v.ouvert!==true)return null;for(const l of [v.recents24h,v.recents])for(const r of Array.isArray(l)?l:[])if(r&&r.id===id&&r.auteur&&typeof r.auteur.h==='string')return r.auteur.h;return null;};
    for(const m of lectures.values()){const h=dans(m&&m.v);if(h)return h;}
    const c=readJSON(CACHE_KEY,{});
    for(const k of Object.keys(c&&typeof c==='object'?c:{})){let v=null;try{v=M.lireLecture(c[k]&&c[k].v);}catch(_){v=null;}const h=dans(v);if(h)return h;}
    return null;
  }
  const moteur=Object.freeze({appel,etatServeur,compteLie,serveurPossible,lire,auteurDe,oublierLectures:()=>lectures.clear(),
    cles:Object.freeze({masques:MASQUES_KEY,attente:ATTENTE_KEY,etat:ETAT_KEY})});
  window.OceanSpotRetours={mountSpot,ouvrirPasseport,ouvrirMonProfil,demonter,lecture,moteur,
    _test:{etatServeur,serveurPossible,demo,lire,cur:()=>cur}};
})();
