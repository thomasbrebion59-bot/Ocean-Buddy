/* Découverte des cultures : la vue, chargée à la demande par cultures-boot.js (après la levée du rideau).
   - Page pays (feuille plein écran, <dialog>) : photo du plus beau spot, « bonjour » et « merci » dans la langue, plat à
     goûter, bon geste, tradition de la mer, fête, spots du pays, prochaine escale. Chaque fait des fiches culturelles
     affiche sa source (lien discret). Ouvrir la page donne le tampon du pays.
   - Accueil : remplit sur place, sans changer leur hauteur, les mots des cartes et le jeu « Le mot du jour ».
   - Profil : bloc « Cultures découvertes X / N » (tampons, localStorage oceanbuddy_cultures_v1 ; copiés sur le compte
     si la sauvegarde est activée, voir account-sync-model.js).
   - Explorer : un bandeau « Découvrir <pays> » quand la recherche ou la destination nomme un pays ; la vue « Pays »
     (à côté de Liste et Carte) : les pays par continent, avec recherche, photo, nombre de spots, sports et tampon.
   - Onglet « Pays » (3 déc. 2026, renderPays) : la galerie des pays, chemin principal vers leurs pages ; la vue Pays
     d’Explorer reste.
   - Guide des pays (29 nov. 2026) : pour les pays de assets/data/country-guide.<langue>.json, la page ajoute « En bref »
     (langues, monnaie, prises, conduite, urgence, chaque fait avec sa source) et une section par famille de sports
     présente dans les spots du pays (histoire, conseils, meilleurs mois d’après nos spots, spots, sources). Un pays sans
     entrée garde exactement sa page.
   - Page d’un pays en images (maquette sobre-29-nov/pays-inde.png, validée le 29 nov. 2026) : grande photo avec le nom,
     le nombre de spots et les langues ; « En bref » en quatre tuiles (pictogramme et un ou deux mots) ; « Les sports » en
     grandes cartes photo (nombre de spots et meilleurs mois) ; « La culture » en cartes illustrées (un mot). Le détail
     (faits et sources, histoire et conseils du sport, texte d’une carte) s’ouvre au toucher dans une page qui glisse
     par-dessus (openSub), jamais tout étalé. Rien n’est inventé : un bloc sans donnée n’apparaît pas.
   Données : assets/data/cultures.<langue>.json et country-guide.<langue>.json (scripts/build-cultures.cjs), demandées
   une seule fois. */
