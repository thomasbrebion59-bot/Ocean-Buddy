/* Lot 0b : ce qui est gardé d’office pour le hors ligne (DIRECTION.md § 7.11, critère 13★).
   - Au cœur (ocean:fav, ajout) : la fiche (ses fichiers de données), ses photos EN PLEINE QUALITÉ et la story partielle.
   - À l’ajout dans un voyage daté (ocean:voyage) : la même chose pour chaque étape. cache-trip.js (lot G) s’appuie sur
     OceanCacheSpot.garderVoyage ; tant qu’il n’existe pas, ce fichier garde lui-même les voyages datés.
   - À l’ouverture d’une leçon (ocean:lecon-ouverte, ou un toucher sur [data-lecon]) : toutes ses étapes (son illustration ;
     le texte et le lecteur sont déjà dans l’app).
   - Un favori retiré libère ses images (sauf celles qu’un autre spot ou un voyage daté garde : clé « voyage:<id> »).
   Règles : rien avant ocean:home-ready (AGENTS.md) ; en Wi-Fi tout de suite, en données mobiles au repos et sous un
   plafond (« environ 150 Mo ») ; la qualité n’est JAMAIS réduite : on limite le nombre de spots, pas les images.
   Le cache « ob-gardes-v1 » est lu par sw.js quand le réseau manque ; il survit aux nouvelles versions de l’app. Une image
   n’entre dans le manifeste ob_images_cache_v1 (OBKit.images, lu de façon synchrone par home-feed.js) qu’une fois
   réellement en cache. Dans l’app native (sans service worker), les fichiers locaux sont embarqués : ils sont notés
   gardés sans téléchargement. Les fonctions de calcul sont pures (tests/mode-avion.test.mjs). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root && root.document) root.OceanCacheSpot = api.demarrer(root);
})(typeof window !== 'undefined' ? window : globalThis, () => {
  'use strict';
  const CACHE = 'ob-gardes-v1';
  /* Fichiers de données que la fiche et la story lisent à l’ouverture (sans leur ?v= : sw.js les retrouve hors ligne
     en ignorant la version). Les données traduites suivent la langue de l’app. */
  const DONNEES = ['assets/data/spot-climate.js', 'assets/data/spot-climate-lite.js', 'assets/data/spot-access.js', 'assets/data/spot-wildlife.js',
    'assets/data/spot-guides.js', 'assets/data/spot-extras.js', 'assets/data/culture-zones.js', 'data/seasons.json', 'assets/voyage/viewpoints.json'];
  const LOCALISEES = ['assets/data/spot-guides.', 'assets/data/culture-zones.'];
  const MO_PAR_SPOT = 6;          /* estimation prudente : 4 à 6 photos pleine qualité et la story partielle */
  const PLAFOND_MO = 150;         /* données mobiles : réglable dans Réglages > Hors ligne (lot H, clé ob_hors_ligne_plafond_mo) */

  const vrai = v => typeof v === 'string' && v.trim() !== '';
  const uniques = list => [...new Set(list.filter(vrai))];

  function donnees(lang) {
    const l = lang === 'en' || lang === 'es' ? lang : '';
    return uniques(DONNEES.concat(l ? LOCALISEES.map(b => b + l + '.js') : []));
  }
  /* photos : la liste ordonnée d’OceanPhotos.list(id), ou la photo du catalogue. Pleine qualité (src) ET vignette. */
  function urlsSpot(spot, env) {
    env = env || {};
    if (!spot || !vrai(spot.id)) return { images: [], donnees: [] };
    const photos = (Array.isArray(env.photos) ? env.photos : []).concat(spot.photo ? [spot.photo] : []);
    const images = [];
    photos.slice(0, 8).forEach(p => { if (p && typeof p === 'object') { images.push(p.src, p.thumb); } else images.push(p); });
    if (vrai(env.illustration)) images.push(env.illustration);
    return { images: uniques(images), donnees: donnees(env.lang) };
  }
  /* Une leçon : son illustration et les médias de ses étapes (le texte et le lecteur sont dans l’app). */
  function urlsLecon(lecon) {
    if (!lecon || !vrai(lecon.id)) return [];
    const out = [];
    if (lecon.illustration && vrai(lecon.illustration.url)) out.push(lecon.illustration.url);
    (Array.isArray(lecon.etapes) ? lecon.etapes : []).forEach(e => { if (e && e.media && vrai(e.media.url)) out.push(e.media.url); });
    return uniques(out);
  }
  /* Un voyage est « daté » s’il a un départ ou une étape datée ; les voyages archivés ou supprimés ne sont pas gardés. */
  function voyageDate(v) { return !!v && !v.archived && !v.deleted && (vrai(v.start) || (Array.isArray(v.steps) && v.steps.some(s => s && vrai(s.date)))); }
  function spotsVoyage(v) { return voyageDate(v) ? uniques((v.steps || []).map(s => s && s.spotId)) : []; }
  /* Plafond en nombre de spots (jamais en qualité). Wi-Fi : le plafond est large ; données mobiles : ~150 Mo. */
  /* Clés du manifeste : un favori sous son identifiant (comme avant ce correctif), une étape de voyage daté sous
     « voyage:<id> », une leçon sous « lecon:<id> ». Retirer le cœur n'ôte que la clé du favori : les photos d'un spot
     encore dans un voyage daté restent gardées. spotsGardes compte les spots distincts (pour le plafond). */
  function cleGarde(id, raison) { return raison === 'voyage' ? 'voyage:' + id : id; }
  function spotsGardes(gardes) {
    return uniques(Object.keys(gardes || {}).filter(k => !k.startsWith('lecon:')).map(k => k.startsWith('voyage:') ? k.slice(7) : k));
  }
  function plafondSpots(reseau, plafondMo) {
    const mo = Number(plafondMo) > 0 ? Number(plafondMo) : PLAFOND_MO;
    return reseau === 'mobile' ? Math.max(1, Math.floor(mo / MO_PAR_SPOT)) : Math.max(1, Math.floor(Math.max(mo, 600) / MO_PAR_SPOT));
  }
  /* Type de réseau d’après navigator.connection : 'wifi', 'mobile' (cellulaire ou économie de données) ou 'inconnu'. */
  function typeReseau(nav) {
    const c = nav && nav.connection;
    if (!c) return 'inconnu';
    if (c.saveData || c.type === 'cellular') return 'mobile';
    if (c.type === 'wifi' || c.type === 'ethernet') return 'wifi';
    return 'inconnu';
  }
  const local = u => !/^[a-z][a-z0-9+.-]*:/i.test(u) && !u.startsWith('//');

  /* Garde réellement des URL dans le cache (navigateur). Rend la liste de celles qui y sont. rafraichir : retélécharge
     même ce qui est déjà gardé (fichiers de données, sans ?v= : sinon le secours hors ligne resterait figé au premier
     enregistrement) ; en cas d'échec, l'ancienne copie reste. */
  async function mettreEnCache(W, urls, rafraichir) {
    if (!W.caches || !W.fetch) return [];
    const cache = await W.caches.open(CACHE), ok = [];
    for (const u of urls) {
      try {
        const deja = await cache.match(u);
        if (deja && !rafraichir) { ok.push(u); continue; }
        if (deja) ok.push(u);
        const res = await W.fetch(u, local(u) ? { cache: 'no-cache' } : { mode: 'no-cors' });
        if (res && (res.ok || res.type === 'opaque')) { await cache.put(u, res); if (!ok.includes(u)) ok.push(u); }
      } catch (e) { /* hors ligne ou refusé : on réessaiera au prochain passage */ }
    }
    return ok;
  }

  function demarrer(W) {
    const D = W.document;
    const natif = () => !!(W.Capacitor && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform());
    const avecSw = () => !!(W.navigator && W.navigator.serviceWorker && W.navigator.serviceWorker.controller) && !!W.caches;
    const lang = () => (W.OB_I18N && W.OB_I18N.lang) || 'fr';
    const spots = () => { try { return typeof SPOTS !== 'undefined' ? SPOTS : (W.SPOTS || []); } catch (e) { return W.SPOTS || []; } };
    const spotDe = id => spots().find(s => s && s.id === id) || null;
    const photosDe = id => { try { return W.OceanPhotos && W.OceanPhotos.list ? W.OceanPhotos.list(id) : []; } catch (e) { return []; } };
    const plafondMo = () => { try { return +W.localStorage.getItem('ob_hors_ligne_plafond_mo') || PLAFOND_MO; } catch (e) { return PLAFOND_MO; } };
    let pret = false;
    const donneesFraiches = new Set();
    const attente = [];
    let chaine = Promise.resolve();

    /* Une tâche à la fois, jamais pendant le démarrage. En données mobiles : au repos. */
    function plus(fn) {
      if (!pret) { attente.push(fn); return; }
      const lancer = () => { chaine = chaine.then(fn).catch(() => {}); };
      if (typeOf() === 'mobile' && W.requestIdleCallback) W.requestIdleCallback(lancer, { timeout: 8000 });
      else lancer();
    }
    const typeOf = () => typeReseau(W.navigator);

    async function garder(id, raison) {
      const s = spotDe(id);
      if (!s) return [];
      const gardes = W.OBKit && W.OBKit.images ? W.OBKit.images.spots() : {};
      const deja = spotsGardes(gardes);
      if (!deja.includes(id) && deja.length >= plafondSpots(typeOf(), plafondMo())) return [];
      const u = urlsSpot(s, { photos: photosDe(id), lang: lang() });
      let ok;
      if (natif() || !avecSw()) ok = natif() ? u.images.filter(local) : [];
      else {
        /* Données : rafraîchies une fois par session et par langue (elles n'ont pas de ?v= ici). */
        const l = lang(), frais = !donneesFraiches.has(l);
        await mettreEnCache(W, u.donnees, frais); donneesFraiches.add(l);
        ok = await mettreEnCache(W, u.images);
      }
      if (ok.length && W.OBKit && W.OBKit.images) W.OBKit.images.noter(ok, cleGarde(id, raison));
      if (raison && ok.length) try { D.dispatchEvent(new W.CustomEvent('ocean:garde', { detail: { id, images: ok.length, raison } })); } catch (e) { /* rien */ }
      return ok;
    }
    async function oublier(id) {
      const libres = W.OBKit && W.OBKit.images ? W.OBKit.images.oublier(id) : [];
      if (!libres.length || !W.caches) return libres;
      try { const c = await W.caches.open(CACHE); for (const u of libres) await c.delete(u); } catch (e) { /* rien */ }
      return libres;
    }
    async function garderLecon(lecon) {
      const urls = urlsLecon(lecon);
      if (!urls.length) return [];
      const ok = natif() ? urls.filter(local) : avecSw() ? await mettreEnCache(W, urls) : [];
      if (ok.length && W.OBKit && W.OBKit.images) W.OBKit.images.noter(ok, 'lecon:' + lecon.id);
      return ok;
    }
    async function garderVoyage(v) { const out = []; for (const id of spotsVoyage(v)) out.push(...await garder(id, 'voyage')); return out; }
    function voyagesDates() { try { return W.OceanTrips && W.OceanTrips.list ? W.OceanTrips.list().filter(voyageDate) : []; } catch (e) { return []; } }

    D.addEventListener('ocean:fav', e => {
      const d = e.detail || {};
      if (!vrai(d.id)) return;
      plus(() => (d.favori ? garder(d.id, 'favori') : oublier(d.id)));
    });
    D.addEventListener('ocean:voyage', () => {
      if (W.OceanCacheTrip) return; /* cache-trip.js (lot G) a pris la main */
      plus(async () => { for (const v of voyagesDates()) await garderVoyage(v); });
    });
    const lecon = id => { try { return W.LeconsModel && W.LeconsModel.lecon ? W.LeconsModel.lecon(id) : null; } catch (e) { return null; } };
    D.addEventListener('ocean:lecon-ouverte', e => { const l = lecon(e.detail && e.detail.id); if (l) plus(() => garderLecon(l)); });
    D.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('[data-lecon]'); const l = b && lecon(b.getAttribute('data-lecon')); if (l) plus(() => garderLecon(l)); }, true);
    W.addEventListener('online', () => plus(rattraper));

    /* Rattrapage au repos : les favoris enregistrés avant ce lot, puis les voyages datés, dans la limite du plafond. */
    async function rattraper() {
      if (typeOf() === 'mobile') return;
      let favs = [];
      try { favs = W.OceanApp && W.OceanApp.favs ? W.OceanApp.favs() : []; } catch (e) { favs = []; }
      const gardes = W.OBKit && W.OBKit.images ? W.OBKit.images.spots() : {};
      for (const id of favs) if (!gardes[id]) await garder(id, 'favori');
      if (!W.OceanCacheTrip) for (const v of voyagesDates()) await garderVoyage(v);
    }
    function lever() {
      if (pret) return;
      pret = true;
      attente.splice(0).forEach(plus);
      const repos = W.requestIdleCallback || (f => W.setTimeout(f, 3000));
      repos(() => plus(rattraper), { timeout: 15000 });
    }
    /* Rien avant l’accueil prêt (AGENTS.md). */
    if (W.OceanBoot && W.OceanBoot.lifted) lever();
    else { D.addEventListener('ocean:home-ready', lever, { once: true }); W.addEventListener('ocean:home-ready', lever, { once: true }); }

    return { CACHE, garder, oublier, garderLecon, garderVoyage, urlsSpot, urlsLecon, spotsVoyage, rattraper };
  }

  return { CACHE, DONNEES, MO_PAR_SPOT, PLAFOND_MO, donnees, urlsSpot, urlsLecon, voyageDate, spotsVoyage, cleGarde, spotsGardes, plafondSpots, typeReseau, mettreEnCache, demarrer };
});
