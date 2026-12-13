/* Catégories de spots, ou « envies » (13 décembre 2026, demande du fondateur : « les catégories de spots »).
   Six ambiances qui existaient déjà dans l’accueil (home-feed.js, COLLECTIONS) et que l’accueil actuel ne montrait
   plus : lagons, vagues de légende, plongées, l’été au frais, pour débuter, îles du bout du monde.

   - Une seule définition pour toute l’app : home-feed.js lit SpotCollectionsModel.LIST (tuiles de l’accueil), app.js
     lit OceanCollections.test (exploreSpots) : une catégorie choisie filtre la liste et la planète d’Explorer, comme
     le sport, le niveau ou « Quand ? » (la vue « Pays », un annuaire, ne filtre rien).
   - Aucun classement : une catégorie est un tri par nature du lieu, jamais « les meilleurs spots ».
   - Les règles lisent les textes français du catalogue (SPOTS n’est pas traduit en place : la traduction se fait à
     l’affichage), donc elles valent dans toutes les langues.
   - La catégorie choisie n’est pas enregistrée : elle vaut pour la visite en cours, et sa tuile dans l’en-tête
     d’Explorer la retire d’un toucher. */

/* ---------- Règles pures (testées dans Node : tests/spot-collections.test.js) ---------- */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SpotCollectionsModel = api;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  'use strict';
  const text = s => `${s.name} ${s.desc || ''} ${s.anecdote || ''}`.toLowerCase();
  const has = (s, ...ids) => (s.sports || []).some(a => ids.includes(a));
  /* ctx.lat(s) : latitude du spot en degrés ; ctx.danger(s) : points de danger calculés (1 à 4), ou rien. */
  const LIST = [
    { id: 'lagons', title: 'Lagons et eaux turquoise', short: 'Lagons', sub: 'Masque, tuba et une eau d’une clarté folle.',
      picto: 'assets/pictos/pictos/corail.webp', cover: 'whitehaven', keys: ['lagon', 'lagoon', 'laguna', 'turquoise', 'turquesa'],
      test: s => has(s, 'snorkeling', 'baignade', 'plongee') && /lagon|turquoise|cristal|transparen|atoll|translucide/.test(text(s)) },
    { id: 'legendes', title: 'Vagues de légende', short: 'Légendes', sub: 'Les spots qui ont écrit l’histoire du surf.',
      picto: 'assets/pictos/pictos/trophee.webp', cover: 'teahupoo', keys: ['legende', 'legend', 'leyenda', 'mythique', 'mitico', 'celebre', 'famous', 'famoso'],
      test: s => has(s, 'surf') && (s.level === 'expert' || /mythique|l[ée]gend|championnat|wsl|classe mondiale|c[ée]l[èe]bre|tube/.test(text(s))) },
    { id: 'plongees', title: 'Plongées inoubliables', short: 'Plongées', sub: 'Épaves, raies manta, tortues et tombants.',
      picto: 'assets/pictos/pictos/tortue.webp', cover: 'bluecorner', keys: ['plongee', 'plonger', 'dive', 'diving', 'scuba', 'buceo', 'bucear', 'inmersion', 'epave', 'wreck', 'pecio', 'manta'],
      test: s => has(s, 'plongee') && /[ée]pave|manta|requin|tortue|tombant|baleine|dauphin|m[ée]rou|raie/.test(text(s)) },
    { id: 'nord', title: 'L’été au frais', short: 'Au frais', sub: 'Fjords, falaises et eau vive : la tendance des « coolcations ».',
      picto: 'assets/pictos/pictos/neige.webp', cover: 'unstad', keys: ['frais', 'froid', 'fjord', 'fiordo', 'cold', 'frio', 'fresco', 'arctique', 'arctic', 'artico'],
      test: (s, ctx) => { const l = ctx && ctx.lat ? ctx.lat(s) : 0; return l >= 51 || l <= -44; } },
    { id: 'debut', title: 'Pour débuter en douceur', short: 'Débuter', sub: 'Des conditions accueillantes pour te lancer.',
      picto: 'assets/pictos/pictos/conditions_ok.webp', cover: 'rondinara', keys: ['debut', 'debuter', 'debutant', 'beginner', 'principiante', 'empezar', 'apprendre', 'learn', 'aprender', 'facile', 'easy', 'facil'],
      /* Jauge de danger calculée (app.js) : un spot à 3 ou 4 points ne se recommande pas pour débuter. */
      test: (s, ctx) => s.level === 'debutant' && has(s, 'surf', 'paddle', 'baignade', 'snorkeling', 'kayak') && !((ctx && ctx.danger ? ctx.danger(s) : 0) >= 3) },
    { id: 'iles', title: 'Îles du bout du monde', short: 'Îles', sub: 'Loin, très loin… et tellement beau.',
      picto: 'assets/pictos/guide/g-ile.webp', cover: 'tikehau', keys: ['ile', 'island', 'isla', 'atoll', 'atolon', 'archipel', 'archipelago', 'archipielago'],
      test: s => ['oc', 'as', 'af', 'sa'].includes(s.world) && /\b[îi]le|atoll|archipel/.test(text(s)) }
  ];
  const byId = id => LIST.find(c => c.id === id) || null;
  /* Un identifiant inconnu ne filtre rien (jamais une liste vide par erreur). */
  const match = (id, s, ctx) => { const c = byId(id); return !c || !!c.test(s, ctx); };
  const count = (id, spots, ctx) => { const c = byId(id); return c ? spots.filter(s => c.test(s, ctx)).length : spots.length; };
  /* Recherche d’Explorer : taper « lagon », « dive » ou « isla » propose la catégorie. Les mots-clés (keys) sont écrits
     sans accent, en français, en anglais et en espagnol ; seul le premier mot tapé compte, à partir de trois lettres,
     comme début d’un mot-clé ou comme son pluriel (« lag », « lagons », « islas » ; pas « Lagos » ni « Coolangatta »). */
  const plain = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const suggest = q => {
    const w = plain(q).split(/\s+/)[0] || '';
    if (w.length < 3) return null;
    const c = LIST.find(c => c.keys.some(k => k.startsWith(w) || w === k + 's' || w === k + 'es'));
    return c ? c.id : null;
  };
  return { LIST, byId, match, count, text, has, plain, suggest };
});