(() => {
  'use strict';
  const api=window.OceanCultures,M=window.CulturesModel;if(!api||!M||api._view)return;
  const $=(s,r=document)=>r.querySelector(s);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  /* Adresse d'une source dans un href : https seulement (les données sont déjà contrôlées à la construction ; ici, une adresse
     javascript:, data: ou http: ne devient jamais un lien actif, même si un fichier de données était altéré). */
  const escUrl=v=>{const s=String(v??'').trim();return /^https:\/\//i.test(s)?esc(s):'about:blank';};
  const NT=' translate="no" data-no-i18n';
  const LG=()=>{const l=(window.OB_I18N&&OB_I18N.lang)||document.documentElement.lang||'fr';return ['fr','en','es'].includes(l)?l:'en';};
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion');
  const buzz=p=>{try{if(typeof vibrate==='function')vibrate(p);}catch(_){}};
  const say=m=>{try{if(typeof toast==='function')toast(m);}catch(_){}};
  const SPOT_LIST=()=>typeof SPOTS!=='undefined'?SPOTS:[];

  /* ---------- Données ---------- */
  let data=null,loading=null;
  function load(){
    if(data)return Promise.resolve(data);
    if(!loading)loading=fetch(`assets/data/cultures.${LG()}.json?v=${api.V}`).then(r=>{if(!r.ok)throw Error('cultures '+r.status);return r.json();})
      .then(d=>{data=d&&d.countries||{};api.reviewed=d&&d.reviewed||null;return data;}).catch(e=>{loading=null;throw e;});
    return loading;
  }
  /* Guide des pays : chargé avec la première page de pays ; hors connexion, la page s’ouvre sans lui. */
  let guide=null,guideLoading=null;
  function loadGuide(){
    if(guide)return Promise.resolve(guide);
    if(!guideLoading)guideLoading=fetch(`assets/data/country-guide.${LG()}.json?v=${api.V}`).then(r=>{if(!r.ok)throw Error('guide '+r.status);return r.json();})
      .then(d=>{guide=d&&d.countries||{};return guide;}).catch(e=>{guideLoading=null;throw e;});
    return guideLoading;
  }
  const names=()=>data?Object.keys(data):[...new Set(SPOT_LIST().filter(s=>s.country&&!s.custom).map(s=>s.country))];
  const local=c=>data?.[c]?.name||(window.obT?obT(c):c);
  const word=c=>data?.[c]?.hello?.[0]||data?.[c]?.thanks?.word||'';
  /* Guillemets de la langue : « mot » (fr), «mot» (es), “mot” (en) ; qw() échappe le mot (HTML), qt() non (texte partagé). */
  const QT={fr:['«\u00a0','\u00a0»'],es:['«','»'],en:['“','”']};
  const qw=w=>{const [o,c]=QT[LG()];return esc(o)+esc(w)+esc(c);};
  const qt=w=>{const [o,c]=QT[LG()];return o+w+c;};

  /* ---------- Tampons ---------- */
  const read=()=>{try{return M.readState(localStorage.getItem(M.STORE));}catch(_){return M.emptyState();}};
  const save=s=>{try{localStorage.setItem(M.STORE,M.writeState(s));}catch(_){}};
  const stamped=c=>M.stamped(read(),c);
  function addStamp(c){const r=M.stamp(read(),c,new Date());if(r.isNew){save(r.state);syncStamps();}return r.isNew;}

  /* ---------- Photos : seulement de vraies photos de spots (jamais d’illustration) ---------- */
  function photo(s){
    const p=window.OceanPhotos?.lead?.(s.id,null)||window.SPOT_PHOTOS?.[s.id]||s.photo;
    if(!p||p.ai||!p.src)return null;
    return {src:p.src,thumb:p.thumb||p.src,w:p.width||0,h:p.height||0,hd:p.hd||null};
  }
  const score=id=>window.OCEAN_PHOTO_SCORES?.[id]??55;
  /* Spots du pays : photos réelles d’abord, les plus lumineuses et en haute définition devant (même règle que l’accueil). */
  function spotsOf(c){
    return SPOT_LIST().filter(s=>s.country===c&&!s.custom).map(s=>{const p=photo(s);return {s,p,k:p?score(s.id)+((p.w||0)>=1200?6:0):-1};})
      .sort((a,b)=>b.k-a.k||(a.s.id<b.s.id?-1:1));
  }
  const cover=c=>spotsOf(c).find(x=>x.p)||null;
  /* Nom court du spot déjà traduit : il s’affiche dans des balises que le traducteur de page saute. */
  const shortName=s=>window.SpotName?.label?SpotName.label(s.name):String(s.name).split(' — ')[0];

  /* ---------- Accueil : mots des cartes et mot du jour (sur place, hauteur inchangée) ---------- */
  function fillHome(){
    if(!data)return;
    document.querySelectorAll('[data-cult-word]').forEach(el=>{
      const c=el.dataset.cultWord,w=word(c),card=el.closest('.cult-card');
      if(el.textContent!==w)el.textContent=w;el.classList.remove('is-wait');
      /* Corps selon la longueur du mot (cultures-boot.js, wordFit) : entier, jamais coupé ni « … ». */
      const fit=String(api.wordFit?api.wordFit(w,LG()):0);if(el.dataset.fit!==fit)el.dataset.fit=fit;
      if(card){
        card.classList.toggle('no-word',!w);card.classList.toggle('is-stamped',stamped(c));
        const nm=card.querySelector('.cult-card-name');if(nm&&!nm.hasAttribute('translate')){nm.textContent=local(c);nm.setAttribute('translate','no');nm.setAttribute('data-no-i18n','');}
        /* Nom entier lui aussi : corps, interlettrage ou lignes selon sa longueur (cultures-boot.js, nameFit). */
        if(nm){const nf=String(api.nameFit?api.nameFit(nm.textContent):0);if(nm.dataset.fit!==nf)nm.dataset.fit=nf;}
        card.setAttribute('translate','no');card.setAttribute('aria-label',w?`${local(c)} : ${w}`:local(c));
      }
    });
    /* Le mot du jour est à deux endroits depuis le lot A2 (accueil et Découverte) : chaque jeu encore en attente est rempli. */
    const bodies=[...document.querySelectorAll('[data-cult-quiz-body]')];
    for(const body of bodies)if(body.classList.contains('is-wait')){const t=document.createElement('div');t.innerHTML=quizHTML();if(t.firstElementChild)body.replaceWith(t.firstElementChild);}
    /* Jeu posé directement par homeHTML (fil remonté, vue déjà chargée) : mesuré aussi. */
    if(bodies.length)fitDone();
    syncMeta();
  }
  function syncStamps(){
    document.querySelectorAll('.cult-card[data-cult-open]').forEach(card=>card.classList.toggle('is-stamped',stamped(card.dataset.cultOpen)));
    syncQuizStamp();syncMeta();renderPassport();syncBanner();syncCountries();syncPays();
  }
  /* Mauvaise réponse au mot du jour, puis tampon gagné en ouvrant la page du pays : le résultat montrait encore le rond « ? »
     et « Ouvre sa page pour gagner son tampon. ». Seul le bloc du tampon est remplacé, sur place (même hauteur ; le bouton
     « Découvrir… » et son focus restent). */
  function syncQuizStamp(){
    try{
      /* Accueil et Découverte : chaque résultat encore sans tampon. */
      const q=today(),ans=q&&M.answered(read(),new Date());
      if(!q||!ans||ans.c!==q.country||!stamped(q.country))return;
      for(const done of document.querySelectorAll('[data-cult-quiz-body].is-done')){
        const res=done.querySelector('.cult-quiz-res');if(!res||!res.querySelector('.cult-stamp.is-empty'))continue;
        const t=document.createElement('div');t.innerHTML=doneHTML(q,ans);
        const next=t.querySelector('.cult-quiz-res');if(next){res.replaceWith(next);fitDone();}
      }
    }catch(e){}
  }
  function syncMeta(){
    const metas=document.querySelectorAll('[data-cult-quiz-meta]');if(!metas.length)return;
    const s=read(),run=M.streak(s,new Date()),n=M.count(s,names());
    /* Jury n° 3 : « 2 tampons » ne disait pas de quoi ; même mot que le Tour du monde. */
    const text=run>=2?`Série de ${run} bonnes réponses`:n===1?'1 pays découvert':n>1?`${n} pays découverts`:'';
    metas.forEach(meta=>{if(meta.textContent!==text)meta.textContent=text;});
  }

  /* ---------- Le mot du jour ---------- */
  let quizCache=null;
  function today(){const d=M.dayKey(new Date());if(!quizCache||quizCache.d!==d)quizCache={d,q:data?M.quiz(data,new Date()):null};return quizCache.q;}
  const QUESTION={hello:'Dans quel pays dit-on ce mot pour saluer ?',thanks:'Dans quel pays dit-on ce mot pour dire merci ?'};
  function choiceHTML(c){
    const cv=cover(c);
    return `<button type="button" class="cult-choice" data-cult-choice="${esc(c)}"${NT}>${cv?`<img src="${esc(cv.p.thumb)}" alt="" loading="lazy" decoding="async">`:'<i></i>'}<span>${esc(local(c))}</span></button>`;
  }
  /* Taille du nom dans le tampon selon sa longueur (longueur totale, mot le plus long) : il tient en entier dans le cercle,
     jamais de « … » (cultures.css, data-fit). */
  const stampFit=n=>{const t=n.length,w=Math.max(0,...n.split(/[\s-]+/).map(x=>x.length));return t>24||w>11?3:t>15||w>9?2:t>9||w>7?1:0;};
  function stampHTML(c,date,{big=false,fresh=false}={}){
    const d=date?new Date(date+'T12:00:00').toLocaleDateString(LG(),{day:'numeric',month:'short'}):'';
    return `<span class="cult-stamp${big?' is-big':''}${fresh?' is-fresh':''}" data-fit="${stampFit(String(local(c)))}" aria-hidden="true"${NT}><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="38" class="in"/></svg><b>${esc(local(c))}</b>${d?`<small>${esc(d)}</small>`:''}</span>`;
  }
  function doneHTML(q,ans,{fresh=false}={}){
    const s=read(),ok=ans.ok,c=q.country,n=M.count(s,names());
    const msg=ok?(fresh&&ans.isNew?'Bonne réponse ! Tampon gagné.':'Bonne réponse !'):'Raté, ce mot vient de :';
    const sub=ok?(n===1?'1 pays découvert':`${n} pays découverts`):stamped(c)?'Ce pays est déjà dans ton passeport.':'Ouvre sa page pour gagner son tampon.';
    return `<p class="cult-quiz-q" role="status">${esc(msg)}</p>
      <div class="cult-quiz-done${ok?' is-ok':' is-ko'}">
        <div class="cult-quiz-res">${ok||stamped(c)?stampHTML(c,s.stamps[c],{fresh:fresh&&ok}):`<span class="cult-stamp is-empty" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/></svg><b>?</b></span>`}
          <div><b${NT}>${esc(local(c))}</b><small>${esc(sub)}</small></div></div>
        <button type="button" class="cult-quiz-go" data-cult-open="${esc(c)}" data-cult-from="quiz"${NT}>${esc(api.discover(c,LG(),local(c)))}</button>
        <p class="cult-quiz-next">Un nouveau mot demain.</p>
      </div>`;
  }
  /* Résultat du mot du jour : le nom du pays n’est jamais coupé par « … ». Mesuré une fois posé (texte déjà dans la langue
     affichée, polices chargées) : si « Découvrir <pays> » ou le nom déborde, le bloc passe en .is-long (cultures.css,
     fiches-organisation.css) : le tampon reste seul à gauche (il porte le nom en entier) et le bouton prend la place,
     sur deux lignes centrées en corps plus petit ; hauteurs inchangées. Même chose quand le nom et la phrase qui le suit
     (« Abre su página para conseguir su sello. » sur trois lignes, espagnol à 375 px) dépassent la hauteur du bloc. */
  function fitDone(){
    const over=el=>!!el&&el.scrollWidth>el.clientWidth+1;
    /* Seul le texte compte : le tampon, tourné de 10°, dépasse toujours un peu du bloc (scrollHeight). */
    const tall=res=>{const t=res&&res.querySelector(':scope>div');return !!t&&t.getBoundingClientRect().height>res.clientHeight+1;};
    /* Réponses du jeu (téléphone : trois boutons côte à côte) : le nom du pays se lit en entier, jamais « … » ni coupé au
       milieu d’un mot. Deux lignes ; sinon trois lignes, puis un corps plus petit (data-fit 1 à 3, fiches-organisation.css).
       Les boutons gardent leur hauteur commune. */
    const cut=el=>!!el&&(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1);
    const fitChoices=()=>document.querySelectorAll('.cult-choice').forEach(b=>{const sp=b.querySelector('span');if(!sp)return;b.removeAttribute('data-fit');for(let i=1;i<=3&&cut(sp);i++)b.dataset.fit=String(i);});
    const run=()=>{try{document.querySelectorAll('.cult-quiz-done').forEach(d=>{d.classList.remove('is-long');if(over(d.querySelector('.cult-quiz-go'))||over(d.querySelector('.cult-quiz-res>div>b'))||tall(d.querySelector('.cult-quiz-res')))d.classList.add('is-long');});fitChoices();}catch(e){}};
    /* Jamais d’erreur vers l’appelant (remplissage de l’accueil, retour du réseau) : mesure à l’image suivante quand elle existe. */
    const next=f=>typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(f,0);
    next(run);
    try{document.fonts&&document.fonts.ready.then(()=>next(run));}catch(e){}
  }
  function quizHTML(){
    if(!data)return '';
    const q=today();
    if(!q)return `<div class="cult-quiz-body" data-cult-quiz-body><p class="cult-quiz-q">Le mot du jour revient bientôt.</p></div>`;
    const ans=M.answered(read(),new Date());
    const head=`<p class="cult-quiz-word${q.word.length>14?' is-long':''}"${NT}><span aria-hidden="true">${esc(QT[LG()][0])}</span>${esc(q.word)}<span aria-hidden="true">${esc(QT[LG()][1])}</span></p>`;
    if(ans&&ans.c===q.country)return `<div class="cult-quiz-body is-done" data-cult-quiz-body>${head}${doneHTML(q,ans)}</div>`;
    return `<div class="cult-quiz-body" data-cult-quiz-body>${head}<p class="cult-quiz-q">${esc(QUESTION[q.kind])}</p>
      <div class="cult-quiz-choices" role="group" aria-label="Trois pays au choix">${q.choices.map(choiceHTML).join('')}</div></div>`;
  }
  /* Réponse : retour immédiat sur les boutons, puis le résultat (tampon) à la place des choix, même hauteur. */
  function choose(btn){
    if(!data)return;
    const q=today(),body=btn.closest('[data-cult-quiz-body]');if(!q||!body||body.classList.contains('is-busy'))return;
    const r=M.answer(read(),q,btn.dataset.cultChoice,new Date());
    if(r.already){const t=document.createElement('div');t.innerHTML=quizHTML();body.replaceWith(t.firstElementChild);fitDone();return;}
    save(r.state);body.classList.add('is-busy');
    body.querySelectorAll('[data-cult-choice]').forEach(b=>{b.setAttribute('aria-disabled','true');if(b.dataset.cultChoice===q.country)b.classList.add('is-right');else if(b===btn)b.classList.add('is-wrong');});
    buzz(r.ok?[10,40,18]:14);
    setTimeout(()=>{
      const box=body.querySelector('.cult-quiz-q'),choices=body.querySelector('.cult-quiz-choices');if(!choices)return;
      const t=document.createElement('div');t.innerHTML=doneHTML(q,{ok:r.ok,isNew:r.isNew},{fresh:true});
      box?.replaceWith(t.children[0]);choices.replaceWith(t.children[0]);body.classList.remove('is-busy');body.classList.add('is-done');
      fitDone();body.querySelector('.cult-quiz-go')?.focus({preventScroll:true});
      /* Le même jeu à l’autre endroit (accueil ou Découverte, lot A2) montre déjà la réponse au retour. */
      syncOtherQuiz(body);
      syncStamps();
    },reduced()?120:r.ok?520:900);
  }

  /* Réponse donnée dans un des deux jeux (accueil, Découverte) : l’autre, hors de l’écran, prend le même résultat, à la même
     hauteur. Un jeu en attente (vue pas encore remplie) est laissé à fillHome. */
  function syncOtherQuiz(from){
    for(const body of document.querySelectorAll('[data-cult-quiz-body]')){
      if(body===from||body.classList.contains('is-wait')||body.classList.contains('is-done'))continue;
      const t=document.createElement('div');t.innerHTML=quizHTML();if(t.firstElementChild)body.replaceWith(t.firstElementChild);
    }
    fitDone();
  }

  /* ---------- Découverte (lot A2) : la culture du jour ----------
     Parmi les pays qui ont leurs six cartes de culture et une vraie photo, sans ceux de la rangée « À découvrir en <mois> »
     de l’onglet Pays (mêmes règles que renderPays : pays à l’eau chaude, sinon pays en saison), rangés par nom (clé
     française, la même dans toutes les langues). decouverte.js en tire un par jour (HomeLayout.rotate, jour de l’année). */
  function dayPool(date=new Date()){
    return Promise.all([load(),loadSeasons(),loadSea()]).then(([,seas,lite])=>{
      const month=date.getMonth();
      const sea=lite?(sp,mm)=>{const r=lite[sp.id],a=r&&r[0];return a&&a[mm]!=null?a[mm]:null;}:null;
      const rows=M.paysRows({names:names(),spots:SPOT_LIST(),seasons:seas||{},month,worldOf,label:local,lang:LG(),sea});
      const warm=M.paysWarm?M.paysWarm(rows):[],season=(warm.length?warm:M.paysSeason(rows)).map(r=>r.country);
      const full=names().filter(c=>cultureItems(c).length===6&&!!cover(c)).sort((a,b)=>a.localeCompare(b,'fr'));
      return {full,season};
    });
  }
  /* Petit carnet de Découverte : le nombre de tampons, les derniers gagnés (tampon et date), sinon rien. */
  function tour(){
    const s=read(),all=names();
    return {n:M.count(s,all),total:all.length,recent:M.recent(s,6).filter(x=>all.includes(x.country)).map(x=>({country:x.country,date:x.date,html:stampHTML(x.country,x.date)}))};
  }

  /* ---------- Feuille plein écran (page pays, carnet de tampons) ---------- */
  let dlg=null,opener=null,current=null;
  const ICON={
    close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5"/></svg>'
  };
  /* Explorer : le globe 3D se fige sous la feuille et reprend à sa fermeture. Même signal que la scène d’activité
     (ocean-map.js : pause seulement en mode globe, reprise seulement s’il a été figé ; la carte détaillée garde sa pause
     longue). Pause après l’entrée de la feuille, qui laisse voir l’écran dessous pendant son fondu. */
  let frozen=false,freezeT=0;
  function freeze(on){
    clearTimeout(freezeT);if(!!on===frozen)return;frozen=!!on;
    try{document.dispatchEvent(new CustomEvent('ocean:transition',{detail:frozen}));}catch(_){}
    /* Retour : la vie au repos du globe repart (sans effet si la carte détaillée est affichée). */
    if(!frozen)try{window.OceanMap?.globe?.wake?.();}catch(_){}
  }
  /* Barre Fermer / Partager, collée en haut de la feuille : sombre sur la photo, claire et pleine une fois la photo passée. */
  let barRaf=0;
  function syncBar(){
    barRaf=0;const box=dlg&&$('[data-cult-scroll]',dlg),hero=box&&$('.cult-hero',box),btn=box&&$('.cult-bar>.cult-icon',box);if(!hero||!btn)return;
    btn.parentNode.classList.toggle('is-solid',hero.getBoundingClientRect().bottom<btn.getBoundingClientRect().bottom+6);
  }
  function sheet(){
    if(dlg)return dlg;
    dlg=document.createElement('dialog');dlg.className='cult-sheet';dlg.setAttribute('aria-labelledby','cultTitle');
    dlg.innerHTML='<div class="cult-scroll" data-cult-scroll></div><section class="cg-subpage" data-cg-sub role="region" aria-labelledby="cgSubTitle" hidden></section>';
    document.body.append(dlg);
    /* Échap : la page de détail se ferme d’abord, la feuille ensuite. */
    dlg.addEventListener('cancel',e=>{if(closeSub())e.preventDefault();});
    /* Chrome ordinateur : le 3e Échap de suite n'est plus annulable (cancel non annulable) et fermait toute la feuille ; on prend la touche avant. */
    dlg.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeSub()){e.preventDefault();e.stopPropagation();}});
    /* Feuille non modale (grand écran) : Échap n’envoie pas « cancel » ; un clic hors de la feuille (barre latérale) la ferme. */
    dlg.addEventListener('keydown',e=>{if(e.key==='Escape'&&dlg.open&&!dlg.matches(':modal')){e.preventDefault();dlg.close();}});
    document.addEventListener('click',e=>{if(dlg.open&&!dlg.matches(':modal')&&!dlg.contains(e.target)&&!e.target.closest?.('dialog'))dlg.close();},true);
    $('[data-cult-scroll]',dlg).addEventListener('scroll',()=>{if(!barRaf)barRaf=requestAnimationFrame(syncBar);},{passive:true});
    dlg.addEventListener('close',()=>{closeSub(true);freeze(false);document.documentElement.classList.remove('cult-open');current=null;const o=opener;opener=null;if(o?.isConnected)try{o.focus({preventScroll:true});}catch(_){}});
    dlg.addEventListener('click',e=>{
      if(e.target.closest('[data-cult-close]')){dlg.close();return;}
      if(e.target.closest('[data-cult-share]')){share(current);return;}
      if(e.target.closest('[data-cg-back]')){closeSub();return;}
      const sub=e.target.closest('[data-cg-open]');if(sub&&current){openSubFor(current,sub.dataset.cgOpen,sub);return;}
      const sp=e.target.closest('[data-cult-spot]');if(sp){const id=sp.dataset.cultSpot;dlg.close();if(typeof openSpot==='function')openSpot(id);return;}
      const all=e.target.closest('[data-cult-all]');if(all){const c=all.dataset.cultAll;dlg.close();explore(c);return;}
    });
    return dlg;
  }
  function show(html,label){
    const d=sheet(),box=$('[data-cult-scroll]',d);
    closeSub(true);
    box.innerHTML=html;
    if(label)d.setAttribute('aria-label',label);else d.removeAttribute('aria-label');
    /* Jury n° 5 : en grand écran, la fiche pays s’ouvre dans la zone de contenu, à droite de la barre latérale qui reste
       visible et utilisable (feuille non modale, cultures.css) ; un clic dans la barre latérale ou Échap la ferme. */
    const side=!!window.matchMedia?.('(min-width:960px)').matches;d.classList.toggle('is-side',side);
    if(!d.open){try{if(side)d.show();else d.showModal();}catch(_){d.setAttribute('open','');}freezeT=setTimeout(()=>{if(d.open)freeze(true);},reduced()?0:380);}
    /* Chaque page s’ouvre en haut (la feuille garde sinon la position de la page précédente). */
    box.scrollTop=0;requestAnimationFrame(()=>{box.scrollTop=0;syncBar();});
    document.documentElement.classList.add('cult-open');
    d.classList.remove('is-in');void d.offsetWidth;d.classList.add('is-in');
    $('.cult-close',d)?.focus({preventScroll:true});
  }
  /* Explorer : la liste des spots du pays (même parcours qu’en touchant le pays dans Explorer). */
  function explore(c){
    try{
      if(typeof go==='function')go('spots');
      /* Même parcours qu’à la main : le continent du pays, puis le pays (la France a son propre monde). */
      const w=c==='France'?'fr':data?.[c]?.w||'all';
      if(typeof openWorld==='function')openWorld(w);
      if(w==='fr')return;
      if(typeof openCountry==='function')openCountry(c);
    }catch(_){}
  }
  /* « Wiktionnaire / Wiktionary » et « Wiktionnaire (EN), … » : le nom de la source suit la langue de l'app (Wiktionary en anglais et en espagnol). */
  const srcName=n=>{n=String(n||'');return ((window.OB_I18N&&OB_I18N.lang)||'fr')==='fr'?n.replace(/^Wiktionnaire \/ Wiktionary/,'Wiktionnaire'):n.replace(/^Wiktionnaire \/ Wiktionary/,'Wiktionary').replace(/^Wiktionnaire\b/,'Wiktionary');};
  function srcLink(src){
    if(!Array.isArray(src)||!src[1])return '';
    return `<a class="cult-src" href="${escUrl(src[1])}" target="_blank" rel="noopener noreferrer"><span>Source :</span> <span${NT}>${esc(srcName(src[0]))}</span></a>`;
  }
  /* Noms des sports dans la langue de l’app (le traducteur de page ne retrouve pas une liste jointe par des virgules :
     « Baignade, Surf » restait en français en anglais et en espagnol). */
  const sportLabel=id=>{const l=(typeof SPORTMAP!=='undefined'&&SPORTMAP[id]?.label)||id;return window.obT?obT(l):l;};
  function spotCard(x,only){
    const s=x.s,sports=(s.sports||[]).filter(id=>!Array.isArray(only)||only.includes(id)).slice(0,2).map(id=>(typeof SPORTMAP!=='undefined'&&SPORTMAP[id])?sportLabel(id):'').filter(Boolean).join(', ');
    /* Spot sans photo (Jukdo, Munseom…) : le Poulpy de l'activité (spotIllustration, app.js), jamais une carte vide. */
    const art=!x.p&&typeof spotIllustration==='function'?spotIllustration(s.id):'';
    return `<button type="button" class="cult-spot${art?' is-art':''}" data-cult-spot="${esc(s.id)}">${x.p?`<img src="${esc(x.p.thumb)}"${window.OceanPhotos?.sharp?.(x.p,'344px')||''} alt="" loading="lazy" decoding="async">`:art?`<img src="${esc(art)}" alt="" loading="lazy" decoding="async">`:''}<span><b${NT}>${esc(shortName(s))}</b>${sports?`<small${NT}>${esc(sports)}</small>`:''}</span></button>`;
  }
  /* ---------- Guide des pays : « En bref » et une section par famille de sports ---------- */
  const cg=(d,cls='')=>`<svg class="cg-ic${cls?' '+cls:''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CG={
    talk:'<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.5h8M8 12.5h5"/>',
    /* Fourchette et couteau en trait : le plat du pays sans peinture propre (même dessin que le pictogramme « À goûter » des fiches, spot-guide.js). */
    fork:'<path d="M7 3v6a2 2 0 0 0 4 0V3M9 3v18M17 3c-2 1.5-2.5 4.5-2.5 7 0 2 1 2.5 2.5 2.5V3M17 12.5V21"/>',
    /* Billets en trait, sans symbole de monnaie (un « $ » se lisait comme dollar sur la roupie, revue du 30 nov.). */
    coin:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    plug:'<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0V8z"/><path d="M12 17v4"/>',
    car:'<path d="M5 16V12l2-5h10l2 5v4"/><path d="M3.5 16h17v3h-17z"/><circle cx="7.5" cy="16" r="1.2"/><circle cx="16.5" cy="16" r="1.2"/>',
    phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    pin:'<path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    cal:'<path d="M4 6h16v14H4zM8 3v5M16 3v5M4 10h16"/>',
    back:'<path d="M15 5 8 12l7 7"/>'
  };
  /* Rangées de « En bref » : langues (déjà dans la page du pays), puis les faits sourcés du guide. */
  const BRIEF_ROWS=[['currency','Monnaie',CG.coin],['plugs','Prises électriques',CG.plug],['driving','Conduite',CG.car],['emergency','Urgence',CG.phone]];
  function briefHTML(c){
    const b=guide?.[c]?.brief;if(!b)return '';
    const e=data?.[c]||{},row=(label,icon,text,src,k)=>`<div class="cg-fact"${k?` data-cg-fact="${k}"`:''}>${cg(icon)}<div><dt>${esc(label)}</dt><dd${NT}>${esc(text)}</dd>${srcLink(src)}</div></div>`;
    const rows=[];
    if(e.langs)rows.push(row('Langues',CG.talk,e.langs,e.baseSrc,'langs'));
    for(const [k,label,icon] of BRIEF_ROWS)if(b[k])rows.push(row(label,icon,b[k].t,b[k].src,k));
    return `<section class="cg-brief" aria-labelledby="cgBriefTitle"><h2 class="cg-h" id="cgBriefTitle">En bref</h2><dl class="cg-facts">${rows.join('')}</dl></section>`;
  }
  /* Tuiles de « En bref » : un pictogramme, le nom du fait, un ou deux mots tirés du fait sourcé lui-même (code de la
     monnaie, lettres des prises, côté de conduite, numéro d’urgence s’il n’y en a qu’un ou si c’est le 112). Le fait
     entier et sa source s’ouvrent au toucher. Rien n’est inventé : sans repère net, le fait entier ou « Plusieurs numéros ». */
  const TILE_LABEL={currency:'Monnaie',plugs:'Prises',driving:'Conduite',emergency:'Urgence'};
  function briefShort(k,t){
    t=String(t||'');
    if(k==='currency'){const m=/\(([A-Z]{3})\b/.exec(t);return m?m[1]:t;}
    /* Prises : les types (« C, E ») ; sans type dans la source (Polynésie : « 110 V et 220 V »), les tensions seules. */
    if(k==='plugs'){const core=t.replace(/\([^)]*\)/g,' ').split(';')[0];const l=[...new Set([...core.matchAll(/\b([A-O])\b/g)].map(x=>x[1]))];if(l.length)return l.join(', ');
      const v=[...new Set([...t.matchAll(/\b(\d{2,3})\s?V\b/g)].map(x=>x[1]))];return v.length?v.join(' / ')+' V':t;}
    if(k==='emergency'){const n=t.match(/\b\d{2,4}\b/g)||[];if(n.length===1||n[0]==='112')return n[0];return n.length?(window.obT?obT('Plusieurs numéros'):'Plusieurs numéros'):t;}
    return t;
  }
  function briefTiles(c){
    const b=guide?.[c]?.brief;if(!b)return '';
    const tiles=BRIEF_ROWS.filter(([k])=>b[k]).map(([k,,icon])=>{
      const label=window.obT?obT(TILE_LABEL[k]):TILE_LABEL[k],short=briefShort(k,b[k].t);
      return `<button type="button" class="cg-tile" data-cg-open="brief:${k}" aria-label="${esc(label)} : ${esc(b[k].t)}"${NT}>${cg(icon)}<b>${esc(label)}</b><span>${esc(short)}</span></button>`;
    });
    if(!tiles.length)return '';
    return `<section class="cg-sec cg-brief-tiles" aria-labelledby="cgBriefTitle"><h2 class="cg-h" id="cgBriefTitle">En bref</h2><div class="cg-tiles" style="--n:${tiles.length}">${tiles.join('')}</div></section>`;
  }
  /* Silhouette du sport (masque teinté par la couleur du texte), comme dans Explorer. */
  const sportMark=id=>`<i class="cg-mark" style="--m:url('${esc(window.PoulpyIcons?PoulpyIcons.mono(id):'')}')" aria-hidden="true"></i>`;
  const sportName=id=>sportLabel(id);
  /* Sports pratiqués dans les spots du pays, dans l’ordre de l’app. */
  function sportsIn(c){
    const set=new Set();for(const s of SPOT_LIST())if(s.country===c&&!s.custom)for(const a of s.sports||[])set.add(a);
    const order=typeof SPORTS!=='undefined'?SPORTS.map(x=>x.id):[...set];
    return order.filter(a=>set.has(a));
  }
  const monthLetter=m=>{try{return new Intl.DateTimeFormat(LG(),{month:'narrow'}).format(new Date(2026,m,15));}catch(_){return '';}};
  const monthLong=m=>{try{return new Intl.DateTimeFormat(LG(),{month:'long'}).format(new Date(2026,m,15));}catch(_){return '';}};
  const monthShort=m=>{try{return new Intl.DateTimeFormat(LG(),{month:'short'}).format(new Date(2026,m,15));}catch(_){return '';}};
  /* Meilleurs mois : place réservée (douze cases et une ligne de texte) remplie quand les normales sont là (fillMonths). */
  function monthsHTML(f){
    return `<div class="cg-months is-wait" data-cg-months="${esc(f)}">
      <p class="cg-months-head"><b>Les meilleurs mois</b> <small>d’après nos spots</small></p>
      <p class="cg-months-val" data-cg-val${NT}><i class="cult-skel"></i></p>
      <div class="cg-strip" aria-hidden="true"${NT}>${Array.from({length:12},(_,m)=>`<span><i></i><small>${esc(monthLetter(m))}</small></span>`).join('')}</div>
      <p class="cg-legend" aria-hidden="true"><span><i class="is-best"></i>Top dans tous nos spots</span><span><i class="is-good"></i>Top dans la moitié ou plus</span></p>
    </div>`;
  }
  /* Spots d’une famille dans le pays, photos d’abord (même ordre que « Les spots du pays »). */
  const familyList=(c,f)=>spotsOf(c).filter(y=>(y.s.sports||[]).some(a=>M.FAMILIES[f].includes(a)));
  const familyTitle=(c,f)=>api.sportTitle(f,sportsIn(c).filter(a=>M.FAMILIES[f].includes(a)),c,LG(),local(c));
  const spotsLabel=n=>n===1?'1 spot':`${n} spots`;
  /* Détail d’un sport (page qui glisse) : photo, titre, meilleurs mois, histoire, conseils, spots, sources. */
  function familyHTML(c,f,x){
    const sports=M.FAMILIES[f],list=familyList(c,f),cv=list.find(y=>y.p);
    const present=sportsIn(c).filter(a=>sports.includes(a)),title=familyTitle(c,f);
    return `<section class="cg-sport" data-cg-family="${esc(f)}" aria-labelledby="cgTitle-${esc(f)}">
      ${cv?`<div class="cg-sub-photo"><img src="${esc(cv.p.src)}" alt="" decoding="async"></div>`:''}
      <header class="cg-sport-head"><h2 class="cg-h cg-sub-title" id="cgTitle-${esc(f)}" tabindex="-1"${NT}>${esc(title)}</h2><p class="cg-sport-meta"><span class="cg-marks">${present.map(sportMark).join('')}</span><span>${esc(spotsLabel(list.length))}</span></p></header>
      ${monthsHTML(f)}
      <p class="cg-story"${NT}>${esc(x.story)}</p>
      ${x.tips.length?`<h3 class="cg-sub">Bon à savoir</h3><ul class="cg-tips">${x.tips.map(t=>`<li${NT}>${esc(t)}</li>`).join('')}</ul>`:''}
      ${list.length?`<div class="cg-spots"><h3 class="cg-sub">Nos spots</h3><div class="cult-spots-rail">${list.slice(0,10).map(y=>spotCard(y,sports)).join('')}</div></div>`:''}
      <p class="cg-sources"><span>Sources :</span> ${x.sources.map(([label,url])=>`<a href="${escUrl(url)}" target="_blank" rel="noopener noreferrer"${NT}>${esc(label)}</a>`).join('<span aria-hidden="true">, </span>')}</p>
    </section>`;
  }
  /* Familles du guide présentes dans les spots du pays (jamais de carte ni de section vide). */
  const familiesShown=c=>{const g=guide?.[c]?.sports;if(!g)return [];const fams=M.familiesOf(SPOT_LIST(),c);return M.FAMILY_ORDER.filter(f=>g[f]&&fams.includes(f));};
  /* « Les sports » : une grande carte photo par famille (photo d’un spot du pays pour ce sport, titre, nombre de spots,
     meilleurs mois une fois les normales chargées). Le détail s’ouvre au toucher. */
  function sportCards(c){
    const fams=familiesShown(c);if(!fams.length)return '';
    /* Photo de la carte : un spot du pays pour ce sport, autre que la grande photo du haut et que les autres cartes quand
       c’est possible. */
    const used=new Set([cover(c)?.s.id]);
    const card=f=>{const list=familyList(c,f),cv=list.find(y=>y.p&&!used.has(y.s.id))||list.find(y=>y.p);if(cv)used.add(cv.s.id);
      return `<button type="button" class="cg-card" data-cg-open="sport:${esc(f)}"><span class="cg-card-ph">${cv?`<img src="${esc(cv.p.thumb)}"${window.OceanPhotos?.sharp?.(cv.p,'240px')||''} alt="" loading="lazy" decoding="async">`:sportMark(M.FAMILIES[f][0])}</span><span class="cg-card-tx"><b${NT}>${esc(familyTitle(c,f))}</b><small>${esc(spotsLabel(list.length))}</small><small class="cg-when" data-cg-when="${esc(f)}"${NT}></small></span></button>`;};
    return `<section class="cg-sec" aria-labelledby="cgSportsTitle"><h2 class="cg-h" id="cgSportsTitle">Les sports</h2><div class="cg-cards${fams.length>2?' is-many':''}${fams.length===1?' is-one':''}">${fams.map(card).join('')}</div></section>`;
  }
  /* « La culture » : une carte illustrée par fait du pays (saluer, merci, plat, fête, la mer, le bon geste), un mot
     dessous ; le texte, la langue et la source s’ouvrent au toucher. Illustrations peintes de assets/fiche/ ; celles qui
     manquent encore (ILLUSTRATIONS-A-FAIRE.md, assets/guide-pays/) ont leur chemin prévu dans ART et un repli. */
  const ART_READY=new Set(['assets/guide-pays/saluer.webp','assets/guide-pays/saluer-mains-jointes.webp','assets/guide-pays/merci.webp','assets/guide-pays/mer.webp','assets/guide-pays/plat.webp']);
  /* Revue du 30 nov. : « Pour saluer » n’a plus la poignée de main (contre-sens pour Namaste, mains jointes) ni « Pour dire
     merci » le pictogramme de l’app ; en attendant saluer.webp et merci.webp, un pictogramme neutre en trait (LINE_ART). */
  const ART={hello:['assets/guide-pays/saluer.webp',null],thanks:['assets/guide-pays/merci.webp',null],food:['assets/guide-pays/plat.webp',null],fete:['assets/guide-pays/fete.webp','assets/fiche/fete.webp'],sea:['assets/guide-pays/mer.webp','assets/fiche/houle.webp'],respect:['assets/guide-pays/geste.webp','assets/fiche/coutume.webp']};
  /* La main ouverte de saluer.webp contredirait un salut « mains jointes » (Namaste, Ayubowan, salut khmer) : ces pays
     ont leur peinture des mains jointes (saluer-mains-jointes.webp), ou le pictogramme neutre si elle manque. */
  const joinedHands=c=>/mains jointes|palms pressed together|manos juntas/i.test(((data?.[c]||{}).hello||[])[1]||'');
  const JOINED='assets/guide-pays/saluer-mains-jointes.webp';
  const artOf=(k,c)=>{if(k==='hello'&&c&&joinedHands(c))return ART_READY.has(JOINED)?JOINED:null;const [want,fallback]=ART[k]||[];return want&&ART_READY.has(want)?want:fallback;};
  /* Repli en pictogramme plat (pas une peinture) : posé plus petit, au centre de la case. */
  const artCls=k=>{const a=artOf(k);return a&&a.includes('/pictos/')?' is-picto':'';};
  /* « À goûter » (2 déc.) : table.webp montre un poisson grillé avec du riz, ce qui contredisait la plupart des plats
     (poisson cru au lait de coco, ragoûts, viandes, pâtisseries). Depuis le 2 déc. au soir, plat.webp (une table dressée
     sans aucun plat, même style que saluer, merci et mer) ; le pictogramme en trait ne reste qu'en secours. */
  const LINE_ART={hello:CG.talk,thanks:CG.talk,food:CG.fork};
  const CULT_LABEL={hello:'Pour saluer',thanks:'Pour dire merci',food:'À goûter sur place',fete:'Une fête à vivre',sea:'La mer et ses traditions',respect:'Le bon geste'};
  /* « Le bon geste » (jury n° 3) : le libellé servait aussi de titre (« Le bon geste / Le bon geste »). Le titre est
     maintenant le début du geste, jusqu’à la première pause (virgule, deux-points, point, « et ») ; la suite devient le
     texte. Sans pause avant 70 signes, le geste entier sert de titre. */
  function respectParts(c){
    const t=String((data?.[c]||{}).respect||'').trim();if(!t)return ['',''];
    const rx=/(,\s|\s:\s|;\s|\.\s|\s(?:et|and|y)\s)/g;let m,cut=-1,len=0;
    while((m=rx.exec(t))){if(m.index>=20&&m.index<=70){cut=m.index;len=m[0].length;break;}if(m.index>70)break;}
    if(cut<0)return [t.replace(/\.$/,''),''];
    const rest=t.slice(cut+len).trim();
    return [t.slice(0,cut).trim(),rest.charAt(0).toUpperCase()+rest.slice(1)];
  }
  const respectTitle=c=>respectParts(c)[0];
  function cultureItems(c){
    const e=data?.[c]||{},out=[];
    if(e.hello)out.push(['hello',e.hello[0],true]);
    if(e.thanks)out.push(['thanks',e.thanks.word,true]);
    if(e.food)out.push(['food',e.food[0]]);
    if(e.fete)out.push(['fete',e.fete.title]);
    if(e.sea)out.push(['sea',e.sea.title]);
    if(e.respect)out.push(['respect',respectTitle(c)]);
    return out;
  }
  function cultureCards(c){
    const items=cultureItems(c);if(!items.length)return '';
    const card=([k,word,isWord])=>{const art=artOf(k,c),label=window.obT?obT(CULT_LABEL[k]):CULT_LABEL[k];
      const line=!art&&LINE_ART[k];
      return `<button type="button" class="cg-cult${art?artCls(k):line?' is-line':' no-art'}" data-cg-open="cult:${k}" aria-label="${esc(label)} : ${esc(word)}"${NT}><span class="cg-cult-art" aria-hidden="true">${art?`<img src="${esc(art)}" alt="" width="210" height="210" loading="lazy" decoding="async">`:line?cg(line):`<b>${esc(word)}</b>`}</span><span class="cg-cult-word${isWord?' is-word':''}">${esc(word)}</span></button>`;};
    return `<section class="cg-sec" aria-labelledby="cgCultTitle"><h2 class="cg-h" id="cgCultTitle">La culture</h2><div class="cg-cults">${items.map(card).join('')}</div></section>`;
  }
  /* Détail d’une carte de culture (page qui glisse). */
  function cultureHTML(c,k){
    const e=data?.[c]||{},art=artOf(k,c),pic=art?`<div class="cg-sub-art${artCls(k)}"><img src="${esc(art)}" alt="" width="210" height="210" decoding="async"></div>`:'';
    const head=t=>`${`<small class="cult-label">${esc(CULT_LABEL[k])}</small>`}<h2 class="cg-h cg-sub-title" id="cgSubTitle" tabindex="-1"${NT}>${t}</h2>`;
    if(k==='hello'&&e.hello)return `${pic}${head(qw(e.hello[0]))}${e.hello[1]?`<p class="cg-sub-text"${NT}>${esc(e.hello[1])}</p>`:''}${e.baseSrc?srcLink(e.baseSrc):''}`;
    if(k==='thanks'&&e.thanks)return `${pic}${head(qw(e.thanks.word))}<p class="cg-sub-text"${NT}>${esc(e.thanks.lang)}</p>${srcLink(e.thanks.src)}`;
    if(k==='food'&&e.food)return `${pic}${head(esc(e.food[0]))}${e.food[1]?`<p class="cg-sub-text"${NT}>${esc(e.food[1])}</p>`:''}`;
    if(k==='fete'&&e.fete)return `${pic}${head(esc(e.fete.title))}<p class="cg-when-big">${cg(CG.cal)}<b${NT}>${esc(e.fete.when)}</b></p><p class="cg-sub-text"${NT}>${esc(e.fete.text)}</p>${srcLink(e.fete.src)}`;
    if(k==='sea'&&e.sea)return `${pic}${head(esc(e.sea.title))}<p class="cg-sub-text"${NT}>${esc(e.sea.text)}</p>${srcLink(e.sea.src)}`;
    if(k==='respect'&&e.respect){const [ti,rest]=respectParts(c);return `${pic}${head(esc(ti))}${rest?`<p class="cg-sub-text"${NT}>${esc(rest)}</p>`:''}`;}
    return '';
  }
  /* Meilleurs mois : normales climatiques des spots (OceanSpotData, chargées à la demande comme pour le chapitre Saisons),
     règle du calendrier de la fiche (cultures-model.js, bestMonths ; SpotDataModel.topMonths). Un résultat par pays et
     par famille, gardé : les cartes et la page de détail disent la même chose. */
  const monthsDone=new Map();
  function monthsText(r,name){
    const SDM=window.SpotDataModel;if(!r||!SDM)return '';
    if(r.mostly&&r.months.length===12)return '';
    return r.ranges.length?SDM.periodText(r.ranges,name,LG(),r.mostly):'';
  }
  function paintMonths(root,c){
    if(!root)return;
    const put=(el,t,own)=>{const v=el.querySelector('[data-cg-val]');if(!v)return;if(own){v.setAttribute('translate','no');v.setAttribute('data-no-i18n','');}else{v.removeAttribute('translate');v.removeAttribute('data-no-i18n');}v.textContent=t;};
    const say=(el,t)=>{el.classList.remove('is-wait');el.classList.add('is-none');put(el,t,false);};
    root.querySelectorAll('[data-cg-months].is-wait').forEach(el=>{
      const k=c+'|'+el.dataset.cgMonths;if(!monthsDone.has(k))return;const r=monthsDone.get(k);
      if(r==='off'){say(el,'Repère indisponible hors connexion.');return;}
      if(r==='none'){say(el,'Repère indisponible pour le moment.');return;}
      if(r==='unseen'){say(el,'Vent local : nos moyennes ne le voient pas. Regarde la fiche de chaque spot.');return;}
      if(!r){say(el,'Pas encore de repère pour ces spots.');return;}
      el.classList.remove('is-wait');
      const t=monthsText(r,monthLong);
      if(t)put(el,t.charAt(0).toUpperCase()+t.slice(1),true);
      else if(r.mostly)put(el,'Chaque spot a sa saison : regarde sa fiche.',false);
      else put(el,'Aucun mois ne se détache.',false);
      /* Part de nos spots au top, mois par mois (cultures-model.js, bestMonths). */
      el.querySelectorAll('.cg-strip>span').forEach((cell,m)=>{cell.className='is-'+r.levels[m];});
    });
    root.querySelectorAll('[data-cg-when]').forEach(el=>{
      const r=monthsDone.get(c+'|'+el.dataset.cgWhen);if(!r||typeof r!=='object')return;
      const t=monthsText(r,monthShort);if(t&&el.textContent!==t)el.textContent=t;
    });
  }
  function fillMonths(c){
    const fams=familiesShown(c);if(!fams.length)return;
    const SDM=window.SpotDataModel,SD=window.OceanSpotData;
    const paint=()=>{if(current!==c||!dlg)return;paintMonths($('[data-cult-scroll]',dlg),c);paintMonths($('[data-cg-sub]',dlg),c);};
    if(fams.every(f=>monthsDone.has(c+'|'+f))){paint();return;}
    if(!SDM||!SD?.load){fams.forEach(f=>monthsDone.set(c+'|'+f,'none'));paint();return;}
    SD.load('climate').then(C=>{
      for(const f of fams)monthsDone.set(c+'|'+f,M.bestMonths(M.familySpots(SPOT_LIST(),c,f),f,C&&C.spots,SDM));
      paint();
    }).catch(()=>{if(current!==c||!dlg)return;fams.forEach(f=>{if(!monthsDone.has(c+'|'+f))monthsDone.set(c+'|'+f,'off');});paint();fams.forEach(f=>{if(monthsDone.get(c+'|'+f)==='off')monthsDone.delete(c+'|'+f);});});
  }
  /* « Pour saluer » et « Pour dire merci » : le mot et ses guillemets se lisent ensemble (espaces insécables, jamais un
     « » » seul à la ligne) ; un mot trop long pour la carte passe à un corps plus petit (data-fit 1 à 3, cultures.css). */
  function fitWords(){
    const run=()=>{try{document.querySelectorAll('.cult-word>b').forEach(b=>{b.removeAttribute('data-fit');for(let i=1;i<=3&&b.scrollWidth>b.clientWidth+1;i++)b.dataset.fit=String(i);});}catch(e){}};
    const next=f=>typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(f,0);
    next(run);
    try{document.fonts&&document.fonts.ready.then(()=>next(run));}catch(e){}
  }

  /* ---------- Page de détail (glisse par-dessus la page du pays) ----------
     Le focus va au titre de la page à l’ouverture et revient à la carte d’origine à la fermeture ; la page du pays
     dessous est inerte pendant ce temps. Retour : bouton, Échap, Retour de l’app (app-shell.js, closeTopOverlay). */
  let subFrom=null;
  function openSub(html,from){
    const d=sheet(),sub=$('[data-cg-sub]',d),box=$('[data-cult-scroll]',d);if(!sub||!html)return;
    sub.innerHTML=`<div class="cg-subbar"><button type="button" class="cult-icon cg-back" data-cg-back aria-label="Retour">${cg(CG.back)}</button></div><div class="cg-subscroll">${html}</div>`;
    /* Le titre de la page porte toujours l’identifiant lu par la région (aria-labelledby). */
    const t=sub.querySelector('.cg-sub-title');if(t){if(t.id&&t.id!=='cgSubTitle'){sub.setAttribute('aria-labelledby',t.id);}else{t.id='cgSubTitle';sub.setAttribute('aria-labelledby','cgSubTitle');}}
    subFrom=from||null;sub.hidden=false;box.inert=true;box.setAttribute('aria-hidden','true');
    sub.classList.remove('is-in');void sub.offsetWidth;if(!reduced())sub.classList.add('is-in');
    const sc=$('.cg-subscroll',sub),bar=$('.cg-subbar',sub),ph=$('.cg-sub-photo,.cg-sub-art',sub);sc.scrollTop=0;
    /* Bouton Retour sur une bande pleine dès que le contenu passe dessous (jamais un titre caché par lui). */
    let raf=0;sc.addEventListener('scroll',()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const lim=ph&&ph.classList.contains('cg-sub-photo')?ph.offsetHeight-60:2;bar.classList.toggle('is-solid',sc.scrollTop>lim);});},{passive:true});
    (t||$('[data-cg-back]',sub))?.focus({preventScroll:true});
    if(current)paintMonths(sub,current);
  }
  function closeSub(silent){
    const sub=dlg&&$('[data-cg-sub]',dlg);if(!sub||sub.hidden)return false;
    const box=$('[data-cult-scroll]',dlg);sub.hidden=true;sub.innerHTML='';box.inert=false;box.removeAttribute('aria-hidden');
    const f=subFrom;subFrom=null;if(!silent&&f?.isConnected)try{f.focus({preventScroll:true});}catch(_){}
    return true;
  }
  /* Jury n° 3 (15 déc.) : la page d’une carte de culture laissait 430 px vides sous trois lignes. Elle reprend le panneau
     de Découverte sur ordinateur : la vraie photo du pays en tête (et son crédit), l’illustration en vignette à côté du
     libellé, le mot, le texte, « Voir le pays » (retour à la page du pays), puis les autres cartes en deux colonnes. */
  function cultPageHTML(c,k,body){
    const cv=cover(c),raw=cv?(window.OceanPhotos?.lead?.(cv.s.id,null)||window.SPOT_PHOTOS?.[cv.s.id]||{}):{};
    const by=String(raw.author||'').replace(/\[\S+\s+([^\]]+)\]/g,'$1').trim(),who=[by,raw.license].filter(Boolean).join(', ');
    const ph=cv?`<div class="cg-sub-photo cg-cult-photo"><img src="${esc(cv.p.thumb)}"${window.OceanPhotos?.sharp?.(cv.p,'100vw')||''} alt="" decoding="async">${by?`<span class="cg-cult-credit">${esc(`Photo : ${who}`)}</span>`:''}</div>`:'';
    const others=cultureItems(c).filter(([k2])=>k2!==k).map(([k2,word])=>{const lab=window.obT?obT(CULT_LABEL[k2]):CULT_LABEL[k2];
      const w=k2==='respect'?respectTitle(c):word;
      return `<button type="button" class="cg-cult-other" data-cg-open="cult:${k2}" aria-label="${esc(lab)} : ${esc(w)}"><small>${esc(lab)}</small><b${NT}>${esc(w)}</b></button>`;}).join('');
    return `${ph}<div class="cg-cultpage${cv?' has-photo':''}">${body}<button type="button" class="ui-btn cg-cult-go" data-cg-back><span>Voir le pays</span></button></div>${others?`<div class="cg-cult-more"><h3 class="cg-cult-h3">À découvrir aussi</h3><div class="cg-cult-others">${others}</div></div>`:''}`;
  }
  function openSubFor(c,what,from){
    const [kind,k]=String(what).split(':');let html='';
    if(kind==='brief'){html=briefHTML(c).replace('<h2 class="cg-h" id="cgBriefTitle">','<h2 class="cg-h cg-sub-title" id="cgSubTitle" tabindex="-1">');}
    else if(kind==='sport'){const g=guide?.[c]?.sports?.[k];if(g)html=familyHTML(c,k,g);}
    else if(kind==='cult'){html=cultureHTML(c,k);if(html)html=cultPageHTML(c,k,html);}
    if(!html)return;
    openSub(html,from);
    if(kind==='brief'&&k){const f=$(`[data-cg-sub] [data-cg-fact="${k}"]`,dlg);if(f)f.classList.add('is-on');}
    if(kind==='sport')fillMonths(c);
  }

  /* Jury n° 5 : le crédit du haut de la fiche pays disait seulement le spot (« Photo : Lac du Bourget ») ; il dit aussi
     l’auteur et la licence de cette photo. */
  function photoWho(cv){
    const raw=(cv?.p&&cv.p.author?cv.p:null)||window.OceanPhotos?.lead?.(cv?.s?.id,null)||window.SPOT_PHOTOS?.[cv?.s?.id]||{};
    const by=String(raw.author||'').replace(/\[\S+\s+([^\]]+)\]/g,'$1').trim();
    return by?[by,raw.license].filter(Boolean).join(', '):'';
  }
  function pageHTML(c,{fresh=false}={}){
    const e=data?.[c]||{},cv=cover(c),s=read(),list=spotsOf(c),name=local(c);
    const next=M.nextCountry(names(),s,c,new Date()),nv=next&&cover(next);
    const foot=[];
    if(api.reviewed&&(e.sea||e.fete||e.thanks||e.baseSrc))foot.push(`<p class="cult-foot">Faits culturels relus le <span${NT}>${esc(new Date(api.reviewed+'T12:00:00').toLocaleDateString(LG(),{day:'numeric',month:'long',year:'numeric'}))}</span> sur les pages citées. Le bonjour, le plat et le bon geste viennent du carnet de voyage Ocean Buddy.</p>`);
    if(guide?.[c]?.reviewed&&(guide[c].brief||guide[c].sports))foot.push(`<p class="cult-foot">Guide du pays relu le <span${NT}>${esc(new Date(guide[c].reviewed+'T12:00:00').toLocaleDateString(LG(),{day:'numeric',month:'long',year:'numeric'}))}</span> sur les pages citées. Les meilleurs mois sont calculés d’après les moyennes climatiques de nos spots, jamais une prévision.</p>`);
    if(e.baseSrc&&(e.hello||e.langs))foot.push(`<p class="cult-base-src">${srcLink(e.baseSrc)}</p>`);
    return `<div class="cult-bar"><button type="button" class="cult-icon cult-close" data-cult-close aria-label="Fermer">${ICON.close}</button>${navigator.share||navigator.clipboard?`<button type="button" class="cult-icon" data-cult-share aria-label="Partager ce pays">${ICON.share}</button>`:''}</div>
      <header class="cult-hero${cv?'':' no-photo'}">
        ${cv?`<img class="cult-hero-img"${window.OceanPhotos?.big?.(cv.p,'100vw')||''} src="${esc(cv.p.src)}" alt="" decoding="async" fetchpriority="high">`:''}
        <div class="cult-hero-tx">
          <h1 id="cultTitle"${NT}>${esc(name)}</h1>
          ${list.length?`<p class="cult-count">${cg(CG.pin)}<span>${esc(spotsLabel(list.length))}</span></p>`:''}
          ${e.langs?`<p class="cult-langs"${NT}>${esc(e.langs)}</p>`:''}
        </div>
        ${cv?`<button type="button" class="cult-photo-of" data-cult-spot="${esc(cv.s.id)}"><span>Photo :</span> <span${NT}>${esc(shortName(cv.s))}${photoWho(cv)?` · ${esc(photoWho(cv))}`:''}</span></button>`:''}
        ${s.stamps[c]?stampHTML(c,s.stamps[c],{big:true,fresh}):''}
      </header>
      <div class="cult-body">
        ${briefTiles(c)}
        ${sportCards(c)}
        ${cultureCards(c)}
        ${list.length?`<section class="cult-spots" aria-labelledby="cultSpotsTitle"><div class="cult-spots-head"><h2 id="cultSpotsTitle">Les spots du pays</h2>${list.length>1?`<button type="button" data-cult-all="${esc(c)}">${list.length} spots</button>`:''}</div>
          <div class="cult-spots-rail">${list.slice(0,10).map(x=>spotCard(x)).join('')}</div></section>`:''}
        ${next?`<button type="button" class="cult-next" data-cult-open="${esc(next)}" data-cult-from="next">${nv?`<img src="${esc(nv.p.thumb)}" alt="" loading="lazy" decoding="async">`:''}<span><small>Prochaine escale</small><b${NT}>${esc(local(next))}</b>${word(next)?`<em${NT}>${qw(word(next))}</em>`:''}</span></button>`:''}
        ${foot.length?`<details class="cult-sources"><summary>Sources et relecture</summary>${foot.join('')}</details>`:''}
      </div>`;
  }
  function open(c,{from='',opener:o=null}={}){
    return Promise.all([load(),loadGuide().catch(()=>null)]).then(()=>{
      /* Pays connu seulement (propriété propre) : un lien #culture=constructor ouvrait une page « Object ». */
      if(typeof c!=='string'||!Object.prototype.hasOwnProperty.call(data,c))return;
      const isNew=addStamp(c);
      if(o&&!(dlg&&dlg.contains(o)))opener=o;else if(!dlg?.open)opener=document.activeElement;
      current=c;show(pageHTML(c,{fresh:isNew}));fitWords();fillMonths(c);
      if(isNew){buzz([10,40,18]);const n=M.count(read(),names());say(`Nouveau tampon : ${local(c)} (${n}/${names().length})`);}
      void from;
    });
  }
  /* Carnet de tampons : tous les pays, par continent ; les pays tamponnés portent leur tampon et sa date. */
  const WORLDS=[['eu','Europe'],['af','Afrique'],['as','Asie'],['oc','Océanie'],['na','Amérique du Nord'],['sa','Amérique du Sud']];
  function indexHTML(){
    const s=read(),all=names(),n=M.count(s,all),pct=all.length?Math.round(n/all.length*100):0;
    const by=new Map(WORLDS.map(([k])=>[k,[]]));
    /* Dans chaque continent, les pays tamponnés d’abord (du plus récent au plus ancien), puis les autres par nom. */
    for(const c of all.sort((a,b)=>(s.stamps[b]||'').localeCompare(s.stamps[a]||'')||local(a).localeCompare(local(b),LG()))){const w=data?.[c]?.w==='fr'?'eu':data?.[c]?.w||'eu';(by.get(w)||by.get('eu')).push(c);}
    const item=c=>{const cv=cover(c),on=!!s.stamps[c];return `<button type="button" class="cult-ix${on?' is-on':''}" data-cult-open="${esc(c)}" data-cult-from="index"${NT}>${cv?`<img src="${esc(cv.p.thumb)}" alt="" loading="lazy" decoding="async">`:'<i></i>'}<span><b>${esc(local(c))}</b>${word(c)?`<em>${qw(word(c))}</em>`:''}</span>${on?stampHTML(c,s.stamps[c]):''}</button>`;};
    return `<div class="cult-bar is-solid is-ix"><button type="button" class="cult-icon cult-close" data-cult-close aria-label="Fermer">${ICON.close}</button></div>
      <header class="cult-ixhead">
        <span class="cult-kicker">Tour du monde des cultures</span>
        <h1 id="cultTitle">Mes tampons</h1>
        <p class="cult-ixcount"><b>${n}</b><span>/${all.length}</span> <span>pays découverts</span></p>
        <div class="cult-bar-track" role="progressbar" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${n}" aria-label="Pays découverts"><i style="width:${pct}%"></i></div>
        <p class="cult-ixhint">Un tampon par pays : ouvre sa page ou trouve le mot du jour.</p>
      </header>
      <div class="cult-body cult-ixbody">${WORLDS.map(([k,label])=>{const l=by.get(k);if(!l?.length)return '';const m=l.filter(c=>s.stamps[c]).length;return `<section class="cult-ixsec"><h2>${esc(label)} <small${NT}>${m}/${l.length}</small></h2><div class="cult-ixgrid">${l.map(item).join('')}</div></section>`;}).join('')}</div>`;
  }
  function openIndex(o){
    return load().then(()=>{if(o)opener=o;current=null;show(indexHTML());fitIndex();});
  }
  /* Carnet : le nom du pays se lit en entier, jamais « … » (« SAINT VINCENT AND THE GRENADINES », « ISLAS VÍRGENES DE LOS
     ESTADOS UNIDOS »). Mesuré une fois posé (texte dans la langue affichée, polices chargées) : corps réduit sur une ligne
     (data-fit 1, 2 : la carte garde sa hauteur), sinon deux lignes (3, 4). cultures.css, .cult-ix b[data-fit]. */
  function fitIndex(){
    /* Dépassement d’une fraction de pixel compris (« UNITED ARAB EMIRAT… » : scrollWidth arrondi égal à clientWidth) : largeur
       réelle du texte comparée à celle de la boîte. */
    const over=el=>{if(el.scrollWidth>el.clientWidth)return true;try{const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect().width>el.getBoundingClientRect().width+.05;}catch(e){return false;}};
    const run=()=>{try{document.querySelectorAll('.cult-ix>span:not(.cult-stamp)>b').forEach(b=>{b.removeAttribute('data-fit');for(let i=1;i<=4&&over(b);i++)b.dataset.fit=String(i);});}catch(e){}};
    const next=f=>typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(f,0);
    next(run);
    try{document.fonts&&document.fonts.ready.then(()=>next(run));}catch(e){}
  }
  async function share(c){
    if(!c||!data?.[c])return;
    const e=data[c],PUBLIC='https://oceanbuddy.app/';
    const base=/^https?:$/.test(location.protocol)&&!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?location.origin+location.pathname:PUBLIC;
    const url=base+'#culture='+encodeURIComponent(c);
    const text=[e.name,e.hello?qt(e.hello[0]):'',e.thanks?qt(e.thanks.word):''].filter(Boolean).join(', ');
    try{
      if(navigator.share){await navigator.share({title:e.name,text,url});return;}
      await navigator.clipboard.writeText(text+' '+url);say('Lien du pays copié !');
    }catch(err){if(err?.name!=='AbortError')say('Partage impossible sur cet appareil.');}
  }

  /* ---------- Explorer, vue « Pays » : les pays par continent, avec recherche ----------
     Chaque ligne : la plus belle photo du pays (même choix que la page du pays), son nom, le nombre de spots, les
     pictogrammes des sports présents et le tampon du passeport s’il est déjà visité. Toucher une ligne ouvre la page. */
  let cHost=null,cQuery='';
  const searchKey=c=>M.norm([local(c),c,...(window.obT?[obT(c)]:[])].join(' '));
  /* Recherche : le début d’un mot du nom (« In » trouve Inde et Indonésie, pas Chine). */
  const matches=(key,q)=>!q||(' '+key).includes(' '+q);
  function rowHTML(c,s){
    const cv=cover(c),n=spotsOf(c).length,sp=sportsIn(c),on=!!s.stamps[c];
    return `<button type="button" class="cty-row${on?' is-on':''}" data-cult-open="${esc(c)}" data-cult-from="explore" data-cty-key="${esc(searchKey(c))}">
      <span class="cty-ph${cv?'':' no-photo'}">${cv?`<img src="${esc(cv.p.thumb)}"${window.OceanPhotos?.sharp?.(cv.p,'96px')||''} alt="" loading="lazy" decoding="async">`:sp[0]?sportMark(sp[0]):''}</span>
      <span class="cty-tx"><b${NT}>${esc(local(c))}</b><small>${n===1?'1 spot':`${n} spots`}</small><span class="cty-sports" role="img" aria-label="${esc(sp.map(sportName).join(', '))}"${NT}>${sp.map(sportMark).join('')}</span></span>
      ${on?stampHTML(c,s.stamps[c]):'<span class="cty-go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></span>'}
    </button>`;
  }
  function countriesHTML(){
    const s=read(),all=names(),by=new Map(WORLDS.map(([k])=>[k,[]]));
    for(const c of all.sort((a,b)=>local(a).localeCompare(local(b),LG()))){const w=data?.[c]?.w==='fr'?'eu':data?.[c]?.w||'eu';(by.get(w)||by.get('eu')).push(c);}
    const total=all.length;
    /* La recherche est celle de l’en-tête d’Explorer (« Un spot, un pays ») : dans cette vue, elle filtre les pays
       (explore-list.js appelle queryCountries). */
    return `<p class="cty-count" data-cty-count aria-live="polite">${total} pays</p>
      ${WORLDS.map(([k,label])=>{const l=by.get(k);if(!l?.length)return '';return `<section class="cty-sec" data-cty-sec><h2>${esc(label)} <small${NT}>${l.length}</small></h2><div class="cty-list">${l.map(c=>rowHTML(c,s)).join('')}</div></section>`;}).join('')}
      <div class="cty-empty" data-cty-empty hidden><img src="assets/poulpy/adulte/voyageur.webp" alt="" width="96" height="96" loading="lazy" decoding="async"><p class="ui-text" data-cty-empty-tx></p></div>`;
  }
  function filterCountries(){
    if(!cHost)return;
    const q=M.norm(cQuery);let shown=0;
    cHost.querySelectorAll('[data-cty-sec]').forEach(sec=>{
      let n=0;sec.querySelectorAll('.cty-row').forEach(r=>{const ok=matches(r.dataset.ctyKey,q);r.hidden=!ok;if(ok)n++;});
      sec.hidden=!n;const sm=sec.querySelector('h2>small');if(sm)sm.textContent=String(n);shown+=n;
    });
    const count=cHost.querySelector('[data-cty-count]');if(count)count.textContent=shown===1?'1 pays':`${shown} pays`;
    const empty=cHost.querySelector('[data-cty-empty]');
    if(empty){empty.hidden=shown>0;if(!shown)empty.querySelector('[data-cty-empty-tx]').textContent=`Aucun pays ne correspond à « ${cQuery.trim()} ».`;}
  }
  /* Appelé par setView('countries') (app.js) : la liste est refaite à chaque ouverture (tampons à jour), la recherche
     reste. host : #countryView. */
  function renderCountries(host){
    return load().then(()=>{
      if(!host)return;
      cHost=host;
      host.innerHTML=`<div class="cty-view">${countriesHTML()}</div>`;
      filterCountries();
    });
  }
  /* Recherche de l’en-tête d’Explorer, vue Pays : le début d’un mot du nom (« In » : Inde et Indonésie). */
  function queryCountries(q){cQuery=String(q||'');filterCountries();}
  /* Tampon gagné pendant que la vue est ouverte (page du pays, mot du jour) : la ligne prend son tampon. */
  function syncCountries(){
    if(!cHost||!cHost.isConnected||cHost.style.display==='none')return;
    const s=read();
    cHost.querySelectorAll('.cty-row').forEach(r=>{
      const c=r.dataset.cultOpen,on=!!s.stamps[c];if(on===r.classList.contains('is-on'))return;
      const t=document.createElement('div');t.innerHTML=rowHTML(c,s);const n=t.firstElementChild;n.hidden=r.hidden;r.replaceWith(n);if(opener===r)opener=n;
    });
  }

  /* ---------- Onglet « Pays » (3 déc. 2026 ; maquette A « l’évasion d’abord », avec trois apports de B) ----------
     index.html pose l’écran #pays (titre, compteur du tour du monde, recherche, filtres, place réservée) ; cultures-boot.js
     appelle renderPays à l’ouverture de l’onglet, après la levée du rideau. Ici :
     - en haut, le nombre de pays et de spots, et le compteur des tampons (le carnet s’ouvre au toucher) ;
     - « En saison en <mois> » : grandes cartes des pays qui ont le plus de spots en saison ce mois-ci (data/seasons.json),
       chacune avec la photo d’un de ces spots, son bonjour et ses sports ;
     - puis les pays par continent, en cartes photo (nom et bonjour sur la photo, nombre de spots, un soleil si le pays a
       des spots en saison, un petit tampon s’il est visité), du plus grand nombre de spots au plus petit (CulturesModel.paysRows) ;
     - filtres : tous, en saison, un continent ; recherche par début de mot (CulturesModel.paysShown).
     Photos réelles seulement, choisies par éclat et sans trop de ciel (CulturesModel.coverKey, assets/data/photo-sky.json),
     pleine définition sur les écrans denses (OceanPhotos.sharp). Toucher un pays ouvre sa page (data-cult-open). Rien n’est
     inventé : nombres, saisons et bonjours viennent des données de l’app. */
  let sky=null,skyLoading=null,seasonsLoading=null;
  function loadSky(){
    if(sky)return Promise.resolve(sky);
    if(!skyLoading)skyLoading=fetch('assets/data/photo-sky.json').then(r=>r.ok?r.json():null).catch(()=>null).then(d=>{if(d&&typeof d==='object')sky=d;skyLoading=null;return sky||{};});
    return skyLoading;
  }
  /* Saisons : déjà chargées par home-feed.js avant la levée du rideau ; sinon demandées ici (null si introuvables). */
  function loadSeasons(){
    if(window.OCEAN_SEASONS)return Promise.resolve(window.OCEAN_SEASONS);
    if(!seasonsLoading)seasonsLoading=fetch('data/seasons.json').then(r=>r.ok?r.json():null).catch(()=>null).then(d=>{seasonsLoading=null;return d&&typeof d==='object'?d:null;});
    return seasonsLoading;
  }
  const worldOf=c=>{const w=data?.[c]?.w;return w==='fr'?'eu':w||'eu';};
  /* tall : carte verticale (la photo y garde toute sa hauteur, le ciel compte) ; une grande carte en paysage montre la
     photo presque entière, le ciel n’y retire rien. */
  const coverOf=(list,tall=true)=>{let best=null;for(const x of list){if(!x.p)continue;const k=M.coverKey(window.OCEAN_PHOTO_SCORES?.[x.s.id],x.p.w,tall?sky?.[x.s.id]:0);if(!best||k>best.k||(k===best.k&&x.s.id<best.x.s.id))best={x,k};}return best?best.x:null;};
  const SUN='<svg class="pays-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5 7 7M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5"/></svg>';
  const PIN='<svg class="pays-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>';
  /* Largeur utile de la photo (une photo en paysage, rognée dans une carte verticale, s’affiche sur toute sa hauteur). */
  /* Grand écran (mesuré le 15 déc. de 960 à 2560 px) : une carte fait au plus 250 px de large sur 290 de haut, une grande
     carte « en saison » 320 sur 264. La photo couvre la carte : une photo très large (panorama) s’y affiche sur toute la
     hauteur, plus large que la carte. sizes = la plus grande des deux largeurs, pour que le navigateur prenne la version
     grand écran (photo.hd, 1920 px) seulement quand l’écran en a besoin. */
  const coverW=(p,w,h)=>Math.round(Math.max(w,p&&p.w&&p.h?h*p.w/p.h:0))+'px';
  const tileSizes=p=>matchMedia('(min-width:960px)').matches?coverW(p,380,290):'calc((100vw - 42px) * .9)',bigSizes=p=>coverW(p,380,264);
  let pHost=null,pRows=null,pRow=new Map(),pMonth=-1,pSeasons,pFilter='all',pQuery='',pBound=false;
  const seasonLabel=n=>n===1?'1 spot en saison':`${n} spots en saison`;
  const countriesLabel=n=>n===1?'1 pays':`${n} pays`;
  /* Crédit de la photo d’une carte (auteur et licence), en infobulle au survol de l’image (revue du 14 déc.). */
  function creditT(id){
    const raw=window.OceanPhotos?.lead?.(id,null)||window.SPOT_PHOTOS?.[id]||{},by=String(raw.author||'').replace(/\[\S+\s+([^\]]+)\]/g,'$1').trim();
    return by?` title="${esc(`Photo : ${[by,raw.license].filter(Boolean).join(', ')}`)}"`:'';
  }
  /* Jury n° 2 : le même crédit en pastille, visible au survol ou au focus de la carte sur ordinateur (cultures.css). */
  function creditS(id){
    const raw=window.OceanPhotos?.lead?.(id,null)||window.SPOT_PHOTOS?.[id]||{},by=String(raw.author||'').replace(/\[\S+\s+([^\]]+)\]/g,'$1').trim();
    const who=[by,raw.license].filter(Boolean).join(', ');
    return by?`<span class="ph-credit" aria-hidden="true">${esc(`Photo : ${who}`)}</span>`:'';
  }
  function paysCard(r,s){
    const c=r.country,cv=coverOf(spotsOf(c)),w=word(c),on=!!s.stamps[c],sp=cv?[]:sportsIn(c);
    return `<button type="button" class="pays-card${r.season?' is-season':''}${on?' is-on':''}${cv?'':' no-photo'}" data-cult-open="${esc(c)}" data-cult-from="pays" data-pays-key="${esc(searchKey(c))}"${cv?creditT(cv.s.id):''}>
      ${cv?`<img src="${esc(cv.p.thumb)}"${window.OceanPhotos?.sharp?.(cv.p,tileSizes(cv.p))||''} alt="" loading="lazy" decoding="async">${creditS(cv.s.id)}`:sp[0]?`<span class="pays-art">${sportMark(sp[0])}</span>`:''}
      <span class="pays-tx"><b${NT}>${esc(local(c))}</b>${w?`<i${NT}>${qw(w)}</i>`:''}</span>
      <span class="pays-n">${r.season?SUN:PIN}<span class="pays-n-all">${esc(spotsLabel(r.n))}</span>${r.season?`<span class="pays-n-in">${esc(`${r.season} en saison`)}</span><span class="pays-sr">En saison</span>`:''}</span>
      ${on?'<img class="pays-stamp" src="assets/ui/tampon-vague.webp" alt="" width="230" height="230" loading="lazy" decoding="async"><span class="pays-sr">Pays tamponné</span>':''}
    </button>`;
  }
  /* Grande carte « en saison » : la photo d’un spot du pays en saison ce mois-ci, et les sports de ces spots. */
  function paysBig(r){
    const c=r.country,month=pMonth,inS=spotsOf(c).filter(x=>(pSeasons?.[x.s.id]||[]).includes(month));
    const cv=coverOf(inS,false)||coverOf(spotsOf(c),false),w=word(c);
    const set=new Set();for(const x of inS)for(const a of x.s.sports||[])set.add(a);
    const sp=(typeof SPORTS!=='undefined'?SPORTS.map(x=>x.id):[...set]).filter(a=>set.has(a)).slice(0,4);
    return `<button type="button" class="pays-big" data-cult-open="${esc(c)}" data-cult-from="pays"${cv?creditT(cv.s.id):''}>
      ${cv?`<img src="${esc(cv.p.thumb)}"${window.OceanPhotos?.sharp?.(cv.p,bigSizes(cv.p))||''} alt="" loading="lazy" decoding="async">${creditS(cv.s.id)}`:''}
      <span class="pays-big-n">${SUN}<span>${esc(seasonLabel(r.season))}</span></span>
      <span class="pays-big-tx"><b${NT}>${esc(local(c))}</b>${w?`<i${NT}>${qw(w)}</i>`:''}${sp.length?`<span class="pays-big-sp" role="img" aria-label="${esc(sp.map(sportName).join(', '))}"${NT}>${sp.map(sportMark).join('')}</span>`:''}</span>
    </button>`;
  }
  /* Rangée du haut : les pays à l’eau chaude ce mois-ci (même règle que « Les pays à découvrir » de l’accueil : au moins
     trois spots en saison, eau moyenne d’au moins 20 °C), pour que l’onglet et l’accueil disent la même chose. Sans les
     normales d’eau (chargement manqué) : les pays en saison, sous leur titre d’avant. */
  function paysBodyHTML(){
    const s=read(),warm=M.paysWarm?M.paysWarm(pRows):[],season=warm.length?warm:M.paysSeason(pRows),rail=season.filter(r=>coverOf(spotsOf(r.country))).slice(0,10);
    const title=warm.length?`À découvrir en ${monthLong(pMonth)}`:`En saison en ${monthLong(pMonth)}`;
    const head=rail.length?`<section class="pays-sec pays-season" data-pays-rail aria-labelledby="paysSeasonT">
        <div class="ui-head"><h2 class="ui-title" id="paysSeasonT">${esc(title)}</h2><span class="ui-note">${esc(countriesLabel(rail.length))}</span></div>
        <div class="pays-rail">${rail.map(paysBig).join('')}</div></section>`:'';
    return head+WORLDS.map(([k,label])=>{const l=pRows.filter(r=>r.world===k);if(!l.length)return '';
      return `<section class="pays-sec" data-pays-sec="${k}" aria-labelledby="paysT${k}"><h2 class="pays-h2" id="paysT${k}">${esc(label)} <small data-pays-count${NT}>${l.length}</small></h2><div class="pays-grid">${l.map(r=>paysCard(r,s)).join('')}</div></section>`;}).join('')
      +`<div class="cty-empty pays-empty" data-pays-empty hidden><img src="assets/poulpy/adulte/voyageur.webp" alt="" width="96" height="96" loading="lazy" decoding="async"><p class="ui-text" data-pays-empty-tx></p></div>`;
  }
  /* En-tête : « 118 pays, 774 spots » et le compteur des tampons (« 1/118 »). */
  function paysHead(){
    const root=document.getElementById('pays');if(!root||!pRows)return;
    const sub=root.querySelector('[data-pays-sub]'),n=root.querySelector('[data-pays-n]'),all=names();
    const total=pRows.reduce((a,r)=>a+r.n,0),line=`${all.length} pays, ${total} spots`,count=`${M.count(read(),all)}/${all.length}`;
    if(sub&&sub.dataset.v!==line){sub.dataset.v=line;sub.textContent=line;}
    if(n&&n.textContent!==count)n.textContent=count;
    const tour=root.querySelector('.pays-tour');if(tour)tour.setAttribute('aria-label',`Mes tampons : ${count}`);
  }
  function paysApply(){
    const root=document.getElementById('pays');if(!root||!pHost||!pRows)return;
    const q=pQuery.trim();let shown=0;
    root.querySelectorAll('[data-pays-f]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.paysF===pFilter)));
    /* Filtre « En saison » : chaque carte dit combien de ses spots sont en saison (« 6 en saison », court pour tenir
       dans la pastille d’une carte étroite, en espagnol aussi). */
    pHost.classList.toggle('is-season-mode',pFilter==='season');
    paysSort();
    const rail=pHost.querySelector('[data-pays-rail]');if(rail)rail.hidden=pFilter!=='all'||!!M.norm(q);
    pHost.querySelectorAll('[data-pays-sec]').forEach(sec=>{
      let n=0;sec.querySelectorAll('.pays-card').forEach(el=>{const r=pRow.get(el.dataset.cultOpen),ok=!!r&&M.paysShown(r,pFilter,el.dataset.paysKey,q);el.hidden=!ok;if(ok)n++;});
      sec.hidden=!n;const sm=sec.querySelector('[data-pays-count]');if(sm)sm.textContent=String(n);shown+=n;
    });
    paysBalance();
    const empty=pHost.querySelector('[data-pays-empty]');
    if(empty){empty.hidden=shown>0;if(!shown)empty.querySelector('[data-pays-empty-tx]').textContent=q?`Aucun pays ne correspond à « ${q} ».`:'Aucun pays en saison ce mois-ci.';}
  }
  /* Grand écran (revue du 14 déc. 2026) : une rangée incomplète en fin de continent laissait un trou (952 px à côté de
     « Sainte-Lucie », seule sur sa ligne). Les cartes de la dernière rangée se partagent la ligne entière (grid-column:
     span), à la hauteur des autres. Recalculé au filtre, à la recherche et au redimensionnement ; rien sous 960 px. */
  /* Jury n° 2 : étirer la dernière carte inversait la hiérarchie (Sainte-Lucie, 1 spot, en bandeau de 1178 px, photo
     floue). Maintenant ce sont les premiers pays du continent (ceux qui ont le plus de spots) qui prennent deux colonnes,
     autant qu’il manque de places dans la dernière rangée : jamais plus de deux colonnes, jamais de trou (une carte large
     ne commence pas sur la dernière colonne d’une rangée). Leur photo suit leur largeur (sizes), nette. */
  let pBalT=0;
  function paysBalance(){
    if(!pHost)return;const wide=matchMedia('(min-width:960px)').matches;
    pHost.querySelectorAll('.pays-grid').forEach(g=>{
      const cards=[...g.querySelectorAll(':scope>.pays-card')];
      cards.forEach(el=>{if(el.style.gridColumn){el.style.gridColumn='';el.style.height='';el.classList.remove('is-wide');const im=el.querySelector(':scope>img[sizes]');if(im&&im.dataset.sz)im.sizes=im.dataset.sz;}});
      if(!wide||!g.offsetWidth)return;
      const shown=cards.filter(el=>!el.hidden),tracks=getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean),cols=tracks.length,r=shown.length%cols;
      if(!r||cols<2||!shown.length)return;
      const h=shown[0].offsetHeight,gap=parseFloat(getComputedStyle(g).columnGap)||0,w2=Math.round(2*(parseFloat(tracks[0])||0)+gap);
      /* Jury n° 3 : à 1920 (7 colonnes), trois grandes cartes puis une petite (« Italie ») faisaient orpheline. Les cartes
         élargies se répartissent sur les rangées : au plus un tiers des colonnes par rangée (2 + 2 + 1 + 1 + 1). */
      const plan=cap=>{let need=cols-r,pos=0,inRow=0;const out=[];
        for(const el of shown){
          if(!need)break;
          if(pos===0)inRow=0;
          if(cols-pos>=2&&inRow<cap){inRow++;out.push(el);need--;pos+=2;}else pos+=1;
          if(pos>=cols)pos=0;
        }
        return {out,need};};
      const a=plan(Math.max(1,Math.floor(cols/3))),wides=a.need?plan(cols).out:a.out;
      for(const el of wides){
        el.style.gridColumn='span'+' '+2;el.style.height=h+'px';el.classList.add('is-wide');
        const im=el.querySelector(':scope>img[sizes]');if(im){if(!im.dataset.sz)im.dataset.sz=im.sizes;im.sizes=w2+'px';}
      }
    });
  }
  addEventListener('resize',()=>{clearTimeout(pBalT);pBalT=setTimeout(paysBalance,160);});
  /* Filtre « En saison » : dans chaque continent, les pays au plus grand nombre de spots en saison d’abord, et les
     continents dans le même ordre (leur total de spots en saison) ; les autres filtres reprennent l’ordre d’origine (le
     plus de spots d’abord). Un toucher de filtre seulement : rien ne bouge pendant qu’on regarde. */
  let pOrder='';
  function paysSort(){
    const mode=pFilter==='season'?'season':'all';if(!pHost||mode===pOrder)return;pOrder=mode;
    const at=new Map(pRows.map((r,i)=>[r.country,i])),row=el=>pRow.get(el.dataset.cultOpen)||{},pos=el=>at.get(el.dataset.cultOpen)??1e9;
    const secs=[...pHost.querySelectorAll('[data-pays-sec]')],worlds=WORLDS.map(([k])=>k),w=sec=>worlds.indexOf(sec.dataset.paysSec);
    const total=sec=>[...sec.querySelectorAll('.pays-card')].reduce((a,el)=>a+(row(el).season||0),0);
    for(const sec of secs){
      const g=sec.querySelector('.pays-grid');if(!g)continue;
      [...g.querySelectorAll(':scope>.pays-card')].sort((a,b)=>(mode==='season'?(row(b).season||0)-(row(a).season||0):0)||pos(a)-pos(b)).forEach(el=>g.append(el));
    }
    const end=pHost.querySelector('[data-pays-empty]');
    secs.sort((a,b)=>(mode==='season'?total(b)-total(a):0)||w(a)-w(b)).forEach(sec=>pHost.insertBefore(sec,end));
  }
  /* Recherche, effacement et filtres : écoutés une seule fois sur l’écran (index.html). */
  function bindPays(){
    if(pBound)return;const root=document.getElementById('pays');if(!root)return;pBound=true;
    const input=$('#paysSearch',root),clear=$('[data-pays-clear]',root);
    const set=v=>{pQuery=String(v||'');if(clear)clear.hidden=!pQuery;paysApply();};
    input?.addEventListener('input',()=>set(input.value));
    input?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}});
    if(clear)clear.addEventListener('click',()=>{input.value='';set('');input.focus();});
    root.addEventListener('click',e=>{const b=e.target.closest('[data-pays-f]');if(!b||b.hidden)return;pFilter=b.dataset.paysF;paysApply();});
  }
  /* Ouverture de l’onglet : construit une fois (refait si le mois ou les saisons ont changé), sinon met les tampons à jour. */
  /* Normales d’eau (spot-data.js, fichier « lite ») pour la rangée « À découvrir » ; absentes, la rangée d’avant. */
  const loadSea=()=>(window.OceanSpotData?.load?window.OceanSpotData.load('lite'):Promise.resolve(null)).catch(()=>null);
  function renderPays(host){
    return Promise.all([load(),loadSky(),loadSeasons(),loadSea()]).then(([,,seas,lite])=>{
      if(!host)return;
      const month=new Date().getMonth(),root=document.getElementById('pays');
      if(host!==pHost||!pRows||month!==pMonth||seas!==pSeasons){
        pHost=host;pMonth=month;pSeasons=seas;
        const sea=lite?(sp,mm)=>{const r=lite[sp.id],a=r&&r[0];return a&&a[mm]!=null?a[mm]:null;}:null;
        pRows=M.paysRows({names:names(),spots:SPOT_LIST(),seasons:seas||{},month,worldOf,label:local,lang:LG(),sea});pOrder='';
        pRow=new Map(pRows.map(r=>[r.country,r]));
        /* Sans données de saison : pas de filtre « En saison » (on ne dit jamais en saison sans le savoir). */
        const chip=root?.querySelector('[data-pays-f="season"]');if(chip)chip.hidden=!seas;if(!seas&&pFilter==='season')pFilter='all';
        host.innerHTML=paysBodyHTML();host.removeAttribute('aria-busy');
      }else syncPays();
      bindPays();paysHead();paysApply();requestAnimationFrame(()=>requestAnimationFrame(paysBalance));
    });
  }
  /* Tampon gagné (page du pays, mot du jour) : la carte prend son petit tampon, le compteur avance. */
  function syncPays(){
    if(!pHost||!pRows)return;
    const s=read();
    pHost.querySelectorAll('.pays-card').forEach(card=>{
      const c=card.dataset.cultOpen,on=!!s.stamps[c],r=pRow.get(c);if(!r||on===card.classList.contains('is-on'))return;
      const t=document.createElement('div');t.innerHTML=paysCard(r,s);const n=t.firstElementChild;n.hidden=card.hidden;card.replaceWith(n);if(opener===card)opener=n;
    });
    paysHead();
  }

  /* ---------- Profil : « Cultures découvertes » ---------- */
  function renderPassport(){
    const profile=$('#profile');if(!profile)return;
    let card=$('#cultPassport');
    if(!card){
      const pp=$('#oceanPassport');if(!pp)return;
      card=document.createElement('section');card.id='cultPassport';card.className='cult-pp';card.setAttribute('aria-label','Cultures découvertes');
      pp.after(card);
    }
    const s=read(),all=names(),n=M.count(s,all),last=M.recent(s,6),pct=all.length?Math.max(n?3:0,Math.round(n/all.length*100)):0;
    card.innerHTML=`<div class="cult-pp-head"><div><small>Tour du monde des cultures</small><h2>Cultures découvertes</h2></div><p class="cult-pp-count"><b>${n}</b><span>/${all.length}</span></p></div>
      <div class="cult-bar-track" aria-hidden="true"><i style="width:${pct}%"></i></div>
      ${last.length?`<div class="cult-pp-stamps">${last.map(x=>`<button type="button" class="cult-pp-stamp" data-cult-open="${esc(x.country)}" data-cult-from="passport" aria-label="${esc(local(x.country))}"${NT}>${stampHTML(x.country,x.date)}</button>`).join('')}</div>`
        :`<p class="cult-pp-empty">Ouvre la page d’un pays ou trouve le mot du jour : ton premier tampon t’attend.</p>`}
      <button type="button" class="cult-pp-go" data-cult-index>Voir mon carnet de tampons</button>`;
  }
  const origProfile=window.renderProfile;
  if(typeof origProfile==='function'&&!origProfile._cult){const w=function(...a){const r=origProfile.apply(this,a);try{renderPassport();}catch(e){console.warn(e);}return r;};w._cult=true;window.renderProfile=w;}

  /* ---------- Explorer : bandeau « Découvrir <pays> » (destination ou recherche) ---------- */
  let labels=null;
  function countryLabels(){
    if(labels||!data)return labels;
    labels={};for(const [k,c] of Object.entries(data))labels[k]=[c.name];
    return labels;
  }
  function wanted(){
    const country=typeof spotCountry!=='undefined'&&spotCountry?spotCountry:null;
    if(country&&data?.[country])return country;
    const q=typeof currentSearch==='string'?currentSearch:'';
    return q&&data?M.matchCountry(q,countryLabels()):null;
  }
  function syncBanner(){
    const list=$('#spotList');if(!list||!data)return;
    const c=wanted();let el=$('#cultExplore');
    if(!c){if(el)el.hidden=true;return;}
    if(!el){el=document.createElement('button');el.type='button';el.id='cultExplore';el.className='cult-ex';el.dataset.cultFrom='search';list.before(el);}
    if(el.dataset.cultOpen!==c||el.hidden){
      const cv=cover(c),e=data[c],w=[e.hello?.[0],e.thanks?.word].filter(Boolean);
      el.dataset.cultOpen=c;
      el.innerHTML=`${cv?`<img src="${esc(cv.p.thumb)}" alt="" loading="lazy" decoding="async">`:''}<span><small>Tour du monde des cultures</small><b${NT}>${esc(api.discover(c,LG(),local(c)))}</b>${w.length?`<em${NT}>${w.map(qw).join(', ')}</em>`:''}</span>${stamped(c)?'<i class="cult-ex-ok" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></i>':''}`;
      el.hidden=false;
    }
  }

  /* ---------- Démarrage (après la levée du rideau) ---------- */
  let started=false;
  function start(){
    if(started)return;started=true;
    load().then(()=>{
      fillHome();renderPassport();syncBanner();
      const list=$('#spotList');if(list)new MutationObserver(()=>syncBanner()).observe(list,{childList:true});
      $('#spotSearch')?.addEventListener('input',()=>setTimeout(syncBanner,0));
    }).catch(()=>{
      /* Hors connexion sur le site : le jeu l’indique, sans changer la hauteur de la carte (qui reste à remplir) ;
         au retour du réseau, un seul nouvel essai remplit les mots et le jeu sur place (fillHome). */
      started=false;api.offline?.();api.whenOnline?.(start);
    });
  }
  /* Changement de jour pendant que l’app reste ouverte : le jeu de la veille laisse place au nouveau mot. */
  document.addEventListener('visibilitychange',()=>{if(document.hidden||!data)return;const d=M.dayKey(new Date());if(quizCache&&quizCache.d!==d){const bodies=document.querySelectorAll('[data-cult-quiz-body]');bodies.forEach(body=>{const t=document.createElement('div');t.innerHTML=quizHTML();body.replaceWith(t.firstElementChild);});if(bodies.length){fitDone();syncMeta();}}});

  window.addEventListener('resize',()=>{if(document.querySelector('.cult-quiz-go,.cult-choice'))fitDone();});
  window.addEventListener('resize',()=>{if(document.querySelector('dialog.cult-sheet[open] .cult-ix'))fitIndex();});
  api._view={word,stamped,fillHome,quizHTML,choose,open,openIndex,start,load,loadGuide,renderPassport,fitDone,renderCountries,renderPays,pageHTML,
    queryCountries,countryQuery:()=>cQuery,closeSub:()=>closeSub(),briefShort,sportCards,cultureCards,openSubFor,
    briefPage:c=>briefHTML(c),sportPage:(c,f)=>guide?.[c]?.sports?.[f]?familyHTML(c,f,guide[c].sports[f]):'',culturePage:(c,k)=>cultureHTML(c,k),
    /* Découverte (lot A2) : photo du pays, nom dans la langue, cartes de culture, pays du jour, petit carnet. */
    cover,local,cultureItems,dayPool,tour};
  start();
})();
