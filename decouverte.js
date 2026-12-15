/* Ocean Buddy — l’onglet « Découverte » (lot A2 de la refonte, 14 déc. 2026).
   Chaque jour, de quoi rêver et apprendre sur l’océan et ceux qui vivent au bord : les photos d’abord, le jeu ensuite.
   Écran racine #decouverte (index.html), rempli à la première ouverture de l’onglet, après la levée du rideau. Sept blocs,
   tous tirés d’un contenu qui existe déjà dans l’app (rien n’est inventé, aucun classement) :
   1. l’en-tête : « Découverte » et la date du jour (index.html) ;
   2. la culture du jour (« Ici, on vit comme ça ») : la photo du pays et ses six cartes de culture (cultures.js) ; un pays
      qui a ses six cartes, hors de la rangée « À découvrir en <mois> » de l’onglet Pays, un par jour ;
   3. « Le savais-tu ? » : trois spots avec leur photo et leur anecdote (catalogue), changés chaque jour ;
   4. le mot du jour et 5. la saison de vent : les cartes du carnet du mois de l’accueil (home-feed.js, OceanHomeFeed.carnet) ;
   6. le tour du monde : les tampons gagnés (cultures.js), sinon des pays à découvrir ; « Mes tampons » ouvre le carnet ;
   7. le quiz (openQuiz, app.js), avec l’illustration de Profil > Jouer.
   Chaque bloc a sa hauteur dès sa pose (decouverte.css) : l’arrivée des données remplit sur place, rien ne saute.
   Mouvement : entrée des blocs une seule fois (ui-accueil.css, .ac-go .ac-in), rien en mouvement réduit.
   Le modèle (tirages du jour) est pur et testé : tests/decouverte.test.js. */