/* ---------- Dans l’app : la catégorie choisie ---------- */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const M = window.SpotCollectionsModel;
  let current = null;
  const ctx = {
    lat: s => { const c = (typeof COORDS !== 'undefined' && COORDS[s.id]) || s.coords || {}; return c.lat ?? 0; },
    danger: s => window.dangerGauge?.(s)?.n
  };
  const paint = () => { try { if (typeof renderSpots === 'function') renderSpots(); if (typeof renderMap === 'function') renderMap(true); } catch (_) {} };
  /* Les spots d’une catégorie pour le sport en cours, sans les autres filtres d’Explorer : le nombre écrit sur la
     tuile de l’accueil est celui de la liste qui s’ouvre (open() remet ces autres filtres à zéro). */
  function spots(id) {
    if (typeof exploreSpots !== 'function') return [];
    return exploreSpots('all', { world: 'all', country: null, search: '', favorite: false, collection: id, plan: false });
  }
  function set(id) {
    const next = id && M.byId(id) ? id : null;
    if (next === current) return;
    window.OceanNavigation?.begin();
    current = next; paint();
  }
  /* Depuis l’accueil : Explorer sur le monde entier, avec cette seule catégorie (et le sport choisi), dans la vue que
     la personne utilise (la planète par défaut, ou la liste si elle l’a choisie). */
  function open(id) {
    if (!M.byId(id)) return;
    current = id;
    try {
      currentFilter = 'all'; currentSearch = ''; favOnly = false; nearMode = false;
      const s = document.getElementById('spotSearch'); if (s) s.value = '';
      document.getElementById('favChip')?.classList.remove('active'); document.getElementById('nearBtn')?.classList.remove('on');
      if (typeof syncFilterChips === 'function') syncFilterChips();
      if (window.OceanPlan?.active?.()) window.OceanPlan.set(null);
      if (typeof go === 'function') go('spots');
      if (typeof openWorld === 'function') openWorld('all');
      /* La vue « Pays » est un annuaire sans filtre : on y perdrait la catégorie de vue. Explorer remet la vue choisie
         au sélecteur juste après go() (microtâche, explore-list.js) : on passe donc après lui, par son propre bouton
         « Liste », qui devient la vue choisie. */
      setTimeout(() => {
        const sp = document.getElementById('spots');
        if (current && sp?.classList.contains('countries-mode')) sp.querySelector('[data-exl-view="list"]')?.click();
      }, 0);
    } catch (_) { paint(); }
  }
  window.OceanCollections = {
    LIST: M.LIST,
    get id() { return current; },
    active: () => !!current,
    current: () => M.byId(current),
    test: (id, s) => M.match(id, s, ctx),
    ok: s => !current || M.match(current, s, ctx),
    spots, set, open,
    clear() { current = null; }
  };
})();
