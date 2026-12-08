/* « Vis-le avant » (lot 1, 8 décembre 2026) : la story plein écran d'un spot, avant d'y aller.
   Le contenu vient du moteur pur VisLeAvantModel (vis-le-avant-model.js, branche tribu) ; ce fichier ne fait que le
   chargement des données, l'affichage et les gestes. Maquette validée : docs/maquettes/vis-le-avant.html, typographie
   « Éditorial » (docs/maquettes/typo-variantes.html, variante 1) : Fraunces pour les titres, Figtree pour le reste,
   texte posé sur l'image avec un dégradé sombre, aucun encadré blanc.

   Règles :
   - jamais de contenu inventé : un chapitre absent du modèle n'est pas affiché ; une donnée absente n'est pas dessinée ;
   - « Scène illustrée » toujours visible sur une image générée ; crédits photo derrière un petit (i) ;
   - la jauge de danger reste le premier fait du chapitre « À quoi t'attendre » ; un retour de membre ne la remplace jamais ;
   - mouvement en transform et opacity seulement ; « réduire les animations » : pas de zoom, pas d'avance automatique,
     fondus courts.
   API : window.OceanVisLeAvant = { open(spot, {chapitre}), close(), isOpen() }. */
(() => {
  'use strict';
  const T = s => (typeof window.obT === 'function' ? window.obT(s) : s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = () => document.body.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lang = () => (window.OB_I18N && OB_I18N.lang) || 'fr';
  const DUREE = 7000;

  /* ---------------- Données à la demande ---------------- */
  /* Globals déjà chargés par d'autres modules (spot-data.js, spot-guide.js, home-feed.js) : on les réutilise. */
  const SCRIPTS = {
    OCEAN_CLIMATE: 'assets/data/spot-climate.js', OCEAN_CLIMATE_LITE: 'assets/data/spot-climate-lite.js',
    OCEAN_WILDLIFE: 'assets/data/spot-wildlife.js', OCEAN_ACCESS: 'assets/data/spot-access.js',
    OCEAN_SPOT_GUIDES: 'assets/data/spot-guides.js', OCEAN_CULTURE_ZONES: 'assets/data/culture-zones.js'
  };
  const LOCALISES = { OCEAN_SPOT_GUIDES: 'assets/data/spot-guides.', OCEAN_CULTURE_ZONES: 'assets/data/culture-zones.' };
  const pending = {};
  function script(url) {
    if (pending[url]) return pending[url];
    return (pending[url] = new Promise(res => {
      const s = document.createElement('script');
      s.src = url; s.async = true; s.onload = () => res(true); s.onerror = () => { delete pending[url]; res(false); };
      document.head.appendChild(s);
    }));
  }
  const json = {};
  function getJson(url) {
    if (json[url]) return json[url];
    return (json[url] = fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => { delete json[url]; return null; }));
  }
  function ensureData() {
    const l = lang(), jobs = [];
    for (const [g, url] of Object.entries(SCRIPTS)) if (window[g] == null) jobs.push(script(url));
    if (l === 'en' || l === 'es') for (const [g, base] of Object.entries(LOCALISES)) if (window[g + '_' + l.toUpperCase()] == null) jobs.push(script(base + l + '.js'));
    if (window.OCEAN_SEASONS == null) jobs.push(getJson('data/seasons.json').then(d => { if (d && window.OCEAN_SEASONS == null) window.OCEAN_SEASONS = d; }));
    const dl = l === 'en' || l === 'es' ? l : 'fr';
    const extras = {};
    jobs.push(getJson('assets/voyage/viewpoints.json').then(d => { extras.viewpoints = d; }));
    jobs.push(getJson('assets/data/cultures.' + dl + '.json').then(d => { extras.cultures = d; }));
    jobs.push(getJson('assets/data/country-guide.' + dl + '.json').then(d => { extras.countryGuide = d; }));
    return Promise.all(jobs).then(() => extras);
  }

  /* ---------------- Pictogrammes en trait (monochromes, sur photo) ---------------- */
  const P = {
    temp: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/>',
    wave: '<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M6 11c0-4 3-7 7-7 2 0 3.5 1 4 2.5-2-1-4.5 0-4.5 2.5"/>',
    suit: '<path d="M9 3.5h6l4.5 3.2-1.9 3.6-1.9-1v6.2l1 6h-4.1L12 16.8l-.6 4.7H7.3l1-6V9.3l-1.9 1-1.9-3.6z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M5.2 18.8l1.4-1.4M17.4 6.6l1.4-1.4"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17.5v.01"/>',
    reef: '<path d="M12 21v-7M12 14c0-3-3-4-3-7M12 14c0-3 3-4 3-7M9 10c-2 0-3-2-3-4M15 10c2 0 3-2 3-4M5 21h14"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    speech: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    food: '<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M9 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    respect: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    level: '<path d="M4 20h4v-6H4zM10 20h4V9h-4zM16 20h4V4h-4z"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    star: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
    orbit: '<ellipse cx="12" cy="12" rx="9.5" ry="4"/><path d="M12 3.5v17"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    dot: '<circle cx="12" cy="12" r="2.5"/>',
    share: '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M8 5.5v13l10.5-6.5z"/>'
  };
  const IC = {
    temperature: 'temp', materiel: 'suit', saison: 'sun', vigilance: 'alert', corail: 'reef', rocher: 'reef', oursin: 'reef',
    drapeau_attention: 'flag', repli_attention: 'flag', 'g-compass': 'compass', 'g-speech': 'speech', 'g-food': 'food',
    'g-calendar': 'cal', 'g-respect': 'respect', debutant: 'level', intermediaire: 'level', expert: 'level', carte: 'pin',
    coeur: 'heart', etoile: 'star', 'g-panorama': 'orbit', wave: 'wave', vent: 'wave', meduse: 'alert', requin: 'alert'
  };
  const svg = (k, cls = 'vla-ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[IC[k] || k] || P.dot}</svg>`;

  /* ---------------- Rendu ---------------- */
  const nomParts = s => (window.SpotName ? SpotName.parts(s.name) : { main: String(s.name || '').split(' — ')[0], sub: String(s.name || '').split(' — ')[1] || '' });
  const visuel = m => m && (m.type === 'photo' || m.type === 'scene') && m.url && !m.espece;

  function credit(m) {
    if (!m) return '';
    if (m.illustree) return `<span class="vla-illu">${esc(T('Scène illustrée'))}${m.legende ? ' · ' + esc(m.legende) : ''}</span>`;
    const parts = [m.credit, m.licence].filter(Boolean).join(', ');
    if (!parts && !m.page) return '';
    return `<button type="button" class="vla-info" data-info="${esc(parts)}" data-page="${esc(m.page || '')}" aria-label="${esc(T('Crédit photo'))}">i</button>`;
  }
  function fond(m, i) {
    if (!visuel(m)) return '';
    return `<img class="vla-bg${i % 2 ? ' kb2' : ''}" src="${esc(m.url)}" alt="" decoding="async"${i > 1 ? ' loading="lazy"' : ''} draggable="false">`;
  }
  function faits(list, cls = '') {
    if (!list || !list.length) return '';
    return `<dl class="vla-facts ${cls}">${list.map(f => `<div class="vla-fact">${svg(f.ic)}<dt>${esc(f.label)}</dt><dd>${esc(f.valeur)}</dd></div>`).join('')}</dl>`;
  }
  function especes(medias) {
    const sp = medias.filter(m => m.espece).slice(0, 5);
    if (!sp.length) return '';
    return `<div class="vla-species" aria-label="${esc(T('Observé ici'))}">${sp.map(m => `<figure><img src="${esc(m.url)}" alt="" loading="lazy" decoding="async"><figcaption>${esc(m.legende || m.alt)}</figcaption></figure>`).join('')}</div>`;
  }
  function vue(medias) {
    const v = medias.find(m => m.type === 'vue' && m.url);
    if (!v) return '';
    return `<button type="button" class="vla-pill" data-vue="${esc(v.url)}" data-vue-label="${esc(v.legende || v.alt || '')}">${svg('orbit')}<span>${esc(T('Regarder autour'))}</span></button>`;
  }
  function frise(c) {
    const an = Array.isArray(c.annee) && c.annee.length === 12 ? c.annee : null;
    if (!an) return '';
    const fmt = new Intl.DateTimeFormat(window.OB_LOCALE || 'fr-FR', { month: 'narrow' });
    const eaux = an.map(a => a.eau).filter(v => typeof v === 'number');
    const lo = Math.min(...eaux), hi = Math.max(...eaux), span = Math.max(1, hi - lo);
    const pts = an.map((a, i) => typeof a.eau === 'number' ? `${(i + .5) * (100 / 12)},${(38 - ((a.eau - lo) / span) * 30).toFixed(1)}` : null).filter(Boolean).join(' ');
    return `<div class="vla-year">
      ${eaux.length > 1 ? `<svg class="vla-water" viewBox="0 0 100 42" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" pathLength="100"/></svg>` : ''}
      <div class="vla-months">${an.map((a, i) => `<span class="${a.saison ? 'on' : ''}${a.courant ? ' now' : ''}" style="--d:${(i * .04).toFixed(2)}s"><i></i><b>${esc(fmt.format(new Date(2026, a.mois, 15)))}</b></span>`).join('')}</div>
      <div class="vla-legend"><span><i class="on"></i>${esc(T('Pleine saison'))}</span>${eaux.length > 1 ? `<span><i class="w"></i>${esc(T('Eau'))}</span>` : ''}</div>
    </div>`;
  }
  function retours(c) {
    const host = document.createElement('div');
    host.className = 'vla-retours';
    if (window.OBUI && Array.isArray(c.retours)) c.retours.slice(0, 3).forEach(r => host.appendChild(OBUI.retourCard(r, {})));
    return host;
  }

  function slide(c, i, model, spot) {
    const cover = model.accroche && model.accroche.media && model.accroche.media.url;
    /* Pas deux fois la même image de suite : un chapitre préfère un visuel autre que celui de l'ouverture. */
    const own = c.medias.find(m => visuel(m) && m.url !== cover) || c.medias.find(visuel);
    const bgMedia = own || (c.id === 'surprises' || c.id === 'ils-y-etaient' ? null : model.accroche && model.accroche.media);
    const light = !bgMedia;
    const el = document.createElement('section');
    el.className = 'vla-slide' + (light ? ' is-light' : '');
    el.dataset.ch = c.id;
    el.setAttribute('aria-roledescription', T('chapitre'));
    el.setAttribute('aria-label', c.titre);
    let corps = '';
    if (c.id === 'surprises') {
      const [jauge, ...reste] = c.faits || [];
      corps = (jauge ? `<div class="vla-gauge">${svg('alert')}<div><b>${esc(jauge.valeur)}</b><span>${esc(jauge.label)}</span></div>${c.lien ? `<button type="button" class="vla-link" data-go="${esc(c.lien.id)}">${esc(c.lien.label)}</button>` : ''}</div>` : '') + faits(reste, 'is-rows');
    } else if (c.id === 'moment') {
      corps = frise(c) + faits(c.faits, 'is-rows');
    } else if (c.id === 'culture') {
      corps = faits(c.faits, 'is-rows');
    } else {
      corps = faits(c.faits) + especes(c.medias);
    }
    const n = model.chapitres.length;
    el.innerHTML = `${fond(bgMedia, i)}<div class="vla-shade"></div>
      ${bgMedia ? credit(bgMedia) : ''}
      <div class="vla-panel">
        <p class="vla-k">${i + 1} / ${n}${c.zone ? ' · ' + esc(c.zone) : ''}</p>
        <h2 class="vla-h">${esc(c.titre)}</h2>
        ${c.texte ? `<p class="vla-text">${esc(c.texte)}</p>` : ''}
        ${corps}
        <div class="vla-row">${vue(c.medias)}${c.lien && c.id !== 'surprises' && c.lien.id === 'securite' ? `<button type="button" class="vla-pill" data-go="securite">${esc(c.lien.label)}</button>` : ''}</div>
        ${c.source ? `<p class="vla-src">${esc(T('Sources'))} : ${esc(c.source)}</p>` : ''}
      </div>`;
    if (c.id === 'ils-y-etaient') el.querySelector('.vla-panel').insertBefore(retours(c), el.querySelector('.vla-row'));
    return el;
  }
  function ouverture(model, spot) {
    const m = model.accroche && model.accroche.media, np = nomParts(spot);
    const el = document.createElement('section');
    el.className = 'vla-slide is-cover';
    el.dataset.ch = 'accroche';
    el.innerHTML = `${fond(m, 0)}<div class="vla-shade"></div>${credit(m)}
      <div class="vla-panel">
        <p class="vla-k">${esc(model.spot.lieu || '')}</p>
        <h1 class="vla-h1">${esc(np.main)}</h1>
        ${np.sub ? `<p class="vla-sub">${esc(np.sub)}</p>` : ''}
        <p class="vla-meta">${esc(model.accroche.sousTitre || '')}</p>
        <p class="vla-hint" aria-hidden="true"><span>‹ ${esc(T('Toucher'))}</span><span>${esc(T('Toucher'))} ›</span></p>
      </div>`;
    return el;
  }
  const ACTIONS = { 'ajouter-voyage': 'pin', 'partager-tribu': 'share', pepites: 'star', 'explorer-360': 'orbit', securite: 'alert', raconter: 'pen' };
  function fin(model, spot) {
    const acts = (model.fin && model.fin.actions || []).filter(a => ACTIONS[a.id] && action(a.id, spot, true));
    const m = model.accroche && model.accroche.media;
    const el = document.createElement('section');
    el.className = 'vla-slide is-end';
    el.dataset.ch = 'fin';
    el.innerHTML = `${fond(m, 1)}<div class="vla-shade"></div>
      <div class="vla-panel">
        <p class="vla-k">${esc(T(mode.finK || 'Et toi ?'))}</p>
        <h2 class="vla-h">${esc(T(mode.finTitre || 'Tu t’y vois déjà ?'))}</h2>
        <div class="vla-acts">${acts.map((a, k) => `<button type="button" class="vla-act${k === 0 ? ' is-main' : ''}" data-act="${esc(a.id)}">${svg(ACTIONS[a.id])}<span>${esc(a.label)}</span></button>`).join('')}</div>
        <button type="button" class="vla-again" data-again>${esc(T('Revoir depuis le début'))}</button>
      </div>`;
    return el;
  }

  /* Actions de fin : on réutilise les boutons de la fiche (même logique, même suivi). dryRun : l'action existe-t-elle ? */
  function action(id, spot, dryRun) {
    const q = s => document.querySelector(s);
    const map = {
      'ajouter-voyage': () => q('#dStartTrip'),
      'partager-tribu': () => q('#detailHero .hero-share'),
      securite: () => typeof window.showDetailCat === 'function',
      pepites: () => typeof window.showDetailCat === 'function',
      'explorer-360': () => window.OceanVoyage
    };
    const ok = map[id] && map[id]();
    if (dryRun || !ok) return !!ok;
    if (id === 'explorer-360') { close(true); window.OceanVoyage.open(spot); return true; }
    close(true);
    if (id === 'securite') window.showDetailCat('securite');
    else if (id === 'pepites') window.showDetailCat('infos');
    else ok.click();
    return true;
  }

  /* ---------------- Lecteur ---------------- */
  /* mode : textes propres à l'usage (story d'un spot par défaut ; une leçon d'Apprendre passe par jouer()). */
  let mode = {};
  let root = null, slides = [], idx = 0, timer = 0, t0 = 0, restant = DUREE, paused = false, spotCur = null, opener = null;
  function build(model, spot) {
    root = document.createElement('div');
    root.className = 'vla-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', T(mode.nom || 'Vis-le avant') + ', ' + nomParts(spot).main);
    root.innerHTML = `<div class="vla-bars" aria-hidden="true"></div>
      <div class="vla-top"><span class="vla-chap"></span>
        <button type="button" class="vla-btn" data-pause aria-label="${esc(T('Mettre en pause'))}">${svg('pause')}</button>
        <button type="button" class="vla-btn" data-close aria-label="${esc(T('Fermer'))}">${svg('close')}</button></div>
      <div class="vla-stage"></div>
      <button type="button" class="vla-tap vla-tap-l" data-prev aria-label="${esc(T('Chapitre précédent'))}"></button>
      <button type="button" class="vla-tap vla-tap-r" data-next aria-label="${esc(T('Chapitre suivant'))}"></button>
      <div class="vla-pop" role="status" hidden></div>`;
    const stage = root.querySelector('.vla-stage');
    slides = [ouverture(model, spot), ...model.chapitres.map((c, i) => slide(c, i, model, spot)), fin(model, spot)];
    slides.forEach(s => stage.appendChild(s));
    root.querySelector('.vla-bars').innerHTML = slides.map(() => '<i><b></b></i>').join('');
    wire();
    document.body.appendChild(root);
  }
  function wire() {
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return close();
      if (b.hasAttribute('data-next')) return go(idx + 1);
      if (b.hasAttribute('data-prev')) return go(idx - 1);
      if (b.hasAttribute('data-pause')) return setPause(!paused);
      if (b.hasAttribute('data-again')) return go(0);
      if (b.dataset.act) return action(b.dataset.act, spotCur, false);
      if (b.dataset.go) { if (b.dataset.go === 'securite' || b.dataset.go === 'comprendre') { close(true); window.showDetailCat && showDetailCat(b.dataset.go === 'securite' ? 'securite' : 'meteo'); } return; }
      if (b.dataset.info != null) return info(b);
      if (b.dataset.vue) return openVue(b);
    });
    /* Appui long : pause, relâcher : reprise. Glisser vers le bas : fermer. */
    let hold = 0, y0 = null, held = false;
    root.addEventListener('pointerdown', e => {
      if (e.target.closest('.vla-panel button,.vla-top,.vla-vue')) return;
      y0 = e.clientY; held = false;
      hold = setTimeout(() => { held = true; setPause(true, true); }, 280);
    });
    const up = e => {
      clearTimeout(hold);
      if (y0 != null && e.clientY - y0 > 110) { y0 = null; close(); return; }
      y0 = null;
      if (held) { held = false; setPause(false, true); e.preventDefault(); }
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', () => { clearTimeout(hold); y0 = null; if (held) { held = false; setPause(false, true); } });
    root.addEventListener('click', e => { if (held) e.stopPropagation(); }, true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVis);
  }
  function onKey(e) {
    if (!root) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') go(idx + 1);
    else if (e.key === 'ArrowLeft') go(idx - 1);
    else if (e.key === ' ') { e.preventDefault(); setPause(!paused); }
  }
  function onVis() { if (root && document.hidden) setPause(true); }

  function go(n) {
    if (!root) return;
    if (n >= slides.length) n = slides.length - 1;
    if (n < 0) n = 0;
    closeVue();
    idx = n;
    slides.forEach((s, k) => { s.classList.toggle('on', k === n); s.setAttribute('aria-hidden', k === n ? 'false' : 'true'); s.inert = k !== n; });
    [...root.querySelectorAll('.vla-bars i')].forEach((b, k) => { b.className = k < n ? 'done' : k === n ? 'run' : ''; });
    const cur = slides[n];
    root.classList.toggle('is-light', cur.classList.contains('is-light'));
    root.querySelector('.vla-chap').textContent = cur.dataset.ch === 'accroche' ? T(mode.nom || 'Vis-le avant') : cur.dataset.ch === 'fin' ? T(mode.finK || 'Et toi ?') : (cur.getAttribute('aria-label') || '');
    /* Relance des entrées (transform/opacity) du chapitre affiché. */
    cur.classList.remove('in'); void cur.offsetWidth; cur.classList.add('in');
    const bar = root.querySelector('.vla-bars i.run b');
    if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
    hidePop();
    schedule(DUREE);
  }
  function schedule(ms) {
    clearTimeout(timer);
    restant = ms; t0 = Date.now();
    const last = idx >= slides.length - 1;
    root.classList.toggle('is-auto', !reduce() && !paused && !last);
    if (reduce() || paused || last) return;
    timer = setTimeout(() => go(idx + 1), ms);
  }
  function setPause(on, silent) {
    if (!root || paused === on) return;
    paused = on;
    root.classList.toggle('is-paused', on);
    const b = root.querySelector('[data-pause]');
    if (b) { b.innerHTML = svg(on ? 'play' : 'pause'); b.setAttribute('aria-label', T(on ? 'Reprendre' : 'Mettre en pause')); }
    if (on) { clearTimeout(timer); restant = Math.max(0, restant - (Date.now() - t0)); }
    else schedule(restant || DUREE);
  }
  function info(b) {
    const pop = root.querySelector('.vla-pop');
    const page = b.dataset.page;
    pop.innerHTML = `<span>${esc(b.dataset.info || T('Source'))}</span>${page ? ` <a href="${esc(page)}" target="_blank" rel="noopener">${esc(T('Voir la source'))}</a>` : ''}`;
    pop.hidden = false;
    setPause(true);
  }
  function hidePop() { const p = root && root.querySelector('.vla-pop'); if (p) p.hidden = true; }

  /* Vue sur place (Street View intégré) : on la fait tourner du doigt ; la story se met en pause. */
  function openVue(b) {
    const slideEl = b.closest('.vla-slide');
    closeVue();
    const url = b.dataset.vue;
    if (!/^https:\/\/www\.google\.com\/maps\?/.test(url)) return;
    const box = document.createElement('div');
    box.className = 'vla-vue';
    box.innerHTML = `<iframe src="${esc(url)}" title="${esc(b.dataset.vueLabel || T('Vue sur place'))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
      <div class="vla-vue-bar"><span>${esc(T('Vue Google'))}${b.dataset.vueLabel ? ' · ' + esc(b.dataset.vueLabel) : ''}</span><button type="button" class="vla-pill" data-vue-close>${esc(T('Revenir à l’histoire'))}</button></div>`;
    box.querySelector('[data-vue-close]').addEventListener('click', e => { e.stopPropagation(); closeVue(); setPause(false); });
    slideEl.appendChild(box);
    setPause(true);
  }
  function closeVue() { root && root.querySelectorAll('.vla-vue').forEach(v => v.remove()); }

  function open(spot, opts = {}) {
    const M = window.VisLeAvantModel;
    if (!spot || !M) return Promise.resolve(false);
    if (root) close(true);
    opener = document.activeElement;
    document.documentElement.classList.add('vla-open', 'vla-loading');
    mode = {};
    let niveau = null;
    try { niveau = (typeof myLevel === 'function' && myLevel()) || localStorage.getItem('oceanbuddy_level') || null; } catch (_) {}
    /* Retours « Ils y étaient » : OceanSpotRetours.lecture (spot-retours.js, branche tribu) ne lève jamais d'erreur ;
       sans ce module, le chapitre n'apparaît pas (le modèle l'omet quand la lecture manque). */
    const R = window.OceanSpotRetours;
    const lectureP = R && typeof R.lecture === 'function' ? Promise.resolve(R.lecture(spot.id, niveau)).catch(() => undefined) : Promise.resolve(undefined);
    return Promise.all([ensureData(), lectureP]).then(([extras, lecture]) => {
      document.documentElement.classList.remove('vla-loading');
      const sources = M.collecterSources(window, { ...extras, retoursLecture: lecture || undefined });
      const model = M.construire(spot, sources, { mois: new Date().getMonth(), niveau, lang: lang(), retoursOuverts: !!opts.retoursOuverts, maintenant: Date.now() });
      if (!model || !model.chapitres || !model.chapitres.length) { document.documentElement.classList.remove('vla-open'); return false; }
      spotCur = spot; paused = false;
      build(model, spot);
      const start = opts.chapitre ? Math.max(0, 1 + model.chapitres.findIndex(c => c.id === opts.chapitre)) : 0;
      requestAnimationFrame(() => { root.classList.add('is-in'); go(start); root.querySelector('[data-close]').focus({ preventScroll: true }); });
      document.dispatchEvent(new CustomEvent('ocean:vla-open', { detail: { id: spot.id, chapitres: model.chapitres.length } }));
      return true;
    }).catch(() => { document.documentElement.classList.remove('vla-open', 'vla-loading'); return false; });
  }
  function close(silent) {
    if (!root) { document.documentElement.classList.remove('vla-open', 'vla-loading'); return; }
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    const r = root; root = null; slides = [];
    document.documentElement.classList.remove('vla-open');
    if (reduce() || silent) r.remove();
    else { r.classList.remove('is-in'); r.classList.add('is-out'); setTimeout(() => r.remove(), 320); }
    if (!silent && opener && opener.focus) try { opener.focus({ preventScroll: true }); } catch (_) {}
  }
  /* Une story déjà construite (même forme que VisLeAvantModel.construire), par ex. une leçon d'Apprendre (tribu-screen.js).
     opts : { nom, finK, finTitre } pour les textes du lecteur. */
  function jouer(model, opts = {}) {
    if (!model || !Array.isArray(model.chapitres) || !model.chapitres.length) return false;
    if (root) close(true);
    opener = document.activeElement;
    mode = { nom: opts.nom, finK: opts.finK, finTitre: opts.finTitre };
    document.documentElement.classList.add('vla-open');
    spotCur = null; paused = false;
    build(model, { name: (model.spot && model.spot.nom) || (model.accroche && model.accroche.titre) || '' });
    requestAnimationFrame(() => { root.classList.add('is-in'); go(0); root.querySelector('[data-close]').focus({ preventScroll: true }); });
    return true;
  }
  window.OceanVisLeAvant = { open, jouer, close, isOpen: () => !!root };

  /* ---------------- Fiche : bouton « Vis-le avant ▶ » et crédit (i) ---------------- */
  function spotCourant() {
    const id = typeof window.currentSpot !== 'undefined' ? window.currentSpot : (typeof currentSpot !== 'undefined' ? currentSpot : null);
    const list = window.SPOTS || (typeof SPOTS !== 'undefined' ? SPOTS : []);
    return list.find(x => x.id === id) || null;
  }
  function wireFiche() {
    const btn = document.getElementById('dVlaBtn');
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = '1';
      btn.addEventListener('click', () => { const s = spotCourant(); if (s) open(s); });
    }
    const ib = document.getElementById('dHeroInfo');
    if (ib && !ib.dataset.wired) {
      ib.dataset.wired = '1';
      ib.addEventListener('click', e => {
        e.stopPropagation();
        const hero = document.getElementById('detailHero');
        const on = !hero.classList.contains('show-credit');
        hero.classList.toggle('show-credit', on);
        ib.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
    }
  }
  window.addEventListener('ocean:navigate', e => {
    if (e.detail !== 'detail') { if (root) close(true); return; }
    wireFiche();
    const hero = document.getElementById('detailHero');
    if (hero) hero.classList.remove('show-credit');
    const s = spotCourant(), btn = document.getElementById('dVlaBtn');
    /* Un spot personnel n'a pas de story (pas de contenu vérifié à raconter). */
    if (btn) btn.hidden = !s || !!s.custom || !window.VisLeAvantModel;
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireFiche, { once: true }); else wireFiche();
})();