(function(root){
  'use strict';

  /* ---------- Modèle : les tirages du jour ---------- */
  /* Jour de l’année (0 le 1er janvier), à l’heure locale : le même toute la journée, différent le lendemain. */
  function dayOfYear(date){
    const d=date instanceof Date?date:new Date(date);
    return Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,1))/864e5);
  }
  const ident=list=>list;
  /* Pays de la culture du jour : parmi full (pays aux six cartes, rangés par nom), sans ceux de la rangée de saison du mois
     (season) ; un par jour (rotate : HomeLayout.rotate). Puis, pour le bloc des tampons sans tampon, les suivants. */
  function cultureList({full,season,date,rotate=ident}){
    const shown=new Set(season||[]);
    return rotate((full||[]).filter(c=>!shown.has(c)),dayOfYear(date||new Date()));
  }
  function pickCulture(o){return cultureList(o)[0]||null;}
  /* Trois histoires : les spots qui ont une anecdote et une vraie photo, rangés par identifiant, décalés de trois chaque
     jour ; jamais deux du même pays. */
  function pickStories({spots,anec,hasPhoto,date,rotate=ident,n=3}){
    const list=(spots||[]).filter(s=>s&&!s.custom&&anec&&anec[s.id]&&hasPhoto(s)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    const out=[],seen=new Set();
    for(const s of rotate(list,dayOfYear(date||new Date())*n)){
      if(out.length>=n)break;
      const c=s.country||'';if(seen.has(c))continue;
      seen.add(c);out.push(s);
    }
    return out;
  }
  const Model={dayOfYear,cultureList,pickCulture,pickStories};
  if(typeof module==='object'&&module.exports){module.exports=Model;return;}

  /* ---------- Écran ---------- */
  const doc=root.document;if(!doc)return;
  const $=(s,r=doc)=>r.querySelector(s);
  const screen=$('#decouverte'),host=$('#decouverteBody');if(!screen||!host)return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const NT=' translate="no" data-no-i18n';
  const lang=()=>doc.documentElement.lang||'fr';
  const Layout=root.HomeLayout;
  const rotate=(list,day)=>Layout&&Layout.rotate?Layout.rotate(list,day):list;
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||doc.body.classList.contains('reduce-motion');
  const CHEVRON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  /* Vraies photos seulement (jamais d’illustration), pleine définition si l’écran la demande (OceanPhotos.sharp). */
  function photo(s){
    const p=root.OceanPhotos?.lead?.(s.id,null)||root.SPOT_PHOTOS?.[s.id]||s.photo;
    if(!p||p.ai||!p.src)return null;
    return {src:p.src,thumb:p.thumb||p.src,w:p.width||0,h:p.height||0,hd:p.hd||null};
  }
  const sharp=(p,sizes)=>root.OceanPhotos?.sharp?.(p,sizes)||'';
  /* Crédit d’une vraie photo (revue du 14 déc. : aucune n’était créditée, dont une en CC BY-SA) : l’auteur et la licence
     de la fiche de la photo, comme sous la photo du héros de l’accueil ; rien si on ne les connaît pas. */
  const authorText=a=>String(a||'').replace(/\[\S+\s+([^\]]+)\]/g,'$1').trim();
  function credit(id){
    const raw=root.OceanPhotos?.lead?.(id,null)||root.SPOT_PHOTOS?.[id]||{},by=authorText(raw.author);
    const who=[by,raw.license].filter(Boolean).join(', '),txt=`Photo : ${who}`;
    return by?`<span class="dc-credit">${esc(txt)}</span>`:'';
  }
  /* Largeur d’affichage des photos (attribut sizes) : une seule valeur, selon la largeur de l’écran au moment de la pose. */
  const wide=()=>matchMedia('(min-width:960px)').matches;
  /* Photo du pays du jour sur grand écran (mesurée le 15 déc.) : 290 × 436 px de 960 à 1279 px, puis 41 % de la page
     moins la barre latérale (292 px) sur 300 px de haut, 592 px au plus. La photo couvre le cadre : une photo large y est
     affichée sur toute la hauteur. La version grand écran (photo.hd) n’est prise que si l’écran la demande. */
  function cultSizes(p){
    const r=p&&p.w&&p.h?p.w/p.h:4/3,tall=Math.round(300*r);
    return tall>=600?tall+'px':['(min-width:1280px)','calc((100vw - 292px) * .41),',Math.round(Math.max(290,436*r))+'px'].join(' ');
  }
  const shortName=s=>root.SpotName?.label?root.SpotName.label(s.name):String(s.name).split(' — ')[0];
  const spots=()=>typeof SPOTS!=='undefined'?SPOTS:[];
  const anec=()=>typeof ANEC!=='undefined'?ANEC:{};

  /* En-tête : la date du jour, dans la langue de l’app (Intl), majuscule en tête. */
  function paintDate(){
    const el=$('[data-dc-date]',screen);if(!el)return;
    let t='';try{t=new Intl.DateTimeFormat(lang(),{weekday:'long',day:'numeric',month:'long'}).format(new Date());}catch(_){}
    t=t.charAt(0).toUpperCase()+t.slice(1);
    if(el.textContent!==t)el.textContent=t;
  }

  /* 2. La culture du jour : place posée tout de suite (photo et six cartes en attente), remplie par cultureFill. */
  function cultureShell(){
    return `<section class="dc-sec dc-culture ac-in" style="--s:0" data-dc="culture" aria-labelledby="dcCultT">
      <div class="ui-head"><h2 class="ui-title" id="dcCultT">Ici, on vit comme ça</h2></div>
      <div class="dc-cult-grid" data-dc-cult aria-busy="true"><span class="dc-cult-ph is-wait"></span><div class="dc-cults">${'<i class="dc-skel"></i>'.repeat(6)}</div></div>
    </section>`;
  }
  function cultureFill(view,c){
    const box=$('[data-dc-cult]',screen);if(!box)return;
    const cv=view.cover(c),name=view.local(c);
    /* Les six cartes de la page du pays (cultures.js, cultureCards), sans leur titre : toucher une carte ouvre la page du
       pays, puis le détail de cette carte. */
    const t=doc.createElement('div');t.innerHTML=view.cultureCards(c)||'';
    /* Revue du 14 déc. : les peintures génériques (frangipanier, hibiscus, lampions) ne disaient rien du pays. Ici, le mot
       seul, en grande typographie, sous son étiquette (« Pour saluer », « À goûter sur place »…). */
    /* Jury n° 2 : chaque carte dit aussi ce qu’il y a derrière le mot (la phrase de la page de détail du pays : « en créole
       dominiquais », le plat, le mois de la fête) ; « Le bon geste » montre le geste lui-même, plus seulement son titre. */
    const facts=k=>{const d=doc.createElement('div');d.innerHTML=(view.culturePage&&view.culturePage(c,k))||'';
      const tx=d.querySelector('.cg-sub-text')?.textContent.trim()||'',when=d.querySelector('.cg-when-big')?.textContent.trim()||'';
      return {tx,when};};
    const cards=[...t.querySelectorAll('.cg-cult')].map(b=>{
      const label=String(b.getAttribute('aria-label')||'').split(' : ')[0],word=b.querySelector('.cg-cult-word')?.textContent||'';
      const k=String(b.dataset.cgOpen||'').split(':')[1]||'',f=facts(k),same=!label||label===word;
      const detail=k==='fete'&&f.when?[f.when,f.tx].filter(Boolean).join(' · '):f.tx;
      const body=same&&detail?`<small>${esc(word)}</small><span class="dc-cult-d is-main"${NT}>${esc(detail)}</span>`
        :`${same?'':`<small>${esc(label)}</small>`}<b${NT}>${esc(word)}</b>${detail?`<span class="dc-cult-d"${NT}>${esc(detail)}</span>`:''}`;
      return `<button type="button" class="cg-cult dc-cult-t" data-dc-cult="${esc(b.dataset.cgOpen||'')}" data-dc-country="${esc(c)}" aria-label="${esc(b.getAttribute('aria-label')||'')}">${body}</button>`;
    }).join('');
    /* Le bonjour n’est plus répété sous le nom du pays (jury n° 2) : il ouvre la première carte, juste à côté. */
    box.innerHTML=`<button type="button" class="dc-cult-ph" data-cult-open="${esc(c)}" data-cult-from="decouverte" aria-label="${esc(name)}">
        ${cv?`<img src="${esc(cv.p.thumb)}"${sharp(cv.p,wide()?cultSizes(cv.p):'100vw')} alt="" decoding="async">`:''}
        <span class="dc-cult-tx"><b${NT}>${esc(name)}</b><span class="dc-pill"><span>Voir le pays</span>${CHEVRON}</span></span>
        ${cv?credit(cv.s.id):''}
      </button><div class="dc-cults">${cards}</div>`;
    box.removeAttribute('aria-busy');
  }
  function cultureOff(){
    const box=$('[data-dc-cult]',screen);if(!box)return;
    box.removeAttribute('aria-busy');
    const ph=$('.dc-cult-ph',box);if(ph)ph.innerHTML='<span class="dc-off">La culture du jour arrive dès que tu es en ligne.</span>';
  }

  /* 2 bis. Grand écran (jury n° 2, 15 déc.) : une carte de culture s’ouvrait dans la page du pays, en plein écran, avec
     une illustration de 240 px et trois lignes de texte (85 % de l’écran vide). Elle s’ouvre maintenant dans un panneau à
     droite (520 px au plus), par-dessus Découverte qui reste visible avec la barre latérale : la vraie photo du pays et son
     crédit, l’étiquette, le mot, le texte et sa source, « Voir le pays », puis les autres cartes du jour. Fermeture : le
     bouton, Échap, un clic à côté, le Retour de l’app (app-shell.js). Téléphone : rien ne change (page du pays). */
  const CLOSE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const CAL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
  let panel=null,scrim=null,panelFrom=null;
  function panelHTML(view,c,k){
    const d=doc.createElement('div');d.innerHTML=(view.culturePage&&view.culturePage(c,k))||'';
    const title=d.querySelector('.cg-sub-title');if(!title)return '';
    const label=d.querySelector('.cult-label')?.textContent.trim()||'',when=d.querySelector('.cg-when-big b')?.textContent.trim()||'';
    const texts=[...d.querySelectorAll('.cg-sub-text')].map(x=>x.textContent.trim()).filter(Boolean),src=d.querySelector('.cult-src');
    if(src)src.className='dc-pn-src';
    const cv=view.cover(c);
    const others=[...screen.querySelectorAll('.dc-cult-t[data-dc-country]')].filter(b=>b.dataset.dcCountry===c&&b.dataset.dcCult!=='cult:'+k).map(b=>{
      const [lab,word]=String(b.getAttribute('aria-label')||'').split(' : ');
      return `<button type="button" class="dc-pn-other" data-dc-cult="${esc(b.dataset.dcCult)}" data-dc-country="${esc(c)}" aria-label="${esc(b.getAttribute('aria-label')||'')}"><small>${esc(lab||'')}</small><b${NT}>${esc(word&&word!==lab?word:lab||'')}</b></button>`;
    }).join('');
    return `<div class="dc-pn-ph">${cv?`<img src="${esc(cv.p.thumb)}"${sharp(cv.p,'520px')} alt="" decoding="async">${credit(cv.s.id)}`:''}
        <button type="button" class="dc-pn-close" data-dc-close aria-label="Fermer">${CLOSE}</button></div>
      <div class="dc-pn-body">
        ${label?`<p class="dc-pn-label">${esc(label)}</p>`:''}
        <h2 class="dc-pn-title" id="dcPanelT" tabindex="-1"${NT}>${title.innerHTML}</h2>
        ${when?`<p class="dc-pn-when">${CAL}<b${NT}>${esc(when)}</b></p>`:''}
        ${texts.map(x=>`<p class="dc-pn-text"${NT}>${esc(x)}</p>`).join('')}
        ${src?src.outerHTML:''}
        <button type="button" class="ui-btn dc-pn-go" data-cult-open="${esc(c)}" data-cult-from="decouverte"><span>Voir le pays</span>${CHEVRON}</button>
      </div>
      ${others?`<div class="dc-pn-more"><h3 class="dc-pn-h3">À découvrir aussi</h3><div class="dc-pn-others">${others}</div></div>`:''}`;
  }
  const panelOpen=()=>!!panel&&!panel.hidden;
  function closePanel(silent){
    if(!panelOpen())return false;
    panel.hidden=true;scrim.hidden=true;panel.innerHTML='';
    const f=panelFrom;panelFrom=null;if(!silent&&f?.isConnected)try{f.focus({preventScroll:true});}catch(_){}
    return true;
  }
  function openPanel(view,c,k,from){
    const html=panelHTML(view,c,k);if(!html)return false;
    if(!panel){
      scrim=doc.createElement('div');scrim.className='dc-panel-scrim';scrim.hidden=true;
      panel=doc.createElement('aside');panel.className='dc-panel';panel.hidden=true;
      panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','dcPanelT');
      doc.body.append(scrim,panel);
      scrim.addEventListener('click',()=>closePanel());
      panel.addEventListener('click',e=>{
        if(e.target.closest('[data-dc-close]')){closePanel();return;}
        /* « Voir le pays » : la page du pays s’ouvre (cultures-boot.js, au niveau du document), le panneau part ensuite. */
        if(e.target.closest('[data-cult-open]')){setTimeout(()=>closePanel(true),0);return;}
        const o=e.target.closest('[data-dc-cult]');
        if(o){const C=root.OceanCultures;C?.ensure?.().then(v=>openPanel(v,o.dataset.dcCountry,String(o.dataset.dcCult).split(':')[1]||'',panelFrom)).catch(()=>{});}
      });
      doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&panelOpen()){e.preventDefault();closePanel();}});
      root.addEventListener('ocean:navigate',()=>closePanel(true));
      matchMedia('(min-width:960px)').addEventListener?.('change',e=>{if(!e.matches)closePanel(true);});
    }
    const was=panelOpen();
    panel.innerHTML=html;panel.hidden=false;scrim.hidden=false;panel.scrollTop=0;
    if(!was){panelFrom=from||null;if(!calm()&&panel.animate){panel.animate([{opacity:0,transform:'translate3d(24px,0,0)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.22,.8,.3,1)'});scrim.animate([{opacity:0},{opacity:1}],{duration:200});}}
    $('#dcPanelT',panel)?.focus({preventScroll:true});
    return true;
  }

  /* Mot du jour hors connexion : le même message que sur l’accueil (cultures-boot.js), même hauteur ; le jeu reste à remplir. */
  function wordOff(){
    const body=$('[data-cult-quiz-body].is-wait',screen);if(!body)return;
    body.removeAttribute('aria-busy');const q=$('.cult-quiz-q',body);if(q)q.textContent='Le mot du jour arrive dès que tu es en ligne.';
  }

  /* 3. Trois histoires de spots. */
  function storiesHTML(list){
    const card=(s,i)=>{const p=photo(s);return `<button type="button" class="dc-story" data-dc-spot="${esc(s.id)}" style="--i:${i}">
        <span class="dc-story-ph">${p?`<img src="${esc(p.thumb)}"${sharp(p,wide()?'380px':'80vw')} alt="" loading="lazy" decoding="async">${credit(s.id)}`:''}</span>
        <span class="dc-story-tx"><b${NT}>${esc(shortName(s))}</b><small>${esc(s.country||'')}</small><span class="dc-story-anec">${esc(anec()[s.id]||'')}</span><span class="dc-story-go"><span>Voir le spot</span>${CHEVRON}</span></span>
      </button>`;};
    return `<section class="dc-sec dc-stories ac-in" style="--s:1" data-dc="histoires" aria-labelledby="dcStoriesT">
      <div class="ui-head"><h2 class="ui-title" id="dcStoriesT">Le savais-tu ?</h2></div>
      <div class="dc-stories-row">${list.map(card).join('')}</div>
    </section>`;
  }

  /* 6. Le tour du monde : place posée tout de suite, remplie par tourFill. */
  function tourShell(){
    return `<section class="ui-card dc-tour" data-dc="tampons" aria-labelledby="dcTourT">
      <div class="dc-tour-head"><img src="assets/ui/tampon-vague.webp" alt="" width="230" height="230" loading="lazy" decoding="async"><div><h2 class="ui-title" id="dcTourT">Tour du monde</h2><p class="dc-tour-n"><b data-dc-tour-n${NT}>&nbsp;</b> <span>pays découverts</span></p></div></div>
      <div class="dc-tour-bar" aria-hidden="true"><i data-dc-tour-bar></i></div>
      <div class="dc-tour-list" data-dc-tour-list aria-busy="true"></div>
      <button type="button" class="ui-btn dc-tour-go" data-cult-index>Mes tampons</button>
    </section>`;
  }
  let nextPays=[];
  function tourFill(view){
    const sec=$('[data-dc="tampons"]',screen);if(!sec)return;
    const t=view.tour(),pct=t.total?Math.max(t.n?3:0,Math.round(t.n/t.total*100)):0;
    const n=$('[data-dc-tour-n]',sec),count=`${t.n}/${t.total}`;
    if(n&&n.textContent!==count)n.textContent=count;
    const bar=$('[data-dc-tour-bar]',sec);if(bar)bar.style.transform=`scaleX(${pct/100})`;
    const list=$('[data-dc-tour-list]',sec);if(!list)return;
    /* Les derniers tampons ; aucun encore : quatre pays à découvrir (les suivants de la culture du jour), en photo. */
    /* Chaque tampon gagné : le dessin (aria-hidden), puis le nom du pays en clair, lisible (13 px). */
    const html=t.recent.length?t.recent.slice(0,6).map(x=>`<button type="button" class="dc-stamp" data-cult-open="${esc(x.country)}" data-cult-from="decouverte"${NT}>${x.html}<span class="dc-stamp-n">${esc(view.local(x.country))}</span></button>`).join('')
      :`<p class="dc-tour-empty">Ouvre la page d’un pays ou trouve le mot du jour : ton premier tampon t’attend.</p><div class="dc-next-row">`+nextPays.slice(0,4).map(c=>{const cv=view.cover(c);return `<button type="button" class="dc-next" data-cult-open="${esc(c)}" data-cult-from="decouverte"${NT}>${cv?`<img src="${esc(cv.p.thumb)}" alt="" loading="lazy" decoding="async">`:'<i></i>'}<span>${esc(view.local(c))}</span></button>`;}).join('')+'</div>';
    if(list._dcHtml!==html){list.innerHTML=html;list._dcHtml=html;}
    list.classList.toggle('is-empty',!t.recent.length);
    list.removeAttribute('aria-busy');
    /* Jury n° 5 : à 960 px, six tampons ne tiennent pas (le cinquième était coupé, le sixième invisible). Autant de tampons
       entiers qu'il en tient, puis une pastille « +N » qui ouvre le carnet (Mes tampons), N comptant tous les pays tamponnés. */
    list.dataset.n=String(t.n);
    if(!list._dcFit){list._dcFit=()=>fitTour(list);if(window.ResizeObserver)new ResizeObserver(list._dcFit).observe(list);}
    list._dcFit();
  }

  function fitTour(list){
    const st=[...list.querySelectorAll('.dc-stamp:not(.dc-stamp-more)')],old=list.querySelector('.dc-stamp-more');
    if(!st.length||list.classList.contains('is-empty')){old?.remove();return;}
    const w=list.clientWidth;if(!w)return;
    const fit=Math.max(1,Math.floor((w+10)/98)),total=Math.max(+list.dataset.n||0,st.length);
    const show=total<=fit?st.length:Math.min(st.length,fit-1),rest=total-show;
    st.forEach((s,i)=>{const h=i>=show;if(s.hidden!==h)s.hidden=h;});
    if(rest<=0){old?.remove();return;}
    const label=`+${rest}`;
    if(old&&old.dataset.rest===label)return;
    old?.remove();
    const b=doc.createElement('button');b.type='button';b.classList.add('dc-stamp','dc-stamp-more');b.setAttribute('data-cult-index','');b.dataset.rest=label;
    b.innerHTML=`<span class="dc-more-n" translate="no" aria-hidden="true">${label}</span><span class="dc-stamp-n">Mes tampons</span>`;
    list.appendChild(b);
  }

  /* 7. Le quiz. */
  function quizHTML(){
    return `<button type="button" class="ui-card dc-quiz" data-dc-quiz>
      <span class="dc-quiz-art"><img src="assets/ui/jouer-quiz.webp" alt="" width="960" height="720" loading="lazy" decoding="async"></span>
      <span class="dc-quiz-tx"><b>Quiz</b><small>Teste ce que tu sais de l’océan.</small></span>
      <span class="ui-btn dc-quiz-go" aria-hidden="true">Jouer</span>
    </button>`;
  }

  /* ---------- Montage ---------- */
  let built='',enterT=0;
  const dayKey=()=>{const d=new Date();return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()+'|'+lang();};
  function render(){
    built=dayKey();paintDate();
    const carnet=root.OceanHomeFeed?.carnet;
    const stories=pickStories({spots:spots(),anec:anec(),hasPhoto:s=>!!photo(s),date:new Date(),rotate});
    const word=carnet?.word?.()||'',wind=carnet?.wind?.()||'';
    host.innerHTML=`${cultureShell()}${stories.length?storiesHTML(stories):''}
      <div class="dc-duo${wind?'':' is-solo'}" style="--s:2">${word}${wind}</div>
      <div class="dc-play ac-in" style="--s:3">${tourShell()}${quizHTML()}</div>`;
    host.removeAttribute('aria-busy');
    carnet?.watch?.(screen);
    /* Entrée des blocs, une seule fois à la première ouverture ; rien en mouvement réduit. */
    clearTimeout(enterT);
    if(!calm()){screen.classList.add('ac-go');enterT=setTimeout(()=>screen.classList.remove('ac-go'),1400);}
    const C=root.OceanCultures;
    const fill=()=>C.ensure().then(view=>view.dayPool(new Date()).then(({full,season})=>{
      const list=cultureList({full,season,date:new Date(),rotate});
      nextPays=list.slice(1,5);
      if(list[0])cultureFill(view,list[0]);else cultureOff();
      tourFill(view);
      /* Mot du jour : la vue chargée remplit le jeu encore en attente (cultures.js, fillHome). */
      view.fillHome?.();
    }));
    retry=null;offState=false;
    const failed=()=>{offState=true;cultureOff();wordOff();C.offline?.();C.whenOnline?.(retry);};
    /* Nouvel essai (retour du réseau, retour sur l’onglet) : seulement si l’écran est encore « hors connexion ». */
    retry=()=>{if(!built||!offState)return;offState=false;fill().catch(failed);};
    if(C&&C.ensure)fill().catch(failed);
    else{cultureOff();wordOff();}
  }
  let retry=null,offState=false;
  /* Retour sur l’onglet : la date, les tampons (gagnés ailleurs) ; un autre jour ou une autre langue : tout est refait ;
     écran resté « hors connexion » : on retente le remplissage (relecture du 14 déc.). */
  function refresh(){
    if(built!==dayKey()){render();return;}
    paintDate();
    if(offState&&retry){retry();return;}
    const C=root.OceanCultures,view=C&&C._view;if(view&&view.tour)tourFill(view);
  }
  /* Onglet réveillé après minuit (ou retour dans l’app) : si la date a changé, le contenu du jour est refait. */
  doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible'&&built&&doc.body.dataset.screen==='decouverte'&&built!==dayKey())render();});
  function show(){
    if(root.OceanBoot&&root.OceanBoot.after)root.OceanBoot.after(()=>{if(built)refresh();else render();});
    else if(built)refresh();else render();
  }

  /* ---------- Touchers ---------- */
  screen.addEventListener('click',e=>{
    /* Pays, carnet et réponses du mot du jour : cultures-boot.js s’en charge, au niveau du document. */
    if(e.target.closest('[data-cult-open],[data-cult-index],[data-cult-choice]'))return;
    const card=e.target.closest('[data-dc-cult]');
    if(card&&card.dataset.dcCountry){
      const c=card.dataset.dcCountry,k=card.dataset.dcCult,C=root.OceanCultures;
      if(!C||!C.ensure)return;
      if(wide()){C.ensure().then(view=>{if(!openPanel(view,c,String(k||'').split(':')[1]||'',card))return view.open(c,{from:'decouverte',opener:card});}).catch(()=>{});return;}
      C.ensure().then(view=>view.open(c,{from:'decouverte',opener:card}).then(()=>{
        const inSheet=k&&doc.querySelector(`dialog.cult-sheet [data-cg-open="${CSS.escape(k)}"]`);
        if(inSheet)view.openSubFor(c,k,inSheet);
      })).catch(()=>{});
      return;
    }
    if(e.target.closest('[data-ac-guess]')){root.OceanHomeFeed?.carnet?.guess?.(screen);return;}
    if(e.target.closest('[data-dc-quiz]')){if(typeof openQuiz==='function')openQuiz();return;}
    const sp=e.target.closest('[data-dc-spot],.ac-wind[data-spot]');
    if(sp&&typeof openSpot==='function')openSpot(sp.dataset.dcSpot||sp.dataset.spot);
  });

  root.addEventListener('ocean:navigate',e=>{if(e.detail==='decouverte')show();});
  /* Langue changée : les noms et les textes des données changent, l’écran est refait à la prochaine ouverture. */
  root.addEventListener('ocean:lang',()=>{if(!built)return;built='';if(doc.body.dataset.screen==='decouverte')show();});
  /* Application rouverte sur l’onglet Découverte (navigation.js) : rempli après la levée du rideau. */
  if(doc.body.dataset.screen==='decouverte')show();
  root.OceanDecouverte={render:()=>render(),refresh,model:Model,panelOpen,closePanel:()=>closePanel()};
})(typeof window!=='undefined'?window:globalThis);
