/* Poulpy, le guide d’Ocean Buddy : l’interface de la discussion.
   Poulpy répond sur l’appareil, à partir des données de l’app : aucun message ne quitte l’app et ce fichier ne lance
   aucune requête. Les données qui manquent sont demandées aux chargeurs déjà présents dans l’app (fiche, guide des pays).

   Au démarrage, ce fichier ne fait que déclarer openChat, chatSend, chatSendInput et setChatStatus. Le moteur
   (poulpy-brain.js), les repères (poulpy-knowledge.js) et le lexique (assets/data/poulpy-lexique.js) ne sont chargés
   qu’à la première ouverture de la discussion. Voir docs/poulpy/CONCEPTION.md. */
(() => {
  'use strict';
  /* Empreinte des fichiers chargés à la demande : écrite par scripts/version-assets.py. */
  const POULPY_V = '588270759e5e';
  const $ = s => document.querySelector(s);
  const sheet = $('#chatSheet'), msgs = $('#chatMsgs'), quick = $('#chatQuick'), input = $('#chatInput');
  if (!sheet || !msgs || !quick || !input) return;
  const MAX = 500;
  /* Texte de l’interface dans la langue de l’app : le dictionnaire d’abord (clé exacte), sinon le moteur de traduction. */
  const t = k => {
    try {
      const I = window.OB_I18N, d = I && (I.dict || (window.obT && (window.obT('Bonjour'), I.dict)));
      if (d && Object.prototype.hasOwnProperty.call(d, k)) return d[k];
      return typeof window.obT === 'function' ? window.obT(k) : k;
    } catch (e) { return k; }
  };
  const lang = () => { const l = (window.OB_I18N && window.OB_I18N.lang) || 'fr'; return ['fr', 'en', 'es'].includes(l) ? l : 'en'; };
  const locale = () => window.OB_LOCALE || 'fr-FR';
  const reduced = () => document.body.classList.contains('reduce-motion') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* cls : classes séparées par un point (« msg.bot »). */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls.split('.').join(' '); if (text != null) e.textContent = text; return e; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const NO_I18N = e => { e.setAttribute('translate', 'no'); e.setAttribute('data-no-i18n', ''); return e; };

  /* ---------- Chargement à la demande ---------- */
  function inject(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script'); s.src = src + '?v=' + POULPY_V; s.async = true;
      s.onload = resolve; s.onerror = () => { s.remove(); reject(Error(src)); };
      document.head.append(s);
    });
  }
  let cult = null, guide = null, cultLoading = null;
  /* Cultures et guide des pays : par les chargeurs de la page d’un pays (cultures.js), jamais en double. */
  function loadCultures() {
    if (cult && guide) return Promise.resolve();
    if (!cultLoading) cultLoading = (window.OceanCultures && OceanCultures.ensure ? OceanCultures.ensure() : Promise.reject(Error('cultures')))
      .then(v => Promise.all([v.load().then(d => { cult = d; }), v.loadGuide().then(d => { guide = d; }).catch(() => {})]))
      .catch(() => { cultLoading = null; });
    return cultLoading;
  }
  const LOADERS = {
    lite: () => (window.OceanSpotData ? OceanSpotData.load('lite') : Promise.resolve()),
    climate: () => (window.OceanSpotData ? OceanSpotData.load('climate') : Promise.resolve()),
    cultures: loadCultures, guide: loadCultures,
    budget: () => (window.OceanSpotGuide ? OceanSpotGuide.load() : Promise.resolve())
  };
  const load = keys => Promise.all([...new Set(keys)].map(k => (LOADERS[k] ? LOADERS[k]().catch(() => {}) : null)));

  /* ---------- Ce que le moteur lit dans l’app ---------- */
  let lastCountry = null;
  /* Pays de la dernière page de pays ouverte (elle se ferme avant qu’on puisse ouvrir la discussion). */
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cult-open]'); if (b) lastCountry = { c: b.dataset.cultOpen, at: Date.now() }; }, true);
  function screenNow() {
    const scr = document.body.dataset.screen || 'home', out = { key: scr };
    try {
      if (scr === 'detail' && currentSpot) { out.spot = currentSpot; out.key = 'detail:' + currentSpot; }
      else if (scr === 'spots' && typeof spotCountry === 'string' && spotCountry) { out.country = spotCountry; out.key = 'pays:' + spotCountry; }
      else if (scr === 'trips' && window.OceanTrips) { const id = OceanTrips.route().selected, tr = id && OceanTrips.list().find(x => x.id === id); if (tr) { out.trip = { id: tr.id, name: tr.name }; out.key = 'voyage:' + id; } }
      else if (lastCountry && Date.now() - lastCountry.at < 5 * 60e3) { out.country = lastCountry.c; out.key = scr + ':pays:' + lastCountry.c; }
    } catch (e) {}
    return out;
  }
  function conditionsOf(s) {
    try {
      const CM = window.ConditionsModel; if (!CM) return null;
      const now = Date.now(), rec = CM.recall(CM.parse(localStorage.getItem(CM.KEY)), s.id, now);
      if (!rec) return null;
      return { now: rec.now, at: rec.at, stale: CM.isStale(rec, now), stamp: CM.stampText(rec, now, { tr: t, lang: lang(), locale: locale() }) };
    } catch (e) { return null; }
  }
  function makeEnv() {
    const U = () => window.OceanUnits;
    return {
      get lang() { return lang(); }, t,
      spots: SPOTS, lexique: window.POULPY_LEXIQUE, knowledge: window.PoulpyKnowledge, SDM: window.SpotDataModel,
      get CM() { return window.CulturesModel || null; }, rank: window.SpotRank, fit: window.SpotFitModel,
      monthName: m => new Intl.DateTimeFormat(locale(), { month: 'long' }).format(new Date(2026, m, 15)),
      countryName: c => (cult && cult[c] && cult[c].name) || t(c),
      guideLabel: c => (window.OceanCultures && OceanCultures.guideLink ? OceanCultures.guideLink(c, lang(), cult && cult[c] && cult[c].name) : t('Ouvrir le guide du pays')),
      units: (kind, v) => (U() ? U().show(kind, v) : kind === 'wind' ? Math.round(v) + ' km/h' : kind === 'length' ? (Math.round(v * 10) / 10) + ' m' : Math.round(v) + ' °C'),
      dateText: iso => { const d = new Date(iso + 'T12:00:00'); let s = isNaN(d) ? String(iso) : d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }); if (/^fr/i.test(locale())) s = s.replace(/^1 /, '1er '); return s; },
      gauge: s => dangerGauge(s), emergency: x => countryEmergency(x), inland: s => isInland(s),
      zone: s => (typeof BIOZONE !== 'undefined' && typeof SPOT_ZONE !== 'undefined' && BIOZONE[SPOT_ZONE[s.id]]) || null,
      seasons: () => window.OCEAN_SEASONS || null, photoScores: () => window.OCEAN_PHOTO_SCORES || null,
      lite: () => window.OCEAN_CLIMATE_LITE || null, climate: () => (window.OCEAN_CLIMATE && window.OCEAN_CLIMATE.spots) || null,
      cultures: () => cult, guide: () => guide,
      user: () => ({ level: chosenLevel || null, sport: activeSport || null, name: userName && userName !== 'Explorateur' ? userName : '', favs, xp }),
      screen: screenNow,
      trips: () => (window.OceanTrips ? OceanTrips.list().map(x => ({ id: x.id, name: x.name, steps: x.steps || [] })) : []),
      conditions: conditionsOf,
      checklist: (s, act) => (window.OceanFieldGuide ? OceanFieldGuide.checklist(s, act).map(i => ({ label: i.label, copy: i.copy })) : []),
      social: () => ({ instagram: window.OceanSocial && OceanSocial.handle ? OceanSocial.handle() : null }),
      budgetReady: () => !!(window.OceanSpotGuide && OceanSpotGuide.ready()),
      budget: s => { const e = window.OceanSpotGuide ? OceanSpotGuide.estimate(s) : null; return e ? { lo: e.lo, hi: e.hi, peakLo: e.peakLo, peakHi: e.peakHi, peak: e.peak, label: e.label } : null; }
    };
  }
  let brain = null, starting = null;
  /* Le moteur : trois petits fichiers, puis les données en tâche de fond (saisons, normales, guide des pays). */
  function start() {
    if (brain) return Promise.resolve(brain);
    if (!starting) starting = Promise.all([
      window.PoulpyKnowledge && window.PoulpyKnowledge.find ? null : inject('poulpy-knowledge.js'),
      window.PoulpyBrain ? null : inject('poulpy-brain.js'),
      window.POULPY_LEXIQUE ? null : inject('assets/data/poulpy-lexique.js').catch(() => {})
    ]).then(() => { brain = window.PoulpyBrain.create(makeEnv()); load(['lite', 'climate', 'cultures']); return brain; })
      .catch(e => { starting = null; throw e; });
    return starting;
  }

  /* ---------- Affichage ---------- */
  const avatar = () => { const a = el('div', 'msg-av'); a.setAttribute('aria-hidden', 'true'); a.innerHTML = typeof octoTag === 'function' ? octoTag() : ''; return a; };
  /* Une réponse plus haute que la fenêtre se lit depuis son début : sa position est mesurée dans la discussion elle-même
     (offsetTop se mesure depuis la feuille, en-tête compris, et cachait les premières lignes de la réponse). */
  function scrollTo(node) {
    const room = msgs.clientHeight;
    const at = n => (n.getBoundingClientRect && msgs.getBoundingClientRect ? n.getBoundingClientRect().top - msgs.getBoundingClientRect().top + msgs.scrollTop : n.offsetTop);
    let top = node.offsetHeight > room ? at(node) - 10 : msgs.scrollHeight;
    /* v19 : le bouton d’appel d’une réponse de sécurité reste dans la vue, même si la réponse est plus haute que la fenêtre. */
    if (node.callRow && node.offsetHeight > room) { const bottom = at(node.callRow) + node.callRow.offsetHeight + 10; if (bottom > top + room) top = bottom - room; }
    msgs.scrollTo({ top, behavior: reduced() ? 'auto' : 'smooth' });
  }
  function userBubble(text) {
    const m = el('div', 'msg.user'), b = NO_I18N(el('div', 'bubble2', text));
    m.append(b); msgs.append(m); scrollTo(m);
  }
  /* « Poulpy écrit… » se voit, mais ne s’annonce pas : le journal est marqué occupé, et seule la réponse est lue. */
  function typing(on) {
    let m = $('#typingMsg');
    msgs.setAttribute('aria-busy', on ? 'true' : 'false');
    if (!on) { if (m) m.remove(); return; }
    if (m) return;
    m = el('div', 'msg.bot.typing'); m.id = 'typingMsg'; m.setAttribute('aria-hidden', 'true');
    const b = NO_I18N(el('div', 'bubble2'));
    b.append(el('i'), el('i'), el('i'), el('span', 'pc-typing', t('Poulpy écrit…')));
    m.append(avatar(), b); msgs.append(m); scrollTo(m);
  }
  /* Actions d’un bouton ou d’une carte : toujours un écran de l’app, jamais une adresse extérieure. */
  function run(a) {
    try {
      if (a.do === 'call') return;
      /* Lot 0b (§ 7.14) : « Réessayer » reste dans la discussion. */
      if (a.do === 'retry') { retry(); return; }
      closeChat();
      if (a.do === 'spot') openSpot(a.id);
      else if (a.do === 'tab') { openSpot(a.id); if (typeof showDetailCat === 'function') showDetailCat(a.tab); }
      else if (a.do === 'country') OceanCultures.ensure().then(v => v.open(a.country, { from: 'chat' })).catch(() => toast('La page du pays n’a pas pu s’ouvrir. Vérifie ta connexion puis réessaie.'));
      else if (a.do === 'trip-add') OceanTrips.fromSpot(a.id);
      else if (a.do === 'trip') OceanTrips.openTrip(a.id);
      else if (a.do === 'screen') go(a.screen);
      else if (a.do === 'settings') openSettings();
      /* Les pays ont leur onglet depuis le 3 déc. 2026 (avant : Explorer, vue Pays). */
      else if (a.do === 'countries') go('pays');
    } catch (e) {}
  }
  /* v19, quatrième passe : une espace insécable entre un nombre et son unité (« 16 °C ») et dans « VHF 16 » : jamais coupés en fin de ligne. */
  /* Espaces insécables à l’affichage, dans les trois langues : entre un nombre et son unité (« 16 °C », « 5 € », « 1,7 m », « 7 h »,
     « 20 nœuds ») et dans les numéros de téléphone (« 1800 641 792 », « +351 214 401 919 », « (02) 8527-3877 »). */
  const NB_PHONE = /(?:\+\d{1,4}|\(\d{1,4}\)|\d{1,4})(?: \d{2,4}(?:-\d{2,4})?){2,}|\(\d{1,4}\) \d{2,4}(?:-\d{2,4})?/g;
  const NB_UNIT = /(\d) (?=(?:°C|°F|°|€|\$|%|m|cm|mm|km|km\/h|h|min|kn|nœuds?|noeuds?|knots?|nudos?|mph|ft|kg|L)(?![\p{L}\p{N}]))/gu;
  const nb = s => String(s == null ? '' : s).replace(/\bVHF \d/g, m => m.replace(' ', '\u00a0')).replace(NB_PHONE, m => m.replace(/ /g, '\u00a0')).replace(NB_UNIT, '$1\u00a0');
  function cardNode(c) {
    const b = el('button', 'pc-card'); b.type = 'button';
    const ph = el('span', 'pc-card-ph'), src = typeof spotPhotoUrl === 'function' ? spotPhotoUrl(c.id, 480) : null;
    if (src) { const img = el('img'); img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.onerror = () => { img.remove(); ph.classList.add('is-empty'); }; ph.append(img); } else ph.classList.add('is-empty');
    const tx = el('span', 'pc-card-tx');
    /* Le nom du bouton est son contenu entier (lieu, niveau, saison, eau), précédé de son action pour un lecteur d’écran. */
    tx.append(el('span', 'sr-only', t('Ouvrir la fiche') + (lang() === 'fr' ? ' : ' : ': ')), el('b', '', c.title), el('small', '', c.sub));
    if (c.tags.length) tx.append(el('span', 'pc-card-tags', c.tags.join(', ')));
    for (const line of c.lines) tx.append(el('span', 'pc-card-line', nb(line)));
    b.append(ph, tx);
    b.addEventListener('click', () => run({ do: 'spot', id: c.id }));
    return b;
  }
  /* Une ligne de boutons d’action : les appels sont des liens tel:, les autres ouvrent un écran de l’app. */
  function actionRow(list, cls) {
    const row = el('div', cls || 'pc-actions');
    for (const a of list) {
      let b;
      if (a.do === 'call' && a.tel) { b = el('a', 'pc-act.is-call', a.label); b.href = 'tel:' + a.tel; }
      else { b = el('button', 'pc-act', a.label); b.type = 'button'; b.addEventListener('click', () => run(a)); }
      row.append(b);
    }
    return row;
  }
  /* v19, dernières corrections : une réponse de sécurité (urgence, santé, détresse, repli prudent, filet) est souvent plus haute que
     la zone visible (mesuré dans Chrome : des réponses de 297 à 519 px pour 322 px visibles à 375 × 667, le bouton d’appel était
     hors de la vue 6 fois sur 8, et 2 fois sur 8 à 390 × 844). Son bouton d’appel se place juste sous sa première
     phrase (sous la consigne pour le repli prudent : ans.callAt), dans la bulle : il se voit sans défiler, la discussion se plaçant
     en haut de la réponse. */
  const SAFETY = new Set(['emergency', 'medical', 'distress']);
  function botMessage(ans) {
    const m = el('div', 'msg.bot.pc-msg'), stack = NO_I18N(el('div', 'pc-stack')), parts = [];
    const bubble = el('div', 'bubble2');
    const para = html => { const p = el('p'); p.innerHTML = nb(html); bubble.append(p); parts.push(p); };
    const calls = (ans.actions || []).filter(a => a.do === 'call' && a.tel);
    const early = calls.length && ans.text.length && (ans.net || ans.prudent || SAFETY.has(ans.intent)) ? Math.max(1, Math.min(ans.text.length, ans.callAt || 1)) : 0;
    ans.text.forEach((html, i) => {
      para(html);
      if (early && i === early - 1) { const row = actionRow(calls, 'pc-actions.pc-call-early'); bubble.append(row); parts.push(row); m.callRow = row; }
    });
    if (ans.facts.length) {
      const ul = el('ul', 'pc-facts');
      for (const f of ans.facts) { const li = el('li'); if (f.k) li.append(el('b', '', f.k), document.createTextNode(' ')); li.append(el('span', '', nb(f.v))); ul.append(li); }
      bubble.append(ul); parts.push(ul);
    }
    (ans.after || []).forEach(para);
    if (bubble.childNodes.length) stack.append(bubble);
    if (ans.cards.length) { const row = el('div', 'pc-cards'); ans.cards.forEach(c => row.append(cardNode(c))); stack.append(row); parts.push(row); }
    if (ans.note) { const n = el('p', 'pc-note', ans.note); stack.append(n); parts.push(n); }
    const rest = early ? ans.actions.filter(a => !calls.includes(a)) : ans.actions;
    if (rest.length) { const row = actionRow(rest); stack.append(row); parts.push(row); }
    /* Arrivée progressive : chaque partie avec un léger décalage. Avec « Poulpy écrit… » (300 ms), le dernier décalage
       (300 ms) et l’animation (240 ms), la réponse est entièrement là en moins d’une seconde. */
    if (!reduced()) parts.forEach((p, i) => { p.classList.add('pc-in'); p.style.animationDelay = Math.min(i * 60, 300) + 'ms'; });
    m.append(avatar(), stack); msgs.append(m);
    return m;
  }
  function chips(list) {
    quick.replaceChildren(...list.map(c => { const b = NO_I18N(el('button', 'qchip', c.label)); b.type = 'button'; b.addEventListener('click', () => chatSend(c.label, { act: c.act })); return b; }));
    quick.hidden = !list.length; quick.scrollLeft = 0; edges(); if (window.requestAnimationFrame) requestAnimationFrame(edges);
  }
  /* v19, neuvième passe : un fondu au bord de la rangée de suggestions qui cache encore des puces (poulpy-chat.css). */
  function edges() {
    if (!quick.classList || quick.scrollWidth == null) return;
    const more = quick.scrollWidth - quick.clientWidth > 2;
    quick.classList.toggle('pc-more-r', more && quick.scrollLeft + quick.clientWidth < quick.scrollWidth - 2);
    quick.classList.toggle('pc-more-l', more && quick.scrollLeft > 2);
  }
  if (typeof quick.addEventListener === 'function') quick.addEventListener('scroll', edges, { passive: true });
  if (typeof window.addEventListener === 'function') window.addEventListener('resize', edges, { passive: true });
  /* Les suggestions d’abord (elles changent la hauteur de la discussion), puis le défilement vers la réponse. */
  function show(ans) { typing(false); const m = botMessage(ans); chips(ans.chips); scrollTo(m); }
  /* Erreur (§ 7.14) : « Je n’ai pas réussi à répondre. » et « Réessayer » ; le message tapé n’est pas perdu (il revient dans
     le champ, et Réessayer le renvoie sans le retaper). */
  let lastAsk = null;
  function failed() {
    typing(false);
    const m = botMessage({ text: [t('Je n’ai pas réussi à répondre.')], facts: [], cards: [], actions: [{ label: t('Réessayer'), do: 'retry' }], note: '' });
    m.classList.add('pc-erreur');
    if (lastAsk && !input.value) input.value = lastAsk.text;
    chips([]); scrollTo(m);
  }
  function retry() {
    if (!lastAsk) { greet(); return; }
    const { text, opts } = lastAsk;
    if (input.value === text) input.value = '';
    msgs.querySelectorAll('.pc-erreur').forEach(n => n.remove());
    ask(text, opts);
  }

  /* ---------- Conversation : une réponse à la fois ---------- */
  let line = Promise.resolve(), seeded = false;
  const next = fn => { line = line.then(fn).catch(() => { failed(); }); return line; };
  const pause = () => (reduced() ? 0 : 300);
  function greet() {
    seeded = true; msgs.replaceChildren(); chips([]); typing(true);
    return next(() => Promise.all([start(), wait(pause())]).then(([b]) => show(b.greet())));
  }
  /* Une ligne honnête (§ 7.14), jamais de pastille « en ligne ». */
  window.setChatStatus = () => { const s = $('#chatStatus'); if (s) s.textContent = t('Je réponds avec ce que l’app sait'); };
  const baseOpen = window.openChat;
  window.openChat = function () {
    const wasOpen = sheet.classList.contains('open');
    if (!wasOpen && sosCard) sosHide(false);
    if (typeof baseOpen === 'function') baseOpen();
    if (window.requestAnimationFrame) requestAnimationFrame(edges);
    if (!seeded) greet();
    /* Rouverte depuis un autre écran : Poulpy dit ce qu’il voit et propose les questions de cet écran, sans effacer le fil. */
    else if (!wasOpen && brain) next(() => { const seen = brain.glance(); if (seen) show(seen); });
  };
  /* opts.act : intention d’une suggestion touchée (le texte affiché reste son libellé). */
  window.chatSend = function (question, opts) {
    const text = String(question || '').trim();
    if (!text) return;
    if (text.length > MAX) { if (typeof toast === 'function') toast('Raccourcis ta question à 500 caractères.'); return; }
    if (!sheet.classList.contains('open')) window.openChat();
    userBubble(text); chips([]);
    ask(text, opts);
  };
  function ask(text, opts) {
    lastAsk = { text, opts };
    next(() => { typing(true); const t0 = Date.now();
      return start().then(b => {
        const needs = b.needs(text, opts);
        return Promise.race([load(needs), wait(needs.length ? 2500 : 0)]).then(() => wait(Math.max(0, pause() - (Date.now() - t0)))).then(() => { show(b.reply(text, opts)); lastAsk = null; });
      });
    });
  }
  window.chatSendInput = function () { const v = input.value; if (!v.trim()) return; input.value = ''; window.chatSend(v); input.focus(); };

  /* ---------- Bouton « Urgence » de l’en-tête (v18, filet de sécurité) ----------
     Toujours là, quel que soit le message. Il ouvre une petite fiche : la consigne publiée, puis le ou les numéros du pays
     connu (écran, voyage ouvert, conversation, en le disant), sinon le 112 avec le choix du pays. Boutons d’appel tel:. */
  const sosBtn = $('#chatSos'), sosCard = $('#chatSosCard'), sosBody = $('#chatSosBody'), sosClose = $('#chatSosClose'), head = sheet.querySelector('.chat-head');
  /* Sans le moteur (pas encore chargé, ou en échec) : la consigne et le 112, toujours. */
  const sosFallback = () => ({ text: [t('Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.'), t('Je ne sais pas dans quel pays tu es. Le 112 est le numéro commun de l’Union européenne.')],
    facts: [], after: [], actions: [{ label: t('Appeler le {0}').replace('{0}', '112'), do: 'call', tel: '112' }], countries: [], country: null });
  function sosRender(d) {
    const nodes = [];
    /* La consigne et le numéro, puis les boutons d’appel tout de suite, puis les autres lignes (secours en mer, d’où vient le pays). */
    for (const html of d.text) { const p = el('p'); p.innerHTML = nb(html); nodes.push(p); }
    const row = el('div', 'pc-actions');
    for (const a of d.actions) { const b = el('a', a.secondary ? 'pc-act.is-call2' : 'pc-act.is-call', a.label); b.href = 'tel:' + a.tel; row.append(b); }
    if (row.childNodes.length) nodes.push(row);
    if (d.facts.length) { const ul = el('ul', 'pc-facts'); for (const f of d.facts) ul.append(el('li', '', nb(f.v))); nodes.push(ul); }
    for (const html of d.after) { const p = el('p', 'pc-sos-small'); p.innerHTML = nb(html); nodes.push(p); }
    if (d.countries.length) {
      const pick = el('div', 'pc-sos-pick'), lab = el('label', '', t('Choisir le pays')), sel = el('select');
      lab.htmlFor = sel.id = 'chatSosCountry';
      const none = el('option', '', t('Aucun pays choisi')); none.value = ''; sel.append(none);
      for (const c of d.countries) { const o = el('option', '', c.label); o.value = c.id; if (c.id === d.country) o.selected = true; sel.append(o); }
      sel.addEventListener('change', () => { if (sel.value) sosShow(sel.value, true); });
      pick.append(lab, sel); nodes.push(pick);
    }
    sosBody.replaceChildren(...nodes);
  }
  function sosShow(choice, keepFocus) {
    if (head) sheet.style.setProperty('--pc-head', head.offsetHeight + 'px');
    sosCard.hidden = false; sosBtn.setAttribute('aria-expanded', 'true');
    sosRender(brain ? brain.sos(choice) : sosFallback());
    if (keepFocus) { const sel = $('#chatSosCountry'); if (sel) sel.focus(); }
    else { const h = $('#chatSosTitle'); if (h) h.focus(); }
    if (!brain) start().then(b => { if (!sosCard.hidden) sosRender(b.sos(choice)); }).catch(() => {});
  }
  function sosHide(back) {
    if (sosCard.hidden) return;
    sosCard.hidden = true; sosBtn.setAttribute('aria-expanded', 'false');
    if (back) sosBtn.focus();
  }
  /* v18, quatrième passe : tant que la fiche Urgence est ouverte, le focus ne repart pas tout seul vers le champ de saisie (fin du
     salut, ouverture de la feuille) ; il reste dans la fiche. Un toucher ou une tabulation vers le champ, eux, passent. */
  let userMove = 0;
  document.addEventListener('keydown', e => { if (e.key === 'Tab') userMove = Date.now(); }, true);
  input.addEventListener('pointerdown', () => { userMove = Date.now(); });
  input.addEventListener('focus', () => {
    if (!sosCard || sosCard.hidden || Date.now() - userMove < 400) return;
    const h = $('#chatSosTitle'); if (h) h.focus();
  });
  if (sosBtn && sosCard && sosBody) {
    sosBtn.addEventListener('pointerdown', e => e.stopPropagation());
    sosBtn.addEventListener('click', () => (sosCard.hidden ? sosShow() : sosHide(true)));
    if (sosClose) sosClose.addEventListener('click', () => sosHide(true));
    sosCard.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); sosHide(true); } });
  }

  input.maxLength = MAX;
  const reset = $('#chatReset');
  if (reset) { reset.addEventListener('pointerdown', e => e.stopPropagation()); reset.addEventListener('click', () => { if (brain) brain.reset(); input.value = ''; greet(); input.focus(); }); }
  document.querySelectorAll('.sidebar-poulpy,.mobile-poulpy').forEach(b => { b.onclick = () => window.openChat(); });
  /* L’ancienne vignette de Poulpy sur l’accueil (masquée) garde son image. */
  const art = $('#spotlightOcto');
  if (art && !art.querySelector('image')) art.innerHTML = '<image href="assets/poulpy/adulte/voyageur.webp" x="12.6" y="12.6" width="114.8" height="114.8" preserveAspectRatio="xMidYMid meet"/>';
  window.setChatStatus();
  window.OceanPoulpyChat = { start, ready: () => !!brain };
})();
