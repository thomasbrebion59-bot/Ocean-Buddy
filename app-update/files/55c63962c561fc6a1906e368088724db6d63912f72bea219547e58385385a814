/* Ocean Data : les vraies données de chaque spot.
   - Onglet « Saisons » : calendrier des activités, mois par mois, et normales (eau, air, soleil, pluie, houle, vent),
     avec un repère de combinaison (seuils de Poulpy, jamais une prévision) pour les sports de glisse
   - Aperçu « Quand partir ? » dans l’onglet Le spot et repère « eau » dans l’en-tête
   - « Y aller » (onglet Préparer) : aéroports, heure locale, soleil, monnaie, langue
   - « Observé ici » (onglet Faune) : espèces photographiées et validées autour du spot (iNaturalist), richesse marine (OBIS), pour les spots en mer seulement
   Données chargées à la demande : pour une fiche, le seul lot du pays du spot (assets/data/lots/) ; pour qui a besoin
   de tous les spots (Poulpy, page d’un pays), les fichiers complets assets/data/spot-climate.js, spot-access.js,
   spot-wildlife.js. */
(() => {
  'use strict';
  const M = window.SpotDataModel; if (!M) return;
  const URL = {
    climate: 'assets/data/spot-climate.js?v=34277ff13834',
    lite: 'assets/data/spot-climate-lite.js?v=645ae39ae37a',
    access: 'assets/data/spot-access.js?v=9b6f461834bb',
    wild: 'assets/data/spot-wildlife.js?v=9aacec2bbca8'
  };
  const GLOBAL = { climate: 'OCEAN_CLIMATE', lite: 'OCEAN_CLIMATE_LITE', access: 'OCEAN_ACCESS', wild: 'OCEAN_WILDLIFE' };
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lang = () => window.OB_LOCALE || 'fr-FR';
  const isFr = () => !(window.OB_I18N && OB_I18N.lang && OB_I18N.lang !== 'fr');
  const NT = ' translate="no" data-no-i18n';
  /* Formats Intl gardés par langue : en construire un à chaque nombre ou mois coûtait ~40 ms à x4 par fiche ouverte
     (« Quand partir », plusieurs centaines d'appels). La langue change au rechargement : la clé la contient quand même. */
  const INTL = new Map();
  const intl = (key, make) => { let f = INTL.get(key); if (!f) { f = make(); INTL.set(key, f); } return f; };
  const num = (v, d = 0) => v == null ? '–' : intl(`n|${lang()}|${d}`, () => new Intl.NumberFormat(lang(), { maximumFractionDigits: d, minimumFractionDigits: d })).format(v);
  /* Unités d'affichage (lot 1, réglage « Unités ») : les normales et les relevés restent métriques ici, seul l'affichage
     convertit. Chaque texte reçoit sa valeur AVEC son unité (« 16 °C » ou « 61 °F »), jamais une unité écrite en dur. */
  const OU = () => window.OceanUnits || null;
  const uShow = (kind, v) => { const U = OU(); return U ? U.show(kind, v) : kind === 'wind' ? `${num(v, 0)} km/h` : kind === 'length' ? `${num(v, 1)} m` : `${num(v, 0)} °C`; };
  const uConv = (kind, v) => { const U = OU(); return (U && U.showConvert(kind, v)) || { v: kind === 'length' ? Math.round(v * 10) / 10 : Math.round(v), d: kind === 'length' ? 1 : 0, unit: kind === 'wind' ? 'km/h' : kind === 'length' ? 'm' : '°C' }; };
  const uUnit = kind => uConv(kind, 0).unit;
  /* Écart de température (pas de décalage de 32 en °F). */
  const uDelta = d => { const f = OU() && OU().get().temp === 'F'; return f ? `${num(Math.round(Math.abs(d) * 9 / 5), 0)} °F` : `${num(Math.abs(d), 0)} °C`; };
  const MONTHS = new Map();
  const monthName = (m, style = 'long') => {
    const k = `${lang()}|${style}|${m}`; let t = MONTHS.get(k);
    if (t == null) { t = intl(`m|${lang()}|${style}`, () => new Intl.DateTimeFormat(lang(), { month: style })).format(new Date(2026, m, 15)); MONTHS.set(k, t); }
    return t;
  };
  const monthLetter = m => monthName(m, 'narrow');
  /* Jours de pluie dans la langue de l’interface (« 21 j », « 21 days », « 21 d ») : Intl, sans phrase à traduire. */
  const days = v => v == null ? '–' : intl(`d|${lang()}`, () => new Intl.NumberFormat(lang(), { style: 'unit', unit: 'day', unitDisplay: 'short', maximumFractionDigits: 0 })).format(v);
  const sportLabel = id => (typeof SPORTMAP !== 'undefined' && SPORTMAP[id] ? SPORTMAP[id].label.replace(/\s*\(.*\)/, '') : id);
  const icon = (d, cls = '') => `<svg class="sd-ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    temp: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
    wave: '<path d="M2 15c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2 2.2-2 2.4-2"/><path d="M2 19c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2"/><path d="M6 10c1-3 4-5 7-5 2 0 3.6 1 4.6 2.4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M5.2 18.8l1.4-1.4M17.4 6.6l1.4-1.4"/>',
    rain: '<path d="M7 16a4.5 4.5 0 1 1 1.3-8.8A5.5 5.5 0 0 1 19 9.5a3.5 3.5 0 0 1-1 6.5H7z"/><path d="M9 19l-1 2M13 19l-1 2M17 19l-1 2"/>',
    wind: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
    plane: '<path d="M10.5 13.5 3 11l1.4-1.4 7.4.9 4.7-4.7a1.8 1.8 0 0 1 2.6 2.6l-4.7 4.7.9 7.4L14 21.9l-2.5-7.5-3.3 3.3.4 2.6-1.1 1.1-1.6-3.3-3.3-1.6 1.1-1.1 2.6.4z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.1-1.6M12 6v2M12 16v2"/>',
    talk: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.5h8M8 12.5h5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    cal: '<path d="M4 6h16v14H4zM8 3v5M16 3v5M4 10h16"/>',
    fish: '<ellipse cx="10.5" cy="12" rx="7.5" ry="4.6"/><path d="M18 12 22 8.6v6.8z"/><circle cx="6.5" cy="11.2" r=".9" fill="currentColor"/>',
    table: '<path d="M3 5h18v14H3zM3 10h18M3 15h18M9 5v14"/>',
    water: '<path d="M2.5 8c2 0 2.5-1.5 4.75-1.5S10 8 12 8s2.5-1.5 4.75-1.5S19.5 8 21.5 8M2.5 13c2 0 2.5-1.5 4.75-1.5S10 13 12 13s2.5-1.5 4.75-1.5S19.5 13 21.5 13M2.5 18c2 0 2.5-1.5 4.75-1.5S10 18 12 18s2.5-1.5 4.75-1.5S19.5 18 21.5 18"/>',
    /* Combinaison courte, en trait (le dessin peint viendra : MONTH_ART.suit). */
    suit: '<path d="M9 3.5h6l4.5 3.2-1.9 3.6-1.9-1v6.2l1 6h-4.1L12 16.8l-.6 4.7H7.3l1-6V9.3l-1.9 1-1.9-3.6z"/><path d="M12 3.6v8.6"/>'
  };

  /* ---------------- Chargement ----------------
     Deux chargements, à ne pas confondre :
     - load(clé) : le jeu COMPLET (tous les spots), pour qui compare ou classe des spots : Poulpy, la page d’un pays…
     - forSpot(clé, spot) : le seul LOT du pays du spot, pour la fiche (scripts/build-spot-shards.cjs).
     Un lot remplit les mêmes globales que le fichier complet (OCEAN_CLIMATE.spots[id], OCEAN_ACCESS, OCEAN_WILDLIFE),
     créées au besoin et marquées partial = true ; le fichier complet, s’il arrive, les remplace par une globale sans
     marque. Ne jamais déduire « tous les spots sont là » de la seule existence d’une de ces globales : passer par
     load(), ou tester partial comme whole() (tests/spot-shards.test.js tient la liste des fichiers qui les lisent). */
  const loading = {};
  const whole = key => { const g = window[GLOBAL[key]]; return !!g && g.partial !== true; };
  function load(key) {
    if (whole(key)) return Promise.resolve(window[GLOBAL[key]]);
    if (!loading[key]) loading[key] = new Promise((resolve, reject) => {
      const s = document.createElement('script'); s.src = URL[key]; s.async = true;
      s.onload = () => whole(key) ? resolve(window[GLOBAL[key]]) : reject(Error(key));
      s.onerror = () => { s.remove(); loading[key] = null; reject(Error(key)); };
      document.head.append(s);
    });
    return loading[key];
  }

  /* Lots : le sommaire (moins de 15 Ko, chargé avec la première fiche, jamais au démarrage) dit dans quel lot est
     chaque spot et donne l’empreinte de chaque lot, qui change son adresse dès que son contenu change. Chaque fichier
     de lot se dépose dans window.OCEAN_SPOT_LOTS sous son nom. Le carnet (spot-guide.js) passe par le même chargeur. */
  const LOTS_URL = 'assets/data/lots/index.js?v=db278a83ead4';
  const lots = (() => {
    const inject = src => new Promise((resolve, reject) => {
      const s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = resolve; s.onerror = () => { s.remove(); reject(Error(src)); };
      document.head.append(s);
    });
    let index = null, lotOf = null, indexing = null;
    const files = {};
    function ready() {
      if (!indexing) indexing = inject(LOTS_URL).then(() => {
        const x = window.OCEAN_SPOT_LOTS_INDEX; if (!x || !x.v) throw Error('lots');
        lotOf = M.lotResolver(x); index = x; return x;
      }).catch(e => { indexing = null; throw e; });
      return indexing;
    }
    /* Fichier du lot d’un spot : part '' (climat, accès, faune) ou 'fr', 'en', 'es' (carnet). Rend null pour un spot
       hors lot (spot personnel) ; échoue si le fichier est injoignable. À l’appelant de se rabattre sur le jeu complet. */
    function get(spot, part) {
      return ready().then(() => {
        const lot = lotOf(spot); if (!lot) return null;
        const stem = part ? lot + '.' + part : lot;
        if (!files[stem]) files[stem] = inject(`assets/data/lots/${stem}.js?v=${index.v[lot]}`).then(() => {
          const d = window.OCEAN_SPOT_LOTS && window.OCEAN_SPOT_LOTS[stem]; if (!d) throw Error(stem);
          return d;
        }).catch(e => { files[stem] = null; throw e; });
        return files[stem];
      });
    }
    return { get };
  })();
  /* Pose un morceau de lot dans la globale de son jeu : mêmes tables que le fichier complet, moins de spots. */
  function put(key, part) {
    if (whole(key)) return; // le jeu complet est déjà là
    let g = window[GLOBAL[key]];
    if (!g) {
      g = { meta: window.OCEAN_SPOT_LOTS_INDEX.meta[key] };
      for (const table of Object.keys(part)) g[table] = {};
      Object.defineProperty(g, 'partial', { value: true });
      window[GLOBAL[key]] = g;
    }
    for (const table of Object.keys(part)) Object.assign(g[table], part[table]);
  }
  const posed = new WeakSet(), fresh = new WeakSet();
  /* Données d’un spot pour la fiche : le jeu complet s’il est déjà là, sinon le lot de son pays. Sans lot (spot
     personnel, lot injoignable), le fichier complet, comme avant les lots.
     Un lot apporte le climat, l’accès et la faune d’un coup : à son arrivée, l’accès et la faune attendent chacun leur
     tour, pour que les trois rendus ne bloquent pas l’écran d’un seul tenant (ils arrivaient en trois fichiers). */
  function forSpot(key, s) {
    if (whole(key)) return Promise.resolve(window[GLOBAL[key]]);
    return lots.get(s, '').then(d => {
      if (!d) return load(key);
      if (!posed.has(d)) {
        posed.add(d); fresh.add(d); setTimeout(() => fresh.delete(d), 0);
        for (const k of Object.keys(d)) if (GLOBAL[k]) put(k, d[k]);
      }
      const g = window[GLOBAL[key]] || load(key);
      return key !== 'climate' && fresh.has(d) ? new Promise(resolve => setTimeout(() => resolve(g), 0)) : g;
    }, () => load(key));
  }

  let cur = null, climFor = null, selMonth = new Date().getMonth(), selAct = null;
  const curAct = s => {
    const l = typeof spotSports === 'function' ? spotSports(s) : (s.sports || []);
    if (typeof detailAct === 'function') { const a = detailAct(s); if (l.includes(a)) return a; }
    return l[0];
  };

  /* Blocs chargés à la demande : ils gardent une hauteur réservée (classe is-pending) jusqu’à l’arrivée des données, puis se replient s’il n’y a rien. */
  function slot(sel, parent, id, cls, pending) {
    let host = $(sel);
    const root = $(parent);
    if (!host && root) { host = document.createElement('section'); host.id = id; root.prepend(host); }
    if (!host) return null;
    host.classList.add(cls);
    host.classList.toggle('is-pending', !!pending);
    if (pending) { host.hidden = false; host.innerHTML = ''; }
    return host;
  }
  const teaserSlot = pending => slot('#dSeasonTeaser', '#detail .dcat[data-cat="infos"]', 'dSeasonTeaser', 'sd-teaser', pending);
  const wildSlot = pending => slot('#dWild', '#detail .dcat[data-cat="faune"]', 'dWild', 'sd-wild', pending);
  /* « Observé ici » remplace le repli « Pour identifier… » de l’onglet Faune : la classe du conteneur le masque en CSS, quel que soit l’ordre des rendus. */
  const wildOn = on => { const tab = $('#detail .dcat[data-cat="faune"]'); if (tab) tab.classList.toggle('sd-has-wild', !!on); };

  /* ---------------- Onglet Saisons ---------------- */
  const LEVEL_TXT = ['Peu favorable', 'Possible', 'Bon', 'Très bon'];
  /* Combinaison : repères de Poulpy (voir SpotDataModel.wetsuit). Chaque texte est écrit en entier pour être traduit tel quel. */
  const SUIT_TXT = {
    'lycra': 'shorty ou lycra',
    'lycra,3/2': 'shorty, lycra ou 3/2',
    '3/2': '3/2',
    '3/2,4/3': '3/2 ou 4/3 + chaussons',
    '4/3': '4/3 + chaussons',
    '5/4': '5/4 + chaussons/gants/cagoule'
  };
  function suitLine(act, d) {
    if (!M.SUIT_ACTS.includes(act) || d.sea == null) return '';
    const rep = M.wetsuit(d.sea), txt = SUIT_TXT[rep.join(',')];
    /* La peinture doit dire la même chose que le texte : shorty pour « lycra », combinaison longue pour 3/2, 4/3 et 5/4. */
    const art = artOf(rep[0] === 'lycra' ? 'suit' : 'suitLong'), pic = art ? `<img class="sd-suit-art" src="${art}" alt="" width="420" height="420" loading="lazy" decoding="async">` : icon(I.suit, 'sd-suit-ic');
    return txt ? '<div class="sd-suit">' + pic + `<b>Combinaison (repère) : ${esc(txt)}</b><small>Repère selon la température moyenne de l’eau (NOAA).</small></div>` : '';
  }
  /* Le carnet donne une saison mais aucun mois ne ressort des carnets et des moyennes climatiques à la fois. */
  function seasonsGap(s) {
    let carnet = true; // chaque fiche du catalogue a une saison de carnet (tests/spot-data-model.test.js)
    try { const g = window.OceanSpotGuide; if (g && g.ready && g.ready(s.id)) carnet = !!g.culture(s).season; } catch (e) { carnet = true; }
    return M.seasonsDisagree(window.OCEAN_SEASONS, s.id, carnet);
  }
  const CALC_NOTE = 'Calculé d’après les moyennes de plusieurs années. Ce n’est jamais une prévision.';
  const GAP_NOTE = 'Nos carnets et les moyennes climatiques ne s’accordent pas ici : renseigne-toi sur place.';
  /* Aperçu de l’ancien onglet Le spot seulement (masqué dans la fiche v2) : la faune et les Saisons écrivent leurs périodes en toutes lettres (periodText). */
  function rangeText(ranges, sep = ', ') {
    if (!ranges.length) return '';
    if (ranges.length === 1 && ranges[0][0] === 0 && ranges[0][1] === 11) return 'toute l’année';
    return ranges.map(([a, b]) => a === b ? monthName(a) : `${monthName(a)} – ${monthName(b)}`).join(sep);
  }
  /* Faune et calendrier des Saisons : la période s’écrit en toutes lettres, dans la langue de l’app (SpotDataModel.periodText). */
  const uiLang = () => (window.OB_I18N && OB_I18N.lang) || 'fr';
  const periodText = (ranges, mostly) => M.periodText(ranges, m => monthName(m), uiLang(), mostly);
  /* Maquette « saisons » du 29 nov. 2026 : un sport à la fois (pastilles au-dessus quand le spot en a plusieurs), ses
     douze mois en barres dont la hauteur et la teinte disent la qualité, le mois choisi entouré ; la légende, puis la
     période en toutes lettres. Les barres restent des boutons (data-sd-month) : toucher un mois le choisit. */
  const monthShort = m => monthName(m, 'short');
  /* Sport de vent dont le vent du spot ne se voit pas dans nos normales (SpotDataModel.WIND_SEEN : pas plus d’un jour sur
     deux venté au meilleur mois) : le modèle ne le note pas. On le garde dans la liste et on le dit, avec un renvoi vers
     la météo du jour de la fiche, plutôt que de le cacher ou de donner une saison fausse. */
  const WIND_ACTS = ['kitesurf', 'windsurf', 'wingfoil'];
  const windUnseen = (c, a) => { if (!WIND_ACTS.includes(a)) return false; const k = (M.month(c, 0) || {}).kiteMax; return k != null && k <= M.WIND_SEEN; };
  const UNSEEN_TXT = 'Vent local : nos moyennes ne le voient pas. Regarde l’onglet Conditions pour le vent du jour.';
  const UNSEEN_BTN = 'Voir les conditions du jour';
  const UNSEEN_SUB = 'moyenne du secteur, sans le vent local';
  /* Sports du calendrier (notés, ou vent non vu) et sport affiché : le même calcul pour le calendrier, la note de bas et le désaccord. */
  const calActs = (s, c) => (typeof spotSports === 'function' ? spotSports(s) : s.sports).filter(a => windUnseen(c, a) || M.yearFor(c, a, s).some(v => v != null));
  const calAct = (s, c) => { const acts = calActs(s, c), want = selAct || curAct(s); return acts.includes(want) ? want : acts[0]; };
  /* Mois du meilleur niveau que la règle « toute l’année seulement si l’année est plate » ne retient pas : barres atténuées. */
  const offSeason = (y, a) => { const t = M.topMonths(y, a), keep = new Set(t.months); return y.map((v, m) => t.level >= 1 && M.level(v) === t.level && !keep.has(m)); };
  const OFF_TXT = 'hors pleine saison', OFF_SENT = 'Hors pleine saison.';
  function calendar(s, c) {
    const acts = calActs(s, c);
    if (!acts.length) return '';
    const a = calAct(s, c), now = new Date().getMonth();
    const chip = x => `${typeof sportIcon === 'function' ? sportIcon(x) : ''}<span>${esc(sportLabel(x))}</span>`;
    const pick = acts.length > 1
      ? `<div class="sd-acts" role="group" aria-label="Choisir le sport">${acts.map(x => `<button type="button" class="sd-act" data-sd-pick="${x}" aria-pressed="${x === a}">${chip(x)}</button>`).join('')}</div>`
      : `<div class="sd-acts"><span class="sd-act is-only">${chip(a)}</span></div>`;
    /* La période affichée sous les barres = les mois de la meilleure barre, pour que le libellé et les barres disent la
       même chose (douze mois « Top » : « toute l’année »). Règle partagée avec le guide des pays : SpotDataModel.topMonths. */
    if (windUnseen(c, a)) return `<div class="sd-cal" role="group" aria-label="Calendrier des activités">${pick}
      <small class="sd-cal-when sd-unseen">${esc(UNSEEN_TXT)}</small>
      <button type="button" class="sd-unseen-btn" data-sd-conditions>${esc(UNSEEN_BTN)}</button>
    </div>`;
    const y = M.yearFor(c, a, s), b = M.topMonths(y, a), off = offSeason(y, a);
    const bars = y.map((v, m) => {
      const L = M.level(v);
      return `<button type="button" class="sd-cell sd-mbar l${L ?? 'x'}${off[m] ? ' off' : ''}${m === selMonth ? ' sel' : ''}${m === now ? ' now' : ''}" data-sd-month="${m}" data-sd-act="${a}" aria-pressed="${m === selMonth}" aria-label="${esc(monthName(m))} : ${esc(L == null ? 'donnée indisponible' : LEVEL_TXT[L])}"><i aria-hidden="true"></i><span aria-hidden="true"${NT}>${esc(monthShort(m))}</span></button>`;
    }).join('');
    const seen = new Set(y.map(v => M.level(v)));
    const legend = [3, 2, 1, 0].filter(L => L > 0 || seen.has(0)).map(L => `<span><i class="l${L}"></i>${esc(LEVEL_TXT[L])}</span>`).join('') + (off.some(Boolean) ? `<span><i class="off"></i>${esc(OFF_TXT)}</span>` : '');
    return `<div class="sd-cal" role="group" aria-label="Calendrier des activités">${pick}
      <div class="sd-year">${bars}</div>
      <div class="sd-legend" aria-hidden="true">${legend}</div>
      ${b.ranges.length ? `<small class="sd-cal-when" translate="no" data-no-i18n>${esc(periodText(b.ranges))}</small>` : '<small class="sd-cal-when">Pas de période nette</small>'}
    </div>`;
  }

  /* Fiche v2 : le mois choisi passe au style clair de la fiche. Ses relevés reprennent le composant de relevé de la fiche
     (pictogramme, libellé, chiffre, unité, sous-ligne) en version compacte ; le titre dit déjà le mois, le verdict ne le
     répète plus. Chaque morceau de texte reste dans son élément pour être traduit seul. */
  const unitParts = v => {
    try { const p = new Intl.NumberFormat(lang(), { style: 'unit', unit: 'day', unitDisplay: 'short', maximumFractionDigits: 0 }).formatToParts(v);
      const n = p.filter(x => /integer|group|decimal|fraction|minusSign/.test(x.type)).map(x => x.value).join(''), u = p.filter(x => x.type === 'unit').map(x => x.value).join('');
      if (n && u) return [n, u]; } catch (e) {}
    return [num(v), ''];
  };
  /* Petite bande peinte au pied d’une tuile du mois (maquette « saisons ») : les médaillons de la fiche quand ils montrent
     la même chose. Les autres chemins sont prévus (ILLUSTRATIONS-A-FAIRE.md) et ne sont demandés qu’une fois l’image
     déposée et ajoutée à ART_READY : sans elle, la tuile garde son pictogramme, sans bande. */
  const MONTH_ART = { sea: 'assets/fiche/eau.webp', sunh: 'assets/fiche/soleil.webp', wave: 'assets/fiche/houle.webp',
    air: 'assets/fiche/saisons/air.webp', rain: 'assets/fiche/saisons/pluie.webp', wind: 'assets/fiche/saisons/vent.webp', suit: 'assets/fiche/saisons/combinaison.webp', suitLong: 'assets/fiche/saisons/combinaison-longue.webp' };
  const ART_READY = new Set(['assets/fiche/eau.webp', 'assets/fiche/soleil.webp', 'assets/fiche/houle.webp',
    'assets/fiche/saisons/air.webp', 'assets/fiche/saisons/pluie.webp', 'assets/fiche/saisons/vent.webp', 'assets/fiche/saisons/combinaison.webp', 'assets/fiche/saisons/combinaison-longue.webp']);
  const artOf = key => (ART_READY.has(MONTH_ART[key]) ? MONTH_ART[key] : '');
  function reading(ic, label, n, unit, sub, key) {
    const art = artOf(key);
    return `<div class="fx-reading sd-reading k-${key}${art ? ' has-art' : ''}">${icon(I[ic], 'fx-ic')}<span class="fx-label">${esc(label)}</span><span class="fx-value"><span class="fx-num">${esc(n)}</span>${unit ? `<span class="fx-unit">${esc(unit)}</span>` : ''}</span><span class="fx-sub">${esc(sub)}</span>${art ? `<img class="sd-art" src="${art}" alt="" width="420" height="420" loading="lazy" decoding="async" draggable="false">` : ''}</div>`;
  }
  function monthCard(s, c) {
    const c0 = c, d = M.month(c, selMonth), act = selAct || curAct(s), sc = M.yearFor(c, act, s)[selMonth];
    /* Mois du meilleur niveau mais hors pleine saison : on le dit, un niveau plus bas, plutôt que « top » à côté d’une période qui l’exclut. */
    const isOff = sc != null && offSeason(M.yearFor(c, act, s), act)[selMonth];
    const L = isOff ? Math.max(1, M.level(sc) - 1) : M.level(sc);
    const tiles = [];
    if (d.sea != null) { const c = uConv('temp', d.sea); tiles.push(reading('water', 'Eau', num(c.v, c.d), c.unit, 'moyenne de surface', 'sea')); }
    if (d.tx != null) tiles.push(reading('temp', 'Air', `${num(uConv('temp', d.tx).v)}°`, `/ ${num(uConv('temp', d.tn).v)}°`, 'max / min du jour', 'air'));
    if (d.sun != null) tiles.push(reading('sun', 'Soleil', `≈ ${num(d.sun)}`, 'h', 'par jour, estimé', 'sunh'));
    if (d.wet != null) { const [n, u] = unitParts(d.wet); tiles.push(reading('rain', 'Pluie', n, u, `${num(d.rain)} mm dans le mois`, 'rain')); }
    /* Houle : la période à côté de la hauteur, comme dans Conditions (« m (12 s) ») ; la direction en sous-ligne. */
    if (d.waves) { const c = uConv('length', d.hs); tiles.push(reading('wave', 'Houle au large', num(c.v, c.d), `${c.unit} (${num(d.tp)} s)`, M.DIR_FROM[d.dir] ? `venue ${M.DIR_FROM[d.dir]}` : '', 'wave')); }
    if (d.wind != null) { const c = uConv('wind', d.wind); tiles.push(reading('wind', 'Vent', num(c.v, c.d), c.unit, windUnseen(c0, act) ? UNSEEN_SUB : d.kite != null ? `${num(d.kite)} % de jours ≥ ${uShow('wind', 25).replace(' ', ' ')}` : '', 'wind')); }
    /* Les tuiles qui ont leur bande peinte d’abord : chaque rangée de trois garde la même hauteur. */
    tiles.sort((x, y) => (y.includes(' has-art') ? 1 : 0) - (x.includes(' has-art') ? 1 : 0));
    /* Verdict : une pastille à elle seule (gabarit « <b>{0} : {1}</b> », traduit d’un bloc par i18n.js, ponctuation de la
       langue) ; le titre « En novembre » dit déjà le mois, le verdict ne le répète plus. Puis les raisons (verdictWhy). */
    const head = L == null ? '' : `<b>${esc(sportLabel(act))} : ${esc(LEVEL_TXT[L].toLowerCase())}</b>`;
    const why = verdictWhy(act, d);
    /* Vent non vu : la phrase « vent local » n’est écrite qu’une fois, sous le calendrier. */
    const verdict = L == null ? '' : `<p class="sd-verdict l${L}"><span class="sd-vmain">${head}</span>${why ? ' ' + why : ''}${isOff ? `${why ? '.' : ''} <span>${esc(OFF_SENT)}</span>` : ''}</p>`;
    return `<div class="sd-month" aria-live="polite">
      <div class="sd-month-head"><h4 class="fx-title fx-title-s">En ${esc(monthName(selMonth))}</h4>${monthPicker()}</div>
      ${verdict}
      <div class="fx-readings sd-readings">${tiles.join('')}</div>
      ${suitLine(act, d)}
    </div>`;
  }
  function verdictWhy(act, d) {
    const bits = [];
    if (['baignade', 'snorkeling', 'plongee'].includes(act) && d.sea != null) bits.push(`eau à ${uShow('temp', d.sea)}`);
    if (['surf', 'bodyboard'].includes(act) && d.waves) bits.push(`houle moyenne de ${uShow('length', d.hs)} au large`);
    if (['kitesurf', 'windsurf', 'wingfoil'].includes(act) && d.kite != null) bits.push(`vent soutenu ${num(d.kite)} % des jours`);
    if (['paddle', 'kayak'].includes(act) && d.wind != null) bits.push(`vent moyen de ${uShow('wind', d.wind)}`);
    if (d.sun != null && d.sun >= 8) bits.push('beaucoup de soleil');
    if (d.wet != null && d.wet >= 15) bits.push('mois pluvieux');
    /* Chaque raison dans son propre élément : i18n.js les traduit une à une (« eau à {0} °C », « mois pluvieux »…). */
    return bits.length ? `<span class="sd-why">${bits.map(b => `<span>${esc(b)}</span>`).join(', ')}</span>` : '';
  }
  function monthPicker() {
    return `<div class="sd-mpick" role="group" aria-label="Choisir le mois"><button type="button" data-sd-step="-1" aria-label="Mois précédent">‹</button><button type="button" data-sd-step="1" aria-label="Mois suivant">›</button></div>`;
  }

  /* Petits graphiques empilés, un par mesure, sur le même axe des mois (jamais deux échelles sur un graphique). */
  function charts(c) {
    const W = Math.max(280, Math.min(640, ($('#dSeasons')?.clientWidth || 340) - 8));
    const padL = 34, padR = 10, plotW = W - padL - padR, col = plotW / 12, x = m => padL + col * (m + .5);
    const panels = [];
    const a = c.air || {};
    const band = (h) => `<rect class="sd-sel" x="${padL + col * selMonth}" y="0" width="${col}" height="${h}" rx="6"/>`;
    const hits = (h) => Array.from({ length: 12 }, (_, m) => `<rect class="sd-hit" data-sd-month="${m}" x="${padL + col * m}" y="0" width="${col}" height="${h}"><title>${esc(monthName(m))}</title></rect>`).join('');
    const ticks = (lo, hi, y, fmt) => [lo, hi].map(v => `<text class="sd-tick" x="${padL - 6}" y="${y(v) + 3.5}" text-anchor="end">${esc(fmt(v))}</text><line class="sd-grid" x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}"/>`).join('');
    // 1. Températures : eau (ligne) et air (bande min-max), même unité
    if (c.sea || a.tx) {
      const H = 120, top = 14, bot = H - 10;
      const vals = [...(c.sea || []), ...(a.tx || []), ...(a.tn || [])].filter(v => v != null);
      let lo = Math.floor(Math.min(...vals) / 5) * 5, hi = Math.ceil(Math.max(...vals) / 5) * 5; if (hi - lo < 10) hi = lo + 10;
      const y = v => bot - (v - lo) / (hi - lo) * (bot - top);
      let g = band(H) + ticks(lo, hi, y, v => uConv('temp', v).v + '°');
      if (a.tx && a.tn) {
        const up = a.tx.map((v, m) => `${x(m)},${y(v)}`), dn = a.tn.map((v, m) => `${x(m)},${y(v)}`).reverse();
        g += `<polygon class="sd-airband" points="${up.concat(dn).join(' ')}"/><polyline class="sd-airline" points="${up.join(' ')}"/>`;
      }
      if (c.sea) {
        g += `<polyline class="sd-sealine" points="${c.sea.map((v, m) => `${x(m)},${y(v)}`).join(' ')}"/>`;
        g += `<circle class="sd-seadot" cx="${x(selMonth)}" cy="${y(c.sea[selMonth])}" r="4.5"/>`;
      }
      if (a.tx) g += `<circle class="sd-airdot" cx="${x(selMonth)}" cy="${y(a.tx[selMonth])}" r="4.5"/>`;
      const legend = `<span class="sd-key"><i class="k-sea"></i>Eau</span>${a.tx ? '<span class="sd-key"><i class="k-air"></i>Air (min–max)</span>' : ''}`;
      panels.push({ title: 'Températures', legend, H, g: g + hits(H) });
    }
    const bars = (key, arr, title, unit, d = 0, cls, extra = '') => {
      if (!arr || !arr.some(v => v != null)) return;
      const H = 78, top = 16, bot = H - 6, max = Math.max(...arr.filter(v => v != null), 0.0001) * 1.08;
      const bw = Math.min(18, col * .58);
      const y = v => bot - v / max * (bot - top);
      let g = band(H) + `<line class="sd-base" x1="${padL}" x2="${W - padR}" y1="${bot}" y2="${bot}"/>`;
      arr.forEach((v, m) => {
        if (v == null) return;
        const yy = y(v), h = Math.max(1.5, bot - yy), r = Math.min(4, h / 2);
        g += `<path class="sd-bar ${cls}${m === selMonth ? ' on' : ''}" d="M${x(m) - bw / 2},${bot}V${yy + r}q0,-${r} ${r},-${r}h${bw - 2 * r}q${r},0 ${r},${r}V${bot}z"/>`;
      });
      const v = arr[selMonth];
      if (v != null) g += `<text class="sd-val" x="${x(selMonth)}" y="${y(v) - 5}" text-anchor="middle">${esc(typeof unit === 'function' ? unit(v) : num(v, d) + unit)}</text>`;
      panels.push({ title: title[0], sub: title[1], H, g: g + extra + hits(H) });
    };
    /* Titre et précision dans deux éléments (plus de chaîne reliée par un point médian). */
    bars('sun', a.sun, ['Soleil', 'heures par jour (estimation)'], ' h', 0, 'b-sun');
    bars('wet', a.wet, ['Pluie', 'jours de pluie dans le mois'], days, 0, 'b-rain');
    if (c.wave) bars('hs', c.wave.hs, ['Houle au large', 'hauteur moyenne'], v => uShow('length', v), 1, 'b-wave');
    bars('wind', a.wind, ['Vent', 'vitesse moyenne'], v => uShow('wind', v), 0, 'b-wind');
    const axis = `<svg class="sd-axis" viewBox="0 0 ${W} 18" width="100%" aria-hidden="true">${Array.from({ length: 12 }, (_, m) => `<text x="${x(m)}" y="13" text-anchor="middle" class="${m === selMonth ? 'on' : ''}">${esc(monthLetter(m))}</text>`).join('')}</svg>`;
    return `<div class="sd-charts">${panels.map(p => `<figure class="sd-panel"><figcaption><b>${esc(p.title)}</b>${p.sub ? `<span class="sd-sub">${esc(p.sub)}</span>` : ''}${p.legend ? `<span class="sd-keys">${p.legend}</span>` : ''}</figcaption><svg viewBox="0 0 ${W} ${p.H}" width="100%" role="img" aria-label="${esc(p.title)}, de janvier à décembre">${p.g}</svg></figure>`).join('')}${axis}</div>`;
  }

  function rose(c) {
    const w = c.wave; if (!w || !w.rose) return '';
    const R = 46, cx = 60, cy = 60, max = Math.max(...w.rose, 1);
    const petals = w.rose.map((v, i) => {
      if (!v) return '';
      const r = 10 + (R - 10) * v / max, a0 = (i * 45 - 19) * Math.PI / 180, a1 = (i * 45 + 19) * Math.PI / 180;
      const p = (ang, rr) => `${cx + Math.sin(ang) * rr},${cy - Math.cos(ang) * rr}`;
      return `<path class="sd-petal" d="M${p(a0, 8)} L${p(a0, r)} A${r} ${r} 0 0 1 ${p(a1, r)} L${p(a1, 8)} A8 8 0 0 0 ${p(a0, 8)}Z"><title>${esc(M.DIR_FROM[i])} : ${v} %</title></path>`;
    }).join('');
    const main = w.rose.indexOf(max);
    const lbl = ['N', 'E', 'S', 'O'].map((t, i) => `<text x="${cx + Math.sin(i * Math.PI / 2) * (R + 9)}" y="${cy - Math.cos(i * Math.PI / 2) * (R + 9) + 4}" text-anchor="middle"${NT}>${t}</text>`).join('');
    return `<div class="sd-rose"><svg viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="Rose des houles : la plupart viennent ${esc(M.DIR_FROM[main])}"><circle class="sd-rose-ring" cx="60" cy="60" r="${R}"/><circle class="sd-rose-ring" cx="60" cy="60" r="${R / 2}"/>${petals}${lbl}</svg>
      <div><small>D’où vient la houle</small><b>Surtout ${esc(M.DIR_FROM[main])}</b><span>${max} % des relevés au large sur l’année, période moyenne ${num(avg(w.tp), 0)} s.</span></div></div>`;
  }
  const avg = a => { const v = (a || []).filter(x => x != null); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };

  /* Case du tableau des normales : convertie selon le réglage (l'eau garde sa décimale en °C). */
  const cell = (r, v) => { if (!r[3] || v == null) return num(v, r[2]); if (r[3] === 'temp' && uUnit('temp') === '°C') return num(v, r[2]); const c = uConv(r[3], v); return num(c.v, c.d); };
  function table(c) {
    const a = c.air || {}, w = c.wave;
    const rows = [
      [`Eau (${uUnit('temp')})`, c.sea, 1, 'temp'], [`Air max (${uUnit('temp')})`, a.tx, 0, 'temp'], [`Air min (${uUnit('temp')})`, a.tn, 0, 'temp'], ['Soleil (h/j)', a.sun, 0], ['Jours de pluie', a.wet, 0], ['Pluie (mm)', a.rain, 0],
      [`Vent (${uUnit('wind')})`, a.wind, 0, 'wind'], ['Jours ventés (%)', a.kite, 0], [`Houle (${uUnit('length')})`, w && w.hs, 1, 'length'], [`Houle forte, 1 jour sur 10 (${uUnit('length')})`, w && w.p90, 1, 'length'], ['Période (s)', w && w.tp, 0]
    ].filter(r => r[1] && r[1].some(v => v != null));
    return `<details class="sd-table"><summary>${icon(I.table)}Voir le tableau des normales</summary><div class="sd-table-scroll"><table><thead><tr><th scope="col"></th>${Array.from({ length: 12 }, (_, m) => `<th scope="col">${esc(monthName(m, 'short'))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${esc(r[0])}</th>${r[1].map(v => `<td>${esc(cell(r, v))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }

  function sources(c) {
    const a = c.air, w = c.wave, parts = [];
    if (c.sea) parts.push('température de l’eau : NOAA OISST, moyennes 1991-2020');
    if (a) parts.push(`air, pluie, vent et soleil : NASA POWER, ${a.yrs[0]}-${a.yrs[1]}`);
    if (w) parts.push(w.src === 'era5' ? `houle : ERA5 (Copernicus) via Open-Meteo, ${w.yrs[0]}-${w.yrs[1]}` : `houle : modèle WaveWatch III (NOAA, PacIOOS), ${w.yrs[0]}-${w.yrs[1]}`);
    /* Fiche v2 : une phrase par élément (traduites une à une). Le rappel « pas une prévision » est déjà en tête de l’onglet,
       il n’est plus répété ici ; la phrase sur la houle du large n’apparaît que si le spot a des normales de houle. */
    /* Chaque source dans son élément, pour être traduite seule (le séparateur suit la typographie de la langue). */
    const sep = /^fr/i.test(lang()) ? ' ; ' : '; ';
    return `<p class="sd-src"><span>Normales calculées sur plusieurs années pour le secteur du spot :</span> ${parts.map(x => `<span>${esc(x)}</span>`).join(sep)}.${a ? ' <span>Le soleil est estimé à partir du rayonnement mesuré par satellite.</span>' : ''}${w ? ' <span>La houle est celle du large : la plage peut être plus abritée ou plus exposée.</span>' : ''}</p>`;
  }

  function renderSeasons(s, c) {
    const host = $('#dSeasons'); if (!host) return;
    if (!c) { host.innerHTML = '<p class="sd-empty">Les normales climatiques de ce spot ne sont pas encore disponibles.</p>'; return; }
    const acts = typeof spotSports === 'function' ? spotSports(s) : s.sports;
    if (!selAct || !acts.includes(selAct)) selAct = curAct(s);
    /* Maquette du 29 nov. : le titre « Quand partir » est lu par les lecteurs d’écran (la barre de l’app dit « Saisons ») ;
       le désaccord carnet / moyennes reste en tête ; le rappel « moyennes de plusieurs années, jamais une prévision »
       reste visible, en note, sous la frise des mois. */
    const shown = calActs(s, c), unseenAll = shown.length > 0 && shown.every(x => windUnseen(c, x)), noBars = shown.length ? windUnseen(c, calAct(s, c)) : true;
    host.innerHTML = `<header class="sd-head"><h3 class="fx-title sr-only">Quand partir</h3>${seasonsGap(s) && !unseenAll ? `<p class="sd-gap">${GAP_NOTE}</p>` : ''}</header>
      ${calendar(s, c)}${noBars ? '' : `<p class="sd-calc">${CALC_NOTE}</p>`}${monthCard(s, c)}${charts(c)}${rose(c)}${table(c)}${sources(c)}`;
  }

  /* Aperçu dans « Le spot » et repère dans l’en-tête */
  function renderTeaser(s, c) {
    const host = teaserSlot(false);
    if (!host) return;
    const before = (text, lv) => { try { window.OceanBefore?.season(s, text, lv); } catch (e) {} };
    if (!c) { host.hidden = true; before(null); return; }
    const act = curAct(s), y = M.yearFor(c, act, s), b = M.best(y), now = new Date().getMonth();
    if (!y.some(v => v != null)) { host.hidden = true; before(null); return; }
    host.hidden = false;
    const sea = c.sea ? `<span class="sd-chip">${icon(I.temp)}Eau ${num(uConv('temp', Math.min(...c.sea)).v)}–${num(uConv('temp', Math.max(...c.sea)).v)} ${uUnit('temp')}</span>` : '';
    const lnow = M.level(y[now]);
    /* Bandeau « Avant d’y aller » : la même phrase que la puce du mois ci-dessous. */
    before(lnow != null ? `En ${monthName(now)} : ${LEVEL_TXT[lnow].toLowerCase()}` : null, lnow);
    host.innerHTML = `<button type="button" class="sd-teaser-btn" data-sd-open aria-label="Voir les saisons du spot">
      <span class="sd-teaser-tx"><small>${icon(I.cal)}Quand partir ? ${esc(sportLabel(act))}</small><b>${b.ranges.length ? esc(cap(rangeText(b.ranges))) : 'Selon les conditions du jour'}</b>
      <span class="sd-teaser-strip" aria-hidden="true">${y.map((v, m) => `<i class="l${M.level(v) ?? 'x'}${m === now ? ' now' : ''}"></i>`).join('')}</span>
      <span class="sd-teaser-meta">${lnow != null ? `<span class="sd-chip l${lnow}">En ${esc(monthName(now))} : ${esc(LEVEL_TXT[lnow].toLowerCase())}</span>` : ''}${sea}</span>
      <span class="sd-teaser-note">${CALC_NOTE}</span>${seasonsGap(s) ? `<span class="sd-teaser-note sd-gap">${GAP_NOTE}</span>` : ''}</span></button>`;
    // Repère dans l’en-tête de la fiche
    const facts = $('#dFacts');
    if (facts && c.sea) {
      facts.querySelector('.dfact-sea')?.remove();
      facts.insertAdjacentHTML('beforeend', `<span class="dfact dfact-sea">${icon(I.temp)}Eau ≈ ${uShow('temp', c.sea[now])} en ${esc(monthName(now))}</span>`);
    }
  }
  /* Seuils de vent « 10, 20, 30 km/h » : repères écrits dans l'unité choisie (5, 11, 16 kn). */
  const thresholds = () => { const a = [10, 20, 30].map(v => uConv('wind', v).v); return `${a.join(', ')} ${uUnit('wind')}`; };
  const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;

  /* ---------------- Y aller ---------------- */
  function tzOffsetMin(tz, date) {
    try {
      const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(date);
      const g = t => +p.find(x => x.type === t).value;
      return (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - date.getTime()) / 6e4;
    } catch (e) { return null; }
  }
  function hm(utcHours, offMin) {
    if (utcHours == null) return '–';
    let t = Math.round(utcHours * 60 + (offMin || 0)); t = ((t % 1440) + 1440) % 1440;
    const d = new Date(Date.UTC(2026, 0, 1, Math.floor(t / 60), t % 60));
    return new Intl.DateTimeFormat(lang(), { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(d);
  }
  function renderGo(s, acc) {
    let host = $('#dGo');
    const prep = $('#detail .dcat[data-cat="activites"]');
    if (!host && prep) { host = document.createElement('section'); host.id = 'dGo'; host.className = 'sd-go'; const guide = $('#dGuide'), after = guide && guide.closest('.field-preparation'); if (after && after.parentNode === prep) after.after(host); else prep.prepend(host); }
    if (!host) return;
    const a = acc && acc.spots[s.id];
    if (!a) { host.hidden = true; return; }
    host.hidden = false;
    const now = new Date(), off = a.tz ? tzOffsetMin(a.tz, now) : null, mine = -now.getTimezoneOffset();
    const local = a.tz ? new Intl.DateTimeFormat(lang(), { hour: '2-digit', minute: '2-digit', weekday: 'short', timeZone: a.tz }).format(now) : null;
    const diff = off == null ? null : Math.round((off - mine) / 30) / 2;
    const diffTxt = diff == null ? '' : diff === 0 ? 'même heure que toi' : `${diff > 0 ? '+' : '−'}${num(Math.abs(diff), Math.abs(diff) % 1 ? 1 : 0)} h par rapport à toi`;
    const c = (typeof COORDS !== 'undefined' && COORDS[s.id]) || s.coords;
    const st = c ? M.sunTimes(now, c.lat, c.lon) : null;
    const ci = acc.countries[a.cc] || {};
    let cur = '', lng = '';
    try { cur = (ci.cur || []).map(k => `${new Intl.DisplayNames([lang()], { type: 'currency' }).of(k)} (${k})`).join(', '); } catch (e) { cur = (ci.cur || []).join(', '); }
    try { lng = (ci.lang || []).map(k => new Intl.DisplayNames([lang()], { type: 'language' }).of(k)).join(', '); } catch (e) { lng = ''; }
    /* Y aller (maquette du 29 nov. 2026) : une ligne par aéroport, pictogramme d’avion, nom et distance ; la ligne entière
       ouvre la recherche de vols vers ce code. Code et mention « international » restent sous le nom, en petit. */
    const plane = '<svg class="sd-go-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>';
    const chev = '<svg class="sd-go-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    const ap = (a.ap || []).slice(0, 3).map((p, i) => `<li class="${i === 0 ? 'first' : ''}"><a class="sd-go-row" href="https://www.google.com/travel/flights?q=${encodeURIComponent('Flights to ' + p[0])}" target="_blank" rel="noopener noreferrer">${plane}<span class="sd-ap"><span class="sr-only">Chercher un vol vers</span> <b${NT}>${esc(p[1])}</b><small><span${NT}>${esc(p[0])}</span>${p[4] ? ', <span>international</span>' : ''}</small></span><span class="sd-km">${num(p[3])} km</span>${chev}</a></li>`).join('');
    host.innerHTML = `<h3 class="fx-title">Y aller</h3>
      ${ap ? `<ul class="sd-airports sd-go-list" aria-label="Aéroports les plus proches">${ap}</ul>` : ''}
      <p class="sd-src fx-note">Distances à vol d’oiseau depuis le secteur du spot. Aéroports avec vols réguliers : OurAirports (domaine public). Vérifie les liaisons et les formalités d’entrée avant de réserver.</p>
      <div class="sd-facts">
        ${local ? `<div>${icon(I.clock)}<small>Heure locale</small><b>${esc(local)}</b><span>${esc(diffTxt)}</span></div>` : ''}
        ${st ? `<div>${icon(I.sun)}<small>Soleil aujourd’hui</small><b>${esc(hm(st.rise, off))} – ${esc(hm(st.set, off))}</b><span>${num((st.set - st.rise), 1)} h de jour</span></div>` : ''}
        ${cur ? `<div>${icon(I.coin)}<small>Monnaie</small><b>${esc(cur)}</b></div>` : ''}
        ${lng ? `<div>${icon(I.talk)}<small>Langue</small><b>${esc(lng)}</b>${ci.tel ? `<span${NT}>${esc(ci.tel)}</span>` : ''}</div>` : ''}
      </div>`;
  }

  /* ---------------- Observé ici (faune) ---------------- */
  const IUCN = { CR: 'En danger critique', EN: 'En danger', VU: 'Vulnérable', NT: 'Quasi menacée' };
  function spName(t) {
    if (isFr()) return t.fr || t.en || t.sci;
    const l = window.OB_I18N && OB_I18N.lang;
    return (t.n && t.n[l]) || t.en || t.sci;
  }
  /* Nature, mois choisi dans la frise « Mois par mois » (renderWild) : par défaut le mois en cours. */
  let wildMonth = new Date().getMonth(), wildLast = null, wildSpot = null;
  function renderWild(s, W) {
    const host = wildSlot(false);
    if (s && s.id !== wildSpot) { wildSpot = s.id; wildMonth = new Date().getMonth(); }
    if (!host) return;
    const w = W && W.spots[s.id];
    // Les relevés sont côtiers : ni lac, ni rivière, ni cénote. Sans bloc, le repli « Pour identifier… » de l’onglet reste visible.
    if (!M.marineSpot(s) || !w || !w.sp || w.sp.length < 3) { host.hidden = true; wildOn(false); wildLast = null; return; }
    host.hidden = false; wildOn(true);
    const T = W.taxa;
    const list = w.sp.map(r => ({ t: T[r[0]], id: r[0], c: r[1], h: r[2] })).filter(o => o.t);
    const shown = list.filter(o => o.t.p).slice(0, 12);
    const flags = list.filter(o => o.h && o.h.some(v => v > 0)).slice(0, 3);
    const c = (typeof COORDS !== 'undefined' && COORDS[s.id]) || s.coords;
    const more = `https://www.inaturalist.org/observations?lat=${c.lat}&lng=${c.lon}&radius=${w.r}&quality_grade=research&subview=grid`;
    // Les noms et crédits des relevés arrivent parfois déjà encodés (« Jan Ebr &amp; Ivana Ebrová ») : on décode avant d’échapper, sinon le « & » s’affiche en toutes lettres.
    const txt = v => esc(M.decodeEntities(v));
    /* Une ligne sous le nom (maquette « nature » du 29 nov.) : la période où l’espèce a surtout été photographiée autour du
       spot, seulement quand les relevés mensuels sont assez nombreux pour le dire ; sinon rien. Crédit de la photo sur l’image. */
    const when = o => {
      if (!Array.isArray(o.h) || !o.h.some(v => v > 0) || M.fewObs(o.c)) return '';
      const max = Math.max(...o.h, 1), peak = o.h.indexOf(max);
      const rng = M.ranges(o.h.map((v, m) => v / max >= .5 ? m : -1).filter(m => m >= 0));
      return periodText(rng.length ? rng : [[peak, peak]], true);
    };
    const card = (o, i) => {
      const st = IUCN[o.t.i], line = when(o);
      const seen = Array.isArray(o.h) && o.h.some(v => v > 0) ? o.h.map(v => (v > 0 ? 1 : 0)).join('') : '';
      return `<li class="sd-sp nx-sp${i >= 4 ? ' nx-extra' : ''}"${seen ? ` data-wild-seen="${seen}"` : ''}><figure><img src="${esc(o.t.p[0])}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">${st ? `<span class="sd-iucn i-${o.t.i}">${esc(st)}</span>` : ''}${o.t.p[1] ? `<span class="sd-credit"${NT}>${txt(o.t.p[1])}</span>` : ''}</figure>
        <b${isFr() ? '' : NT}>${txt(spName(o.t))}</b>${line ? `<small translate="no" data-no-i18n>${esc(line)}</small>` : ''}<i class="sr-only"${NT}>${txt(o.t.s)}</i></li>`;
    };
    const flagRow = o => {
      const max = Math.max(...o.h, 1), peak = o.h.indexOf(max);
      const months = o.h.map(v => v / max >= .5 ? 1 : 0), rng = M.ranges(months.map((v, m) => v ? m : -1).filter(m => m >= 0));
      // Sous 8 relevés, « surtout en juillet » ne repose que sur quelques photos : on le dit sous la ligne. La mention vient en dernier pour ne pas décaler les {n} des gabarits traduits au-dessus.
      const fewTxt = o.c > 1 ? `${num(o.c)} observations seulement` : `${num(o.c)} observation seulement`;
      const few = M.fewObs(o.c) ? `<small class="sd-few">${fewTxt}</small>` : '';
      return `<li class="sd-flag"><span class="sd-flag-name"><b${isFr() ? '' : NT}>${txt(spName(o.t))}</b><small translate="no" data-no-i18n>${esc(periodText(rng.length ? rng : [[peak, peak]], true))}</small></span>
        <span class="sd-spark" role="img" aria-label="Observations par mois, pic en ${esc(monthName(peak))}">${o.h.map((v, m) => `<i style="height:${Math.max(6, Math.round(100 * v / max))}%" class="${m === peak ? 'pk' : ''}"></i>`).join('')}</span>${few}</li>`;
    };
    /* Nature (maquette du 29 nov. 2026) : « Qui vit ici », les espèces photographiées autour du spot en grille de cartes
       (photo, nom, période quand elle est sûre), quatre d’abord, les autres d’un toucher. Les chiffres, « Quand les voir ? »
       et la frise des mois sont un toucher plus bas (« Mois par mois et chiffres », replis.js). */
    const rest = shown.length - 4;
    host.classList.remove('nx-open');
    host.innerHTML = `<h3 class="fx-title">Qui vit ici</h3><p class="fx-text nx-intro">Des espèces photographiées et identifiées par des plongeurs, nageurs et naturalistes autour du spot.</p>
      <ul class="sd-species nx-grid">${shown.map(card).join('')}</ul>
      ${rest > 0 ? `<button type="button" class="fx-more nx-all">${rest > 1 ? `Voir les ${num(rest)} autres espèces` : 'Voir l’autre espèce'}</button>` : ''}
      <div class="sd-stats nx-stats"><div class="nx-stat"><b class="fx-num">${num(w.n)}</b><small class="fx-note">espèces aquatiques observées à moins de ${num(w.r)} km</small></div>${w.o ? `<div class="nx-stat"><b class="fx-num">${num(w.o)}</b><small class="fx-note">espèces marines recensées par les scientifiques (OBIS)</small></div>` : ''}</div>
      ${flags.length ? `<div class="sd-flags nx-when"><h4 class="fx-title fx-title-s">Quand les voir ?</h4><ul>${flags.map(flagRow).join('')}</ul></div>` : ''}
      ${wildMonths(list)}
      <a class="sd-link fx-more" href="${esc(more)}" target="_blank" rel="noopener noreferrer">Toutes les observations sur iNaturalist</a>
      <p class="sd-src fx-note">Observations « niveau recherche » d’iNaturalist (identifications confirmées par la communauté) et Ocean Biodiversity Information System. Ce qu’on y a vu, pas une promesse de rencontre : la faune bouge avec la saison et la météo. Photos sous licence libre, crédits sur chaque image.</p>`;
    paintWildMonth();
  }

  /* Frise des douze mois (20 nov.) : toucher un mois met en avant, dans la bande de photos, les espèces photographiées
     ce mois-là autour du spot (relevés iNaturalist par mois, o.h). Seules les espèces qui ont des relevés mensuels sont
     comptées ; les autres restent telles quelles. Rien d’inventé : un mois sans relevé le dit. */
  function wildMonths(list) {
    const withH = list.filter(o => Array.isArray(o.h) && o.h.length === 12 && o.h.some(v => v > 0));
    wildLast = withH;
    if (withH.length < 2) return '';
    /* Hauteur d’une barre : la part des relevés de chaque espèce tombée ce mois-là, additionnée (une espèce très photographiée
       ne cache pas les autres) ; le texte, lui, compte les espèces. */
    const score = m => withH.reduce((t, o) => t + o.h[m] / Math.max(1, ...o.h), 0), max = Math.max(0.01, ...Array.from({ length: 12 }, (_, m) => score(m)));
    const now = new Date().getMonth();
    const cells = Array.from({ length: 12 }, (_, m) => `<button type="button" class="nx-m${m === now ? ' now' : ''}" data-wild-month="${m}" aria-pressed="${m === wildMonth}" aria-label="${esc(monthName(m))}"><i style="height:${Math.round(12 + 88 * score(m) / max)}%"></i><span aria-hidden="true">${esc(monthLetter(m))}</span></button>`).join('');
    return `<div class="nx-months"><h4 class="fx-title fx-title-s">Mois par mois</h4><div class="nx-mrow" role="group" aria-label="Choisis un mois">${cells}</div><p class="nx-mtx" aria-live="polite"></p></div>`;
  }
  function paintWildMonth() {
    const host = $('#dWild'); if (!host || !wildLast) return;
    const m = wildMonth, n = wildLast.filter(o => o.h[m] > 0).length;
    host.querySelectorAll('[data-wild-month]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.wildMonth === m)));
    const tx = host.querySelector('.nx-mtx');
    if (tx) tx.textContent = n ? (n > 1 ? `En ${monthName(m)}, ${num(n)} de ces espèces ont été photographiées autour du spot.` : `En ${monthName(m)}, une de ces espèces a été photographiée autour du spot.`)
      : `En ${monthName(m)}, aucune de ces espèces n’a été photographiée autour du spot.`;
    host.querySelectorAll('.sd-species>.sd-sp').forEach(li => {
      const seen = li.dataset.wildSeen; li.classList.toggle('is-seen', !!seen && seen[m] === '1'); li.classList.toggle('is-off', !!seen && seen[m] !== '1');
    });
  }

  /* ---------------- Interactions ---------------- */
  document.addEventListener('click', e => {
    const wm = e.target.closest('#dWild [data-wild-month]');
    if (wm) { wildMonth = +wm.dataset.wildMonth; $('#dWild')?.classList.add('nx-open'); paintWildMonth(); return; }
    const all = e.target.closest('#dWild .nx-all');
    if (all) { all.closest('#dWild').classList.add('nx-open'); all.hidden = true; return; }
    const pk = e.target.closest('[data-sd-pick]');
    if (pk && $('#dSeasons')?.contains(pk)) { if (pk.dataset.sdPick !== selAct) { selAct = pk.dataset.sdPick; refresh(false, true); } return; }
    const m = e.target.closest('[data-sd-month]');
    if (m && $('#dSeasons')?.contains(m)) { selMonth = +m.dataset.sdMonth; if (m.dataset.sdAct) selAct = m.dataset.sdAct; refresh(); return; }
    const st = e.target.closest('[data-sd-step]');
    if (st) { selMonth = (selMonth + (+st.dataset.sdStep) + 12) % 12; refresh(); return; }
    if (e.target.closest('[data-sd-conditions]')) { typeof showDetailCat === 'function' && showDetailCat('meteo'); return; }
    if (e.target.closest('[data-sd-open]')) { typeof showDetailCat === 'function' && showDetailCat('saisons'); }
  });
  /* Sur ordinateur, survoler une colonne choisit le mois. */
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const m = e.target.closest?.('.sd-hit');
    if (m && +m.dataset.sdMonth !== selMonth) { selMonth = +m.dataset.sdMonth; refresh(true); }
  });
  function refresh(keepFocus, sportChanged) {
    if (!cur || !window.OCEAN_CLIMATE) return;
    const c = OCEAN_CLIMATE.spots[cur.id];
    const host = $('#dSeasons'); if (!host || !c) return;
    const open = host.querySelector('.sd-table')?.open;
    /* Autre sport : sa frise remplace la précédente, le focus reste sur la pastille touchée. */
    if (sportChanged) { host.querySelector('.sd-cal')?.replaceWith(htmlNode(calendar(cur, c))); host.querySelector(`[data-sd-pick="${selAct}"]`)?.focus({ preventScroll: true }); }
    host.querySelector('.sd-month')?.replaceWith(htmlNode(monthCard(cur, c)));
    host.querySelector('.sd-charts')?.replaceWith(htmlNode(charts(c)));
    host.querySelectorAll('.sd-cell').forEach(b => { const on = +b.dataset.sdMonth === selMonth && b.dataset.sdAct === (selAct || curAct(cur)); b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); });
    if (open) host.querySelector('.sd-table').open = true;
    void keepFocus;
  }
  const htmlNode = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => refresh(true), 200); });

  function update(s) {
    cur = s; selMonth = new Date().getMonth(); selAct = null;
    const go = $('#dGo'); if (go) go.hidden = true;
    /* Courants de baïne (Sécurité) et lecture des conditions (Conditions) : pages cachées à l’ouverture (detailLater). */
    const pages = () => { if (cur !== s) return; try { renderRip(s); } catch (e) {} try { renderCoach(); } catch (e) {} };
    if (window.OceanDetailLater) window.OceanDetailLater.add('risques', pages); else pages();
    // « Quand partir ? » et « Observé ici » gardent leur place le temps du chargement, puis se replient s’il n’y a rien à montrer.
    const marine = M.marineSpot(s);
    teaserSlot(true); wildOn(false);
    if (marine) wildSlot(true); else { const w = $('#dWild'); if (w) w.hidden = true; }
    const host = $('#dSeasons'); if (host) host.innerHTML = '<p class="sd-empty">Chargement des normales…</p>';
    /* La page Saisons (cachée à l’ouverture) se construit au repos (app.js, detailLater) ; l’aperçu et le repère « Eau »
       du haut de fiche, eux, tout de suite. */
    forSpot('climate', s).then(C => { if (cur !== s) return; climFor = s; const c = C.spots[s.id];
      const seasons = () => { if (cur === s && climFor === s) renderSeasons(s, c); };
      if (window.OceanDetailLater) window.OceanDetailLater.add('saisons', seasons); else seasons();
      renderTeaser(s, c);
      /* Écart à la normale et lecture des conditions : page Conditions (detailLater). */
      const normals = () => { if (cur !== s) return; if (lastLive && lastLive.s === s) live(s, lastLive.l); else renderCoach(); };
      if (window.OceanDetailLater) window.OceanDetailLater.add('normales', normals); else normals(); })
      .catch(() => { const t = $('#dSeasonTeaser'); if (t) t.hidden = true; try { if (cur === s) window.OceanBefore?.season(s, null); } catch (e) {} if (host) host.innerHTML = '<p class="sd-empty">Normales indisponibles hors connexion.</p>'; });
    forSpot('access', s).then(A => { if (cur === s) renderGo(s, A); }).catch(() => {});
    if (marine) forSpot('wild', s).then(W => { if (cur === s) renderWild(s, W); }).catch(() => { if (cur === s) { const w = $('#dWild'); if (w) w.hidden = true; } });
  }
  /* Conditions du moment comparées à la normale du mois (onglet Conditions). */
  let lastLive = null;
  function live(s, l) {
    lastLive = { s, l };
    try { renderCoach(); } catch (e) {}
    const C = window.OCEAN_CLIMATE;
    let host = $('#sdVsNormal');
    const w = $('#dWeather');
    if (!host && w) { host = document.createElement('div'); host.id = 'sdVsNormal'; host.className = 'sd-vs'; w.after(host); }
    if (!host) return;
    const c = C && C.spots[s.id], m = new Date().getMonth();
    const parse = v => { const x = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
    const t = parse(l && l.temp), h = parse(l && l.swell), rows = [];
    /* Fiche v2 : le même écart, en sous-ligne courte des relevés « Eau » et « Houle » de l’onglet Conditions (spot-before.js). */
    const short = { sea: '', swell: '' };
    if (c && c.sea && t != null) {
      const d = Math.round((t - c.sea[m]) * 10) / 10;
      short.sea = Math.abs(d) < 1 ? 'Proche de la normale du mois' : d > 0 ? `${uDelta(d)} au-dessus de la normale` : `${uDelta(d)} sous la normale`;
      rows.push([I.temp, `Eau ${uShow('temp', t)}`, Math.abs(d) < 1 ? `proche de la normale de ${monthName(m)} (${uShow('temp', c.sea[m])})` : `${d > 0 ? '+' : '−'}${uDelta(d)} par rapport à la normale de ${monthName(m)} (${uShow('temp', c.sea[m])})`, d >= 1 ? 'up' : d <= -1 ? 'down' : '']);
    }
    if (c && c.wave && h != null) {
      const n = c.wave.hs[m], r = n ? h / n : 1;
      short.swell = r > 1.35 ? 'Plus forte que d’habitude' : r < 0.65 ? 'Plus calme que d’habitude' : 'Dans la moyenne du mois';
      rows.push([I.wave, `Houle ${uShow('length', h)}`, r > 1.35 ? `plus forte que d’habitude en ${monthName(m)} (moyenne ${uShow('length', n)})` : r < 0.65 ? `plus calme que d’habitude en ${monthName(m)} (moyenne ${uShow('length', n)})` : `dans la moyenne de ${monthName(m)} (${uShow('length', n)})`, r > 1.35 ? 'up' : r < 0.65 ? 'down' : '']);
    }
    try { window.OceanBefore?.normal(s, short); } catch (e) {}
    host.hidden = !rows.length;
    host.innerHTML = rows.length ? `<p class="sd-vs-title">Aujourd’hui, comparé à la normale</p>${rows.map(r => `<div class="sd-vs-row ${r[3]}">${icon(r[0])}<span><b>${esc(r[1])}</b><small>${esc(r[2])}</small></span></div>`).join('')}` : '';
  }


  /* ---------------- « Lire les conditions » (onglet Conditions) ----------------
     Lecture des conditions du moment à hauteur du niveau choisi dans Réglages > « Mon sport et mon niveau » (chosenLevel, copié dans oceanbuddy_v1).
     Sans niveau : les trois niveaux, repliés sauf le premier. Plongée : texte existant, rien ici. */
  const myLevel = () => {
    try { if (typeof chosenLevel !== 'undefined' && chosenLevel) return chosenLevel; } catch (e) {}
    try { const d = JSON.parse(localStorage.getItem('oceanbuddy_v1') || 'null'); return (d && d.level) || null; } catch (e) { return null; }
  };
  /* La mention « texte du carnet » dans son élément : accolée à une phrase du catalogue sans traduction, elle restait
     en français elle aussi (13 déc. 2026). */
  const COACH_NOTE = ' (texte du carnet Ocean Buddy, non vérifié)';
  const coachText = t => { t = String(t); return t.endsWith(COACH_NOTE) ? `<span>${esc(t.slice(0, -COACH_NOTE.length))}</span> <span>${esc(COACH_NOTE.trim())}</span>` : esc(t); };
  const coachLine = ln => Array.isArray(ln) ? `<li><b>${esc(ln[0])}</b> ${ln.slice(1).map(esc).join(' ')}</li>` : `<li>${coachText(ln)}</li>`;
  const coachSources = src => Array.isArray(src) ? src.filter(x => x && /^https:\/\//.test(x.u)).map(x => `<a class="sd-coach-note sd-coach-src" style="display:block;margin-top:3px;text-decoration:underline;text-underline-offset:2px;overflow-wrap:anywhere" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">Source : ${esc(x.l)}, consultée le ${esc(String(x.d || '').split('-').reverse().join('/'))}</a>`).join('') : '';
  const coachBlocks = blocks => blocks.map(b => `<div class="sd-coach-block"><h5>${esc(b.h)}</h5><ul>${b.lines.map(coachLine).join('')}</ul>${coachSources(b.src)}</div>`).join('');
  function coachHost() {
    let host = $('#sdCoach');
    if (host) return host;
    const anchor = $('#sdVsNormal') || $('#dWeather');
    if (!anchor) return null;
    host = document.createElement('section'); host.id = 'sdCoach'; host.className = 'sd-coach';
    anchor.after(host);
    return host;
  }
  function renderCoach() {
    const s = cur; if (!s) return;
    const host = coachHost(); if (!host) return;
    const act = curAct(s);
    const inland = typeof isInland === 'function' ? isInland(s) : ['lake', 'inland'].includes(s.waterType);
    const l = lastLive && lastLive.s === s ? lastLive.l : null;
    const parsed = M.parseLive(l);
    const suitTxt = M.SUIT_ACTS.includes(act) && parsed.tempC != null ? SUIT_TXT[M.wetsuit(parsed.tempC).join(',')] : null;
    const m = new Date().getMonth();
    const r = M.coach({ act, inland, level: myLevel(), spot: s, live: l, clim: window.OCEAN_CLIMATE ? OCEAN_CLIMATE.spots[s.id] : null, m, monthName: monthName(m), fmt: num, suit: suitTxt, units: { wind: v => uShow('wind', v), length: v => uShow('length', v), temp: v => uShow('temp', v), thr: () => thresholds() } });
    if (!r) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    const sport = sportLabel(act);
    let body;
    if (r.levels.length === 1) {
      body = coachBlocks(r.levels[0].blocks);
    } else {
      const pick = r.selected ? r.levels.find(x => x.id === r.selected) : null;
      const rest = r.levels.filter(x => x !== pick);
      const more = rest.map((x, i) => `<details class="sd-coach-more"${!pick && i === 0 ? ' open' : ''}><summary><span>${pick ? 'Voir aussi' : 'Niveau'}</span> : <span>${esc(x.title)}</span></summary>${coachBlocks(x.blocks)}</details>`).join('');
      body = (pick ? `<h4 class="sd-coach-level">${esc(pick.title)}</h4>${r.warn ? `<p class="sd-coach-warn">${esc(r.warn)}</p>` : ''}${coachBlocks(pick.blocks)}` : '<p class="sd-coach-pick">Choisis ton niveau dans Réglages, « Mon sport et mon niveau » : tu verras seulement ce qui te concerne.</p>') + more;
    }
    host.innerHTML = `<p class="sd-vs-title">Lire les conditions : ${esc(sport)}</p>${body}<p class="sd-coach-note">Repères pour apprendre à lire la mer, pas des consignes du lieu. Sur place, suis le poste de secours, le balisage et les drapeaux.</p>`;
  }
  document.addEventListener('ocean:level', () => { try { renderCoach(); } catch (e) {} });
  /* Réglage « Unités » changé : normales, phrases, comparaison du jour et « Lire les conditions » sont redessinés sur place. */
  document.addEventListener('ocean:units', () => { try { if (cur) { const open = $('#dSeasons .sd-table')?.open, c = window.OCEAN_CLIMATE && OCEAN_CLIMATE.spots[cur.id]; if (c) { renderSeasons(cur, c); renderTeaser(cur, c); if (open) $('#dSeasons .sd-table').open = true; } if (lastLive && lastLive.s === cur) live(lastLive.s, lastLive.l); renderCoach(); } } catch (e) {} });

  /* ---------------- Courants : les repérer, en sortir (onglet Conditions, JAMAIS replié) ----------------
     Règle du fondateur : la sécurité n’est jamais repliée. Les deux blocs du modèle (M.ripSafety) sont posés juste après
     « Dangers & vigilance » (bloc de #dDangers, panneau data-cat="securite" affiché avec Conditions), hors de
     « Lire les conditions ». Spot de mer avec surf ou bodyboard, quel que soit le niveau ou le sport choisi. Texte fixe :
     posé une fois (puis traduit sur place), seulement montré ou caché d’un spot à l’autre. */
  const RIP_PICTO = { 'rip-spot': 'spirale', 'rip-out': 'surveillance' };
  function ripHost() {
    let host = $('#sdRip');
    if (host) return host;
    const box = $('#dDangers')?.closest('.block');
    if (!box) return null;
    host = document.createElement('section'); host.id = 'sdRip'; host.classList.add('block', 'sd-rip'); host.hidden = true;
    box.after(host);
    return host;
  }
  /* Étapes : un titre de quelques mots toujours affiché ; le détail suit d’un toucher (.is-detail, replis.js). « Si tu es
     emporté » est une suite d’actions, donc numérotée ; les signes d’un courant ne le sont pas. */
  /* Maquette « sécurité » du 29 nov. : « Si tu es emporté » en schémas numérotés, un petit dessin en trait par étape
     (ripSafety, même ordre : reste calme, garde ta planche, lève un bras et appelle, sors par le côté). */
  const WATER = '<path d="M3 31c4.6 0 4.6-2.6 9.2-2.6s4.6 2.6 9.2 2.6 4.6-2.6 9.2-2.6 4.6 2.6 9.2 2.6 4.6-2.6 9.2-2.6 4.6 2.6 9.2 2.6"/>';
  const RIP_ART = [
    WATER + '<circle cx="32" cy="20" r="4.6"/><path d="M24.5 30.5c1.2-3.6 4.2-5 7.5-5s6.3 1.4 7.5 5"/>',
    WATER + '<rect x="9" y="24" width="45" height="5.5" rx="2.75"/><circle cx="45" cy="17.5" r="3.8"/><path d="M41.5 21.5 20 22.5M36 22l-5.5-6.5"/>',
    WATER + '<circle cx="27" cy="21" r="4.6"/><path d="M20 30.5c1-3.2 3.8-4.6 7-4.6 2.2 0 4 .6 5.3 1.8M31 24.5 37 9.5"/><path d="M41.5 9.5a6 6 0 0 1 0 7.5M45 6.5a10.5 10.5 0 0 1 0 13.5"/>',
    '<path d="M3 40h58"/><path d="M14 36V12" stroke-dasharray="3 3.5"/><path d="m10.5 15.5 3.5-4 3.5 4"/><path d="M20 15h21"/><path d="m37.5 11.5 4 3.5-4 3.5"/><path d="m45 18 6.5 15"/><path d="m47.2 31.8 4.3 1.8 1.4-4.5"/>'
  ];
  const ripArt = i => (RIP_ART[i] ? `<svg class="sx-step-art" viewBox="0 0 64 42" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${RIP_ART[i]}</svg>` : '');
  function ripSteps(b) {
    const ordered = b.id === 'rip-out', tag = ordered ? 'ol' : 'ul';
    const step = (ln, i) => { const [lead, more] = Array.isArray(ln) ? ln : [ln, ''];
      return `<li class="sx-step">${ordered ? `<span class="sx-step-n" aria-hidden="true">${i + 1}</span>${ripArt(i)}` : '<span class="sx-step-dot" aria-hidden="true"></span>'}<span class="sx-step-tx"><b>${esc(lead)}</b>${more ? `<span class="sx-step-more">${esc(more)}</span>` : ''}</span></li>`; };
    return `<${tag} class="sx-steps">${b.lines.map(step).join('')}</${tag}>`;
  }
  function renderRip(s) {
    const host = ripHost(); if (!host) return;
    const sports = typeof spotSports === 'function' ? spotSports(s) : (s.sports || []);
    const inland = typeof isInland === 'function' ? isInland(s) : ['lake', 'inland'].includes(s.waterType);
    const blocks = M.ripSafety(sports, inland);
    if (!blocks) { host.hidden = true; return; }
    const key = blocks.map(b => b.id).join(' ');
    if (host.dataset.rip !== key) {
      host.innerHTML = blocks.map(b => `<div class="sd-rip-part" data-rip="${b.id}"><h4 id="sdRip-${b.id}"><svg class="oi uic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><image href="assets/pictos/pictos/${RIP_PICTO[b.id] || 'vigilance'}.webp" x="0" y="0" width="24" height="24" preserveAspectRatio="xMidYMid meet"/></svg> ${esc(b.h)}</h4>${ripSteps(b)}<button type="button" class="fx-more sx-steps-more" data-fx-reveal=".sd-rip-part">Lire le détail</button>${coachSources(b.src)}</div>`).join('');
      host.dataset.rip = key;
      host.setAttribute('aria-labelledby', blocks.map(b => 'sdRip-' + b.id).join(' '));
    }
    host.hidden = false;
  }

  /* Changement d’activité sur la fiche : le calendrier suit. */
  /* climFor : le spot dont les normales sont arrivées (la globale peut exister sans le lot du spot ouvert). */
  function sport() { try { renderCoach(); } catch (e) {} if (!cur || climFor !== cur || !window.OCEAN_CLIMATE) return; selAct = null; const c = OCEAN_CLIMATE.spots[cur.id]; renderSeasons(cur, c); renderTeaser(cur, c); }

  window.OceanSpotData = { load, update, sport, live, monthName, rangeText, lots };
})();
