/* ---------- Lot 0b : Poulpy réagit, n'apparaît jamais en double, et sa discussion devient une feuille ----------
   DIRECTION.md § 6.1, § 6.4 et § 7.14. Placé AVANT le reste du fichier : une erreur plus bas ne coupe pas les réactions.
   OceanPoulpy.react(nom, {ancre, texte}) : une réaction à la fois, pas de file, pas plus d'une toutes les 4 s, rien avec
   « réduire les animations » (le toast de l'app suffit). Ancrage, dans cet ordre : l'élément donné ; un Poulpy déjà à
   l'écran (bulle de l'accueil, état vide : [data-ob-poulpy-present]) ; le bouton flottant ; le cœur de la barre basse de
   fiche (mini-Poulpy de 40 px) ; sinon un toast dont le médaillon est Poulpy. Sans clip (assets/poulpy/anim/ n'existe
   pas), chaque réaction est un mouvement CSS sur l'image validée (poulpy-adulte.css, .ob-reagit--<nom>). */
(() => {
  'use strict';
  function poulpyReactions(W) {
    const D = W.document;
    const DUREES = { content: 600, inquiet: 500, salut: 700, reflechit: 1100 };
    const PAUSE = 4000;
    const PETIT = 'assets/poulpy/adulte/voyageur-160.webp';
    const tr = k => { try { return typeof W.obT === 'function' ? W.obT(k) : k; } catch (e) { return k; } };
    let dernier = -Infinity;
    const maintenant = () => (W.OBKit && W.OBKit.maintenant ? W.OBKit.maintenant() : Date.now());
    const reduit = () => !!((D.body && D.body.classList.contains('reduce-motion')) || (W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches));
    function visible(el) {
      if (!el || !el.isConnected || !el.getBoundingClientRect) return false;
      const r = el.getBoundingClientRect(), cs = W.getComputedStyle ? W.getComputedStyle(el) : null;
      if (!(r.width > 0 && r.height > 0) || r.bottom <= 0 || r.top >= (W.innerHeight || 0)) return false;
      return !cs || (cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05);
    }
    const fab = () => D.querySelector('.tab-poulpy');
    const fabVisible = () => { const f = fab(); return !!f && !f.classList.contains('ob-poulpy-fab--cache') && visible(f); };
    /* Un Poulpy déjà posé à l'écran par un écran (bulle de l'accueil, état vide) : c'est lui qui réagit. */
    const presents = new Set();
    const present = () => { for (const el of presents) if (el.isConnected && visible(el)) return el; return null; };
    function jouer(el, nom) {
      const img = el && (el.tagName === 'IMG' ? el : el.querySelector && el.querySelector('img')) || el;
      if (!img || !img.classList) return null;
      if (clip(img, nom)) return img;
      return mouvement(img, nom);
    }
    /* La boucle de la pose (assets/poulpy/boucles, § 6.3) remplace le mouvement CSS quand elle existe (OBKit.poulpyJoue) ;
       si elle ne démarre pas à temps, le mouvement CSS joue. */
    function clip(img, nom) {
      const K = W.OBKit;
      return !!(K && K.poulpyJoue && K.poulpyJoue(img, nom, () => mouvement(img, nom)));
    }
    function mouvement(img, nom) {
      Object.keys(DUREES).forEach(n => img.classList.remove('ob-reagit--' + n));
      void img.offsetWidth;
      img.classList.add('ob-reagit', 'ob-reagit--' + nom);
      W.setTimeout(() => img.classList.remove('ob-reagit', 'ob-reagit--' + nom), DUREES[nom] + 80);
      return img;
    }
    /* Mini-Poulpy de 40 px qui surgit d'un élément (cœur de la barre basse, jauge de danger), reste 1,2 s, puis rentre. */
    function mini(el) {
      const r = el.getBoundingClientRect(), m = D.createElement('span');
      m.className = 'ob-poulpy-mini'; m.setAttribute('aria-hidden', 'true'); m.setAttribute('data-ob-poulpy', '');
      m.innerHTML = '<img src="' + PETIT + '" alt="" width="40" height="40" decoding="async">';
      m.style.left = Math.round(r.left + r.width / 2 - 20) + 'px';
      m.style.top = Math.round(r.top - 44) + 'px';
      (D.getElementById('obCouches') || D.body).appendChild(m);
      W.requestAnimationFrame(() => W.requestAnimationFrame(() => m.classList.add('ob-poulpy-mini--la')));
      W.setTimeout(() => { m.classList.remove('ob-poulpy-mini--la'); W.setTimeout(() => m.remove(), 400); }, 1200);
      return m;
    }
    function texteAncien() { const t = D.getElementById('toast'); return t && t.classList.contains('show') ? String(t.textContent || '').trim() : ''; }
    function ancre(o) {
      if (o.ancre && o.ancre.nodeType === 1 && visible(o.ancre)) return { type: 'element', el: o.ancre };
      const p = present(); if (p) return { type: 'element', el: p };
      if (fabVisible()) return { type: 'fab', el: fab() };
      const coeur = D.querySelector('.ob-barre-fiche [data-ob-coeur],.ob-barre-fiche .ob-barre-fiche__coeur');
      if (coeur && visible(coeur)) return { type: 'coeur', el: coeur };
      if (o.pres && o.pres.nodeType === 1 && visible(o.pres)) return { type: 'coeur', el: o.pres };
      return { type: 'toast' };
    }
    function react(nom, o) {
      o = o || {};
      if (!Object.prototype.hasOwnProperty.call(DUREES, nom)) return null;
      const t = maintenant();
      if (t - dernier < PAUSE) return null;
      if (reduit()) return { nom, ancre: 'aucune' };
      const a = ancre(o);
      if (a.type === 'toast') {
        const texte = o.texte || texteAncien();
        if (!texte || !W.OBKit || !W.OBKit.toast) return { nom, ancre: 'aucune' };
        dernier = t;
        W.OBKit.toast({ texte, poulpy: nom });
        return { nom, ancre: 'toast' };
      }
      dernier = t;
      if (a.type === 'coeur') jouer(mini(a.el), nom);
      else jouer(a.el, nom);
      return { nom, ancre: a.type };
    }
    function enregistrer(el) {
      if (!el || presents.has(el)) return;
      presents.add(el);
      if (!W.IntersectionObserver) return;
      io = io || new W.IntersectionObserver(entrees => {
        entrees.forEach(e => { if (e.isIntersecting) vus.add(e.target); else vus.delete(e.target); });
        const f = fab(); if (f) f.classList.toggle('ob-poulpy-fab--cache', [...vus].some(x => x.isConnected));
      }, { threshold: 0.4 });
      io.observe(el);
    }
    let io = null; const vus = new Set();
    /* Poulpy peint ailleurs à l'écran : attribut data-ob-poulpy-present, ou les deux images de Voyages (trips.js, fichier
       du moteur) : l'illustration de l'état vide et « Le conseil de Poulpy ». Jamais deux Poulpy (§ 6.1). */
    const PRESENT = '[data-ob-poulpy-present],.tv-empty-art img,.trip-tip img';
    function scanner(racine) { (racine || D).querySelectorAll && (racine || D).querySelectorAll(PRESENT).forEach(enregistrer); }

    /* ---------- Branchements (§ 6.4, critère 4 : au moins 5 gestes) ---------- */
    const fichesVues = new Set();
    let voyages = null;
    function brancher() {
      D.addEventListener('ocean:fav', e => {
        if (!e.detail || !e.detail.favori) return;
        /* Une image plus tard : le toast de l'app est alors posé, et sa phrase passe au toast de Poulpy s'il le faut. */
        W.setTimeout(() => react('content', { texte: texteAncien() || tr('Enregistré') }), 0);
      });
      D.addEventListener('ocean:tampon', () => W.setTimeout(() => react('content', { texte: texteAncien() || tr('Tampon posé dans ton passeport') }), 0));
      D.addEventListener('ocean:lecon-finie', e => react('content', { ancre: e.detail && e.detail.ancre, texte: tr('Leçon terminée') }));
      /* trips.js (contrat moteur M2) envoie {raison, id, nombre} après chaque enregistrement réussi, y compris à chaque frappe
         dans les champs d'un voyage : Poulpy réagit à « cree », et à « modifie » seulement si ce voyage a gagné une étape
         (relevé par voyage via OceanTrips.get, posé au branchement). Jamais à la suppression ni à l'archivage.
         L'ancienne forme {nombre, avant, etape} (relais d'app.js, retiré) reste lue. */
      const etapes = new Map();
      const nbEtapes = id => { try { const v = W.OceanTrips && typeof W.OceanTrips.get === 'function' ? W.OceanTrips.get(id) : null; return v && Array.isArray(v.steps) ? v.steps.length : null; } catch (err) { return null; } };
      try { if (W.OceanTrips && typeof W.OceanTrips.list === 'function') for (const t of W.OceanTrips.list() || []) if (t && t.id && Array.isArray(t.steps)) etapes.set(t.id, t.steps.length); } catch (err) { /* relevé facultatif */ }
      D.addEventListener('ocean:voyage', e => {
        const d = e.detail || {}, n = +d.nombre;
        if (typeof d.raison === 'string') {
          const avantEt = d.id ? etapes.get(d.id) : undefined, apresEt = d.id ? nbEtapes(d.id) : null;
          if (d.id && apresEt != null) etapes.set(d.id, apresEt);
          if (isFinite(n)) voyages = n;
          if (d.raison === 'cree' || (d.raison === 'modifie' && avantEt != null && apresEt != null && apresEt > avantEt)) react('content', { texte: tr('Ajouté à ton voyage') });
          return;
        }
        const avant = isFinite(+d.avant) && d.avant !== null && d.avant !== undefined ? +d.avant : voyages;
        const plus = isFinite(n) && avant != null && n > avant;
        const moins = isFinite(n) && avant != null && n < avant;
        if (isFinite(n)) voyages = n;
        if (plus || (d.etape && !moins)) react('content', { texte: tr('Ajouté à ton voyage') });
      });
      /* recits.js envoie {etat} : 'envoye' (partagé), 'file' (part au retour du réseau), 'garde' ou 'prive' (reste sur l'appareil). */
      D.addEventListener('ocean:retour-envoye', e => {
        const d = e.detail || {};
        const texte = d.texte || (d.etat === 'envoye' ? tr('Partagé avec ta tribu.') : d.etat === 'garde' || d.etat === 'prive' ? tr('Enregistré') : tr('Gardé ici · envoi au retour du réseau'));
        react('salut', { ancre: d.ancre, texte });
      });
      D.addEventListener('ocean:fiche', e => {
        const id = e.detail && e.detail.id;
        if (!id || fichesVues.has(id)) return;
        const list = W.SPOTS || (typeof SPOTS !== 'undefined' ? SPOTS : []);
        const s = Array.isArray(list) ? list.find(x => x && x.id === id) : null;
        let n = null; try { n = s && typeof W.dangerGauge === 'function' ? W.dangerGauge(s).n : null; } catch (err) { n = null; }
        if (!(n >= 3)) return;
        fichesVues.add(id);
        W.setTimeout(() => react('inquiet', { pres: D.querySelector('#detail .ob-jauge'), texte: tr('Spot exigeant : lis la sécurité avant d’y aller') }), 400);
      });
      D.addEventListener('ocean:reseau', e => {
        if (!e.detail || !e.detail.enLigne) return;
        const pil = W.OBKit && W.OBKit.reseau && W.OBKit.reseau.pilule && W.OBKit.reseau.pilule();
        react('salut', { ancre: pil && pil.querySelector('.ob-horsligne__poulpy .ob-poulpy-medal') });
      });
      D.addEventListener('ocean:recherche-vide', e => react('reflechit', { ancre: e.detail && e.detail.ancre }));
      D.addEventListener('ocean:home-ready', () => scanner());
      /* content et inquiet préchargés au repos après l'accueil (§ 6.3) : le premier geste n'attend pas le réseau ; jamais en économie de données. */
      const precharger = () => (W.requestIdleCallback || (f => W.setTimeout(f, 1200)))(() => {
        /* Économie de données demandée (navigator.connection.saveData) : rien n'est préchargé, comme motion-media.js. */
        if (reduit() || !W.OBKit || !W.OBKit.poulpyBoucle || !W.fetch || (W.navigator && W.navigator.connection && W.navigator.connection.saveData)) return;
        ['content', 'inquiet'].forEach(n => { const u = W.OBKit.poulpyBoucle(n); if (u) W.fetch(u).then(r => r.blob()).catch(() => {}); });
      }, { timeout: 4000 });
      W.addEventListener && W.addEventListener('ocean:home-ready', precharger, { once: true });
      W.addEventListener && W.addEventListener('ocean:home-ready', () => scanner());
      /* Un état vide ou d'erreur posé plus tard (OBKit.etat) : enregistré à son arrivée, pour masquer le bouton flottant. */
      if (W.MutationObserver && D.body) {
        new W.MutationObserver(recs => {
          for (const r of recs) for (const n of r.addedNodes) {
            if (n.nodeType !== 1) continue;
            if (n.matches && n.matches(PRESENT)) enregistrer(n); else scanner(n);
          }
        }).observe(D.body, { childList: true, subtree: true });
      }
    }
    return { react, present: enregistrer, scanner, brancher, _remettre: () => { dernier = -Infinity; } };
  }

  const W = window, D = document;
  const R = poulpyReactions(W);
  R.brancher();
  W.OceanPoulpy = Object.assign(W.OceanPoulpy || {}, { react: R.react, present: R.present });

  /* ---------- La discussion : feuille pleine (§ 7.14) ---------- */
  const sheet = D.getElementById('chatSheet');
  if (!sheet || typeof W.openChat !== 'function' || typeof W.closeChat !== 'function') return;
  const telephone = () => !W.matchMedia || W.matchMedia('(max-width:959px)').matches;
  const baseOpen = W.openChat, baseClose = W.closeChat;
  let voile = null;
  function poserVoile() {
    if (!telephone()) return;
    if (!voile) {
      voile = D.createElement('div');
      voile.className = 'ob-feuille-voile ob-chat-voile ob-feuille-voile--entree';
      voile.setAttribute('aria-hidden', 'true');
      voile.addEventListener('click', () => W.closeChat());
      (D.getElementById('obCouches') || D.body).appendChild(voile);
    }
    voile.classList.remove('ob-feuille-voile--sortie');
    W.requestAnimationFrame(() => W.requestAnimationFrame(() => voile && voile.classList.remove('ob-feuille-voile--entree')));
  }
  function oterVoile() {
    if (!voile) return;
    const v = voile; voile = null;
    v.style.opacity = ''; v.classList.add('ob-feuille-voile--sortie');
    W.setTimeout(() => v.remove(), 360);
  }
  /* Tête de la feuille : Poulpy vivant (salut, 56 px), posé une fois dans le médaillon .av ; il joue quand la feuille est
     ouverte et à l'écran (OBKit.poulpyVivant suit sa visibilité). Le bouton flottant est masqué feuille ouverte : un seul Poulpy. */
  function poulpyTete() {
    const av = sheet.querySelector('.chat-head .av');
    if (!av || av.querySelector('.ob-poulpy-vivant') || !W.OBKit || !W.OBKit.poulpyVivant) return;
    const el = W.OBKit.noeud(W.OBKit.poulpyVivant('salut', { taille: 56, classe: 'ob-chat__poulpy' }));
    if (!el) return;
    av.classList.add('ob-chat__av-vivant');
    av.appendChild(el);
  }
  W.openChat = function () {
    poulpyTete();
    const r = baseOpen.apply(this, arguments);
    sheet.style.translate = '';
    D.documentElement.classList.add('ob-chat-ouvert');
    poserVoile();
    return r;
  };
  W.closeChat = function () {
    const r = baseClose.apply(this, arguments);
    D.documentElement.classList.remove('ob-chat-ouvert');
    sheet.style.translate = '';
    oterVoile();
    return r;
  };
  /* Glisser la poignée ou la tête vers le bas : la feuille suit, puis se ferme (plus de 80 px ou 0,5 px/ms). L'ancien
     glisser de la fenêtre flottante (chatDragInit, app.js) est arrêté sur téléphone seulement (il déplaçait la feuille) ;
     à partir de 960 px, le geste ne démarre pas et la fenêtre flottante se déplace comme avant. */
  if (W.OBKit && W.OBKit.geste) {
    W.OBKit.geste(sheet, {
      prises: [sheet.querySelector('.ob-chat__poignee'), sheet.querySelector('.chat-head')],
      capture: true, bloquer: true, actif: telephone, fermer: () => W.closeChat(),
      get voile() { return voile; }
    });
  }
})();
/* Poulpy: activity companions and a personal, locally saved profile avatar. */
(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  /* Poulpy jeune adulte (30 nov. 2026) : sept personnages détourés, carrés, en pleine définition (assets/poulpy/adulte).
     Les clés restent celles des anciennes scènes : un choix déjà enregistré sur l’appareil continue de marcher. */
  const variants = {
    surf: {file:'surfeur', name:'Le surfeur', caption:'À la poursuite de la prochaine vague.', label:'Poulpy en surf'},
    dive: {file:'plongeur', name:'Le plongeur', caption:'Le grand bleu, de l’autre côté du miroir.', label:'Poulpy en plongée'},
    paddle: {file:'paddle', name:'Le navigateur', caption:'Un coup de pagaie. Mille horizons.', label:'Poulpy en paddle'},
    kite: {file:'kitesurfeur', name:'Le kitesurfeur', caption:'Le vent dans l’aile, la glisse au bout des lignes.', label:'Poulpy en kitesurf'},
    travel: {file:'voyageur', name:'Le voyageur', caption:'Une carte, des envies et le large devant toi.', label:'Poulpy le voyageur'},
    eco: {file:'naturaliste', name:'Le naturaliste', caption:'Un carnet, une loupe et la vie marine à observer.', label:'Poulpy le naturaliste'},
    celebrate: {file:'fete', name:'Le complice', caption:'Chaque petit progrès mérite son sourire.', label:'Poulpy qui célèbre tes progrès'}
  };
  const storageKey = 'oceanbuddy_poulpy_style_v1';
  let preferred = 'auto';
  try {const saved=localStorage.getItem(storageKey);if(saved==='auto'||Object.hasOwn(variants,saved))preferred=saved;} catch (_) { /* Session-only preferences remain usable. */ }
  const src = key => `assets/poulpy/adulte/${variants[Object.hasOwn(variants,key)?key:'travel'].file}.webp`;
  const image = (key,cls='',lazy=true) => `<img class="${cls}" src="${src(key)}" alt="" width="1254" height="1254" decoding="async" ${lazy?'loading="lazy"':''}>`;
  const sportVariant = sport => ({surf:'surf',bodyboard:'surf',plongee:'dive',snorkeling:'dive',baignade:'dive',paddle:'paddle',kayak:'paddle',windsurf:'kite',kitesurf:'kite'}[sport]||'travel');
  /* Poulpy entier dans un cadre rond : l’image carrée est réduite à 82 % et centrée (casquette, tentacules et planche
     restent dans le cercle). svgImage sert aussi à app.js (poulpySVG) par window.OceanPoulpy. */
  const FIT = .82;
  const svgImage = (key,width=140,height=140) => {const size=height*FIT;return `<image href="${src(key)}" x="${((width-size)/2).toFixed(1)}" y="${((height-size)/2).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`;};
  function context(page=document.body.dataset.screen) {
    if(page==='trips'||(page==='spots'&&!spotWorld))return 'travel';
    if(page==='challenges')return 'eco';
    if(page==='profile')return preferred==='auto'?sportVariant(activeSport):preferred;
    if(page==='detail') {const s=SPOTS.find(s=>s.id===currentSpot);if(s)return sportVariant(detailAct(s));}
    return sportVariant(activeSport);
  }
  function setSvg(selector,key) {
    const svg=$(selector);if(!svg)return;
    const target=svg.tagName.toLowerCase()==='svg'?svg:$('svg',svg);
    if(!target)return;
    const current=$('image',target);
    const width=selector==='#octoHi'?210:140;
    target.setAttribute('viewBox',`0 0 ${width} 140`);
    target.setAttribute('preserveAspectRatio','xMidYMid meet');
    target.classList.add('poulpy-svg');
    if(current?.getAttribute('href')!==src(key)||current.getAttribute('preserveAspectRatio')!=='xMidYMid meet')target.innerHTML=svgImage(key,width);
    target.setAttribute('role','img');target.setAttribute('aria-label',variants[key].label);
  }
  function refresh() {
    const key=context();
    setSvg('#octoHi','travel');
    const welcome=$('#welcomeBubble');if(welcome)welcome.textContent='Carte en main, boussole au cœur. Choisis ton prochain horizon avec moi.';setSvg('#octo',sportVariant(activeSport));
    setSvg('#octoProfile',preferred==='auto'?sportVariant(activeSport):preferred);
    setSvg('#chatOcto',key);setSvg('#dTipOcto',key);
    document.querySelectorAll('.sidebar-poulpy img,.mobile-poulpy img').forEach(el=>{if(el.getAttribute('src')!==src(key))el.src=src(key);});
    document.querySelectorAll('.personal-poulpy').forEach(el=>{el.src=src(preferred==='auto'?sportVariant(activeSport):preferred);});
    const label=$('#poulpyPreference');if(label)label.textContent=preferred==='auto'?'Selon ton activité':variants[preferred].name;
    document.querySelectorAll('[data-poulpy-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.poulpyChoice===preferred)));
  }
  function explore(sport){setSport(sport);refresh();}
  function openWorlds(){window.OceanNavigation?.begin();backToWorlds();go('spots');refresh();}
  const activities=[
    {key:'surf',sport:'surf',title:'Prends la vague.',label:'Surf',copy:'Trouve ta prochaine session.'},
    {key:'dive',sport:'plongee',title:'Change de monde.',label:'Plongée',copy:'Explore sous la surface.'},
    {key:'paddle',sport:'paddle',title:'Suis ton rythme.',label:'Paddle',copy:'Échappe-toi au fil de l’eau.'},
    {key:'travel',sport:null,title:'Le monde t’attend.',label:'Exploration',copy:'Pars avec Poulpy le voyageur.'}
  ];
  const activitiesSection=document.createElement('section');activitiesSection.className='poulpy-activities';activitiesSection.setAttribute('aria-labelledby','activityHeading');
  activitiesSection.innerHTML=`<div class="editorial-heading"><div><span class="section-kicker">Sur l’eau. Sous l’eau. Avec toi.</span><h2 id="activityHeading">Quelle aventure aujourd’hui<span> ?</span></h2></div><button class="text-button" type="button" id="allActivities">Les 9 activités</button></div><div class="activity-adventures">${activities.map((a,i)=>`<button type="button" class="activity-adventure adventure-${a.key}" data-adventure="${a.key}" aria-label="${a.sport?`Explorer les spots de ${a.label}`:'Explorer les continents avec Poulpy'}"><span class="adventure-top"><span>${a.label}</span><span class="adventure-index" aria-hidden="true">0${i+1}</span></span><span class="adventure-bottom"><strong>${a.title}</strong><span>${a.copy}</span></span></button>`).join('')}</div>`;
  $('.home-intro').after(activitiesSection);
  $('#allActivities').onclick=openActivityGate;
  activitiesSection.querySelectorAll('[data-adventure]').forEach(button=>button.onclick=()=>{const a=activities.find(a=>a.key===button.dataset.adventure);a.sport?explore(a.sport):openWorlds();});

  // The photographic destination catalogue remains the main exploration surface.
  const worldNote=document.createElement('aside');worldNote.className='poulpy-world-note';
  worldNote.innerHTML=`${image('travel')}<div><span class="section-kicker">Poulpy le voyageur</span><p>Une carte. Mille envies.<br><b>Notre prochaine escale commence ici.</b></p></div><span class="world-note-step">01 <i>/</i> DESTINATION</span>`;
  $('#worldGrid').before(worldNote);

  const eco=document.createElement('aside');eco.className='poulpy-eco-banner';
  eco.innerHTML=`${image('eco')}<div><span class="section-kicker">L’océan nous donne tant</span><h2>À nous de lui rendre.</h2><p>Un déchet ramassé, une bonne habitude partagée. <br>Avec Poulpy, chaque geste compte.</p></div><span class="eco-seal" aria-hidden="true">EXPLORE<br>PROGRESSE<br><b>PROTÈGE.</b></span>`;
  /* Défis : le Quiz vient juste sous l’en-tête ; ce bandeau introduit les défis écolo, juste avant leur sélecteur. */
  const gsw=document.querySelector('#challenges .gsw');if(gsw)gsw.before(eco);else $('#chalTop').after(eco);

  // Native dialog supplies focus trapping, Escape and an inert background.
  const dialog=document.createElement('dialog');dialog.className='poulpy-dialog';dialog.id='poulpyDialog';dialog.setAttribute('aria-labelledby','poulpyDialogTitle');
  dialog.innerHTML=`<div class="poulpy-dialog-heading"><div><span class="section-kicker">Toujours le même complice</span><h2 id="poulpyDialogTitle">À chacun son Poulpy.</h2><p>Choisis celui qui t’accompagne sur ton profil.</p></div><button type="button" class="poulpy-close" aria-label="Fermer le choix de Poulpy" autofocus>×</button></div><div class="poulpy-wardrobe"><button class="poulpy-choice choice-auto" type="button" data-poulpy-choice="auto" aria-pressed="false"><span class="choice-tick" aria-hidden="true">✓</span><span class="poulpy-choice-art poulpy-auto-art">${image('surf')}${image('dive')}${image('kite')}</span><b>Selon ton activité</b><span>Poulpy change avec le sport que tu explores.</span></button>${Object.entries(variants).map(([key,v])=>`<button class="poulpy-choice choice-${key}" type="button" data-poulpy-choice="${key}" aria-pressed="false"><span class="choice-tick" aria-hidden="true">✓</span><span class="poulpy-choice-art">${image(key)}</span><b>${v.name}</b><span>${v.caption}</span></button>`).join('')}</div><p class="poulpy-save-note" id="poulpySaveNote" role="status">Ton choix est enregistré sur cet appareil.</p>`;
  document.body.append(dialog);let previousFocus=null;
  function openWardrobe(){previousFocus=document.activeElement;refresh();dialog.showModal();}
  $('.poulpy-close',dialog).onclick=()=>dialog.close();
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dialog.close();}});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>{if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});});
  dialog.querySelectorAll('[data-poulpy-choice]').forEach(button=>button.onclick=()=>{
    preferred=button.dataset.poulpyChoice;
    try{localStorage.setItem(storageKey,preferred);$('#poulpySaveNote').textContent=preferred==='auto'?'Poulpy suit ton activité, enregistré sur cet appareil.':`${variants[preferred].name} choisi, enregistré sur cet appareil.`;}catch(_){$('#poulpySaveNote').textContent='Choix appliqué pour cette session. Le stockage de ton navigateur est indisponible.';}
    refresh();
  });
  const profileCard=document.createElement('button');profileCard.type='button';profileCard.className='poulpy-profile-card';profileCard.onclick=openWardrobe;
  profileCard.innerHTML=`<span class="profile-poulpy-art">${image('travel','personal-poulpy',false)}</span><span><span class="section-kicker">Ton compagnon d’aventure</span><strong>Ton Poulpy, ton style.</strong><span id="poulpyPreference"></span></span><span class="profile-customize">Choisir</span>`;
  /* Profil : le style de Poulpy se range à la fin du passeport complet (interface v2) ; l’avatar du Profil l’ouvre aussi. */
  const profEnd=document.getElementById('pvFullEnd');if(profEnd)profEnd.before(profileCard);else $('#profile')?.append(profileCard);
  document.querySelectorAll('.chrome-user,.sidebar-user').forEach(button=>button.insertAdjacentHTML('afterbegin',image('travel','personal-poulpy',false)));

  // Illustrate the existing onboarding controls without changing their behaviour.
  function decorateOnboarding(){
    document.querySelectorAll('#sportGrid .sport-card').forEach(card=>{
      card.classList.remove('has-poulpy');
      card.querySelector('.sport-poulpy')?.remove();
    });
  }
  decorateOnboarding();
  setSvg('#logoOcto','travel');setSvg('#logoOcto2','celebrate');

  // A quick activity change can be cancelled without changing the saved preference.
  const gateClose=document.createElement('button');gateClose.type='button';gateClose.className='activity-gate-close';gateClose.textContent='Retour à l’application';gateClose.hidden=true;$('#onb').prepend(gateClose);
  let gateFocus=null,gateVisible=false;
  function focusOnboarding(){requestAnimationFrame(()=>{const step=$('#onb .onb-step.active');const title=$('h1,h2',step);if(title&&!title.hasAttribute('tabindex'))title.setAttribute('tabindex','-1');/* le titre, pas la première carte : un anneau sur « Surf » ressemblait à une sélection */($('.sport-card.sel,.lvl-card.sel',step)||title||$('button',step))?.focus({preventScroll:true});});}
  function syncOnboarding(){
    const visible=!$('#onb').classList.contains('hide')&&$('#onb').style.display!=='none';
    gateClose.hidden=!quickGate;
    for(const el of [$('#screenWrap'),$('.app-chrome'),$('.nav'),$('.skip-link')])el.inert=visible;
    $('#onb').setAttribute('role','dialog');$('#onb').setAttribute('aria-modal',String(visible));$('#onb').inert=!visible;
    if(visible&&!gateVisible){gateFocus=document.activeElement;focusOnboarding();}
    gateVisible=visible;
  }
  function cancelGate(){if(!quickGate)return;quickGate=false;chosenSport=activeSport||'all';$('#onb').classList.add('hide');$('#onb').style.display='none';syncOnboarding();(gateFocus?.isConnected?gateFocus:$('#homeActivity')).focus({preventScroll:true});}
  gateClose.onclick=cancelGate;
  new MutationObserver(syncOnboarding).observe($('#onb'),{attributes:true,attributeFilter:['style','class']});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&quickGate){e.preventDefault();cancelGate();}});
  window.addEventListener('ocean:navigate',refresh);
  /* Object.assign : react et present (lot 0b, plus haut) restent. */
  window.OceanPoulpy=Object.assign(window.OceanPoulpy||{},{refresh,src,svgImage,sportVariant,context,openWorlds,openWardrobe,decorateOnboarding,focusOnboarding});
  refresh();syncOnboarding();
})();
