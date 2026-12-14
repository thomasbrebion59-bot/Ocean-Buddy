/* « Autour d’ici » (13 décembre 2026) : les spots voisins, en bas de l’onglet « Le coin » d’une fiche.
   Avant, une fiche était un cul-de-sac : on lisait, puis Retour. Ici, les spots les plus proches, avec leur distance à
   vol d’oiseau ; un toucher ouvre leur fiche (le bouton Retour ramène à celle d’où l’on vient : navigation.js).

   - Aucun classement : l’ordre est celui de la distance, rien d’autre.
   - Un sport choisi (barre d’activité) : seulement les voisins où il se pratique, s’il y en a au moins deux.
   - Spot isolé (moins de deux voisins dans le rayon) : les autres spots du même pays, toujours avec leur distance,
     sous un autre titre (« Dans le même pays ») ; rien du tout s’il n’y en a pas deux non plus.
   - Les distances restent en kilomètres, comme partout dans l’app (aéroports de « Y aller »).

   « Dans le même esprit », juste dessous : des spots de la même catégorie (spot-collections.js : lagons, vagues de
   légende, plongées…) ailleurs dans le monde. Un par pays d’abord, dans un ordre qui change chaque jour : une
   sélection qui tourne, jamais un classement. « Tout voir » ouvre Explorer sur la catégorie. */

/* ---------- Règles pures (testées dans Node : tests/spot-around.test.js) ---------- */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SpotAroundModel = api;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  'use strict';
  const RADIUS = 300, MAX = 8, MIN = 2, R = 6371, RAD = Math.PI / 180;
  const ok = c => !!c && Number.isFinite(c.lat) && Number.isFinite(c.lon);
  /* Distance du grand cercle, en kilomètres. */
  function km(a, b) {
    const dLa = (b.lat - a.lat) * RAD, dLo = (b.lon - a.lon) * RAD;
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  /* around(spot, spots, { coords(s), sports(s), sport, radius, max }) -> { kind, sport, list: [{ s, km }] }
     kind : 'near' (voisins dans le rayon), 'country' (repli : même pays) ou null (rien à montrer).
     sport : le sport qui a servi de filtre, ou null. */
  function around(spot, spots, o) {
    const opt = o || {}, coords = opt.coords || (s => s.coords), sportsOf = opt.sports || (s => s.sports || []);
    const radius = opt.radius || RADIUS, max = opt.max || MAX, none = { kind: null, sport: null, list: [] };
    const at = spot && coords(spot);
    if (!ok(at)) return none;
    const all = [];
    for (const s of spots || []) {
      if (!s || s.id === spot.id || s.custom) continue;
      const c = coords(s);
      if (ok(c)) all.push({ s, km: km(at, c) });
    }
    all.sort((a, b) => a.km - b.km || String(a.s.id).localeCompare(String(b.s.id)));
    const sport = opt.sport || null, plays = x => sportsOf(x.s).includes(sport);
    const pick = list => {
      if (sport) { const mine = list.filter(plays); if (mine.length >= MIN) return { sport, list: mine }; }
      return { sport: null, list };
    };
    const near = pick(all.filter(x => x.km <= radius));
    if (near.list.length >= MIN) return { kind: 'near', sport: near.sport, list: near.list.slice(0, max) };
    const country = spot.country ? pick(all.filter(x => x.s.country === spot.country)) : { sport: null, list: [] };
    if (country.list.length >= MIN) return { kind: 'country', sport: country.sport, list: country.list.slice(0, max) };
    return none;
  }
  /* ---------- « Dans le même esprit » ----------
     Une fiche peut appartenir à plusieurs catégories : la plus parlante d’abord, « pour débuter » (la plus large) en
     dernier. */
  const PRIORITY = ['legendes', 'plongees', 'lagons', 'iles', 'nord', 'debut'], ALIKE_MIN = 3;
  /* Empreinte stable d’un texte (FNV-1a, 32 bits) : sert à mélanger sans hasard, pareil toute la journée. */
  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  /* alike(spot, spots, { match(id, s), sports(s), sport, seed, exclude, max }) -> { id, list: [spot] } ou null
     match : appartenance à une catégorie ; exclude : identifiants déjà montrés (les voisins) ; seed : le jour.
     Un sport choisi : la catégorie ne compte que ses spots pour ce sport (comme la tuile de l’accueil et Explorer). */
  function alike(spot, spots, o) {
    const opt = o || {}, match = opt.match, sportsOf = opt.sports || (s => s.sports || []);
    if (!spot || spot.custom || typeof match !== 'function') return null;
    const sport = opt.sport || null, max = opt.max || MAX, skip = opt.exclude || new Set(), seed = String(opt.seed || '');
    for (const id of PRIORITY) {
      if (!match(id, spot)) continue;
      const pool = (spots || []).filter(s => s && s.id !== spot.id && !s.custom && !skip.has(s.id) && match(id, s) && (!sport || sportsOf(s).includes(sport)));
      if (pool.length < ALIKE_MIN) continue;
      /* Les spots qui ont une vraie photo passent devant (opt.photo) : une rangée d’envies sans image ne donne pas
         envie. Ce n’est pas un classement : dans chaque groupe, l’ordre reste celui du mélange du jour. */
      const shown = typeof opt.photo === 'function' ? opt.photo : () => true;
      const mixed = pool.map(s => ({ s, k: hash(`${seed}|${spot.id}|${s.id}`), p: shown(s) ? 0 : 1 })).sort((a, b) => a.p - b.p || a.k - b.k || String(a.s.id).localeCompare(String(b.s.id))).map(x => x.s);
      const list = [], seen = new Set(), later = [];
      for (const s of mixed) { if (s.country && seen.has(s.country)) later.push(s); else { seen.add(s.country); list.push(s); } }
      /* Un second spot d’un pays déjà montré, avec photo, vaut mieux qu’un pays nouveau sans photo. */
      const order = list.concat(later).map((s, i) => ({ s, i, p: shown(s) ? 0 : 1 })).sort((a, b) => a.p - b.p || a.i - b.i).map(x => x.s);
      return { id, list: order.slice(0, max) };
    }
    return null;
  }
  /* « 800 m », « 3,4 km », « 42 km », « 1 250 km » : fmt(nombre, décimales) écrit le nombre dans la langue. */
  function label(d, fmt) {
    const f = fmt || ((n, dec) => n.toFixed(dec));
    if (d < 1) return `${f(Math.max(100, Math.round(d * 10) * 100), 0)} m`;
    return `${f(d < 10 ? Math.round(d * 10) / 10 : Math.round(d), d < 10 && Math.round(d * 10) % 10 ? 1 : 0)} km`;
  }
  return { RADIUS, MAX, MIN, PRIORITY, ALIKE_MIN, km, around, alike, hash, label };
});

/* ---------- Dans l’app : le bloc de la fiche ---------- */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const M = window.SpotAroundModel;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* Nombre écrit dans la langue de l’app (i18n.js : « 3,4 » en français, « 3.4 » en anglais). */
  const fmt = (n, dec) => (typeof obNum === 'function' ? obNum(n, dec) : n.toFixed(dec));
  const coords = s => (typeof COORDS !== 'undefined' && COORDS[s.id]) || s.coords || null;
  const sportsOf = s => (typeof spotSports === 'function' ? spotSports(s) : s.sports || []);
  const shortName = s => (window.SpotName ? window.SpotName.short(s.name) : s.name);
  const sportName = id => String((typeof SPORTMAP !== 'undefined' && SPORTMAP[id]?.label) || '').replace(/\s*\(.*\)/, '');

  /* Le pays n’est écrit que s’il change (voisin de l’autre côté d’une frontière). */
  const SIZES = ' sizes="170px"';
  function card(x, i, here) {
    const s = x.s, id = s.id, far = x.km == null, abroad = s.country && (far || (here && s.country !== here)) ? s.country : '';
    const photo = typeof spotPhotoUrl === 'function' ? spotPhotoUrl(id, 480) : null;
    /* spotPhotoSrcset rend l’attribut entier (« srcset=… », déjà échappé) : la miniature de 640 px suffit à 3x. */
    const srcset = photo && typeof spotPhotoSrcset === 'function' ? spotPhotoSrcset(id) : '', set = srcset ? srcset + SIZES : '';
    const art = photo ? '' : (typeof spotIllustration === 'function' ? spotIllustration(id) : '');
    const img = photo
      ? `<img class="sa-ph" src="${esc(photo)}"${set} alt="" loading="lazy" decoding="async">`
      : `<img class="sa-ph sa-art" src="${esc(art)}" alt="" loading="lazy" decoding="async">`;
    const acts = sportsOf(s).slice(0, 4).map(a => `<i class="sa-act" title="${esc(sportName(a))}">${typeof sportIcon === 'function' ? sportIcon(a) : ''}</i>`).join('');
    return `<li style="--i:${i}"><button type="button" class="sa-card" data-around-spot="${esc(id)}">
      ${img}${far ? '' : `<span class="sa-km" translate="no" data-no-i18n>${esc(M.label(x.km, fmt))}</span>`}
      <span class="sa-tx"><b translate="no" data-no-i18n>${esc(shortName(s))}</b>${abroad ? `<small>${esc(abroad)}</small>` : ''}<span class="sa-acts" aria-hidden="true">${acts}</span></span>
    </button></li>`;
  }

  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  function section(id, page) {
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('section'); el.id = id; el.className = 'sa'; el.setAttribute('aria-labelledby', id + 'T'); }
    if (el.parentNode !== page) page.append(el);
    return el;
  }
  function update(spot) {
    const page = document.querySelector('#detail .dcat[data-cat="infos"]');
    const drop = id => document.getElementById(id)?.remove();
    if (!page || !spot || spot.custom || typeof SPOTS === 'undefined') { drop('spotAround'); drop('spotAlike'); return; }
    const sport = typeof activeSport !== 'undefined' ? activeSport : null;
    /* 1. Les voisins. */
    const r = M.around(spot, SPOTS, { coords, sports: sportsOf, sport });
    if (r.kind) {
      const el = section('spotAround', page);
      el.dataset.kind = r.kind;
      const title = r.kind === 'near' ? 'Autour d’ici' : 'Dans le même pays';
      el.innerHTML = `<h3 class="fx-title" id="spotAroundT">${title}</h3>
      <p class="sa-sub">Du plus proche au plus loin, à vol d’oiseau.</p>
      <ul class="sa-rail">${r.list.map((x, i) => card(x, i, spot.country)).join('')}</ul>`;
    } else drop('spotAround');
    /* 2. La même catégorie, ailleurs : jamais un spot déjà montré parmi les voisins. */
    const OC = window.OceanCollections;
    const a = OC ? M.alike(spot, SPOTS, { match: (id, s) => OC.test(id, s), sports: sportsOf, sport, seed: dayKey(), exclude: new Set(r.list.map(x => x.s.id)), photo: s => typeof spotPhotoUrl !== 'function' || !!spotPhotoUrl(s.id, 480) }) : null;
    const coll = a && OC.LIST.find(c => c.id === a.id);
    if (coll) {
      const el = section('spotAlike', page);
      el.dataset.collection = coll.id;
      el.innerHTML = `<h3 class="fx-title" id="spotAlikeT">Dans le même esprit</h3>
      <p class="sa-sub">${esc(coll.title)}</p>
      <ul class="sa-rail">${a.list.map((s, i) => card({ s }, i, spot.country)).join('')}</ul>
      <button type="button" class="fx-more sa-all" data-around-coll="${esc(coll.id)}">Tout voir</button>`;
    } else drop('spotAlike');
  }

  document.addEventListener('click', e => {
    const all = e.target.closest('[data-around-coll]');
    if (all) { window.OceanCollections?.open(all.dataset.aroundColl); return; }
    const b = e.target.closest('[data-around-spot]');
    if (!b || typeof openSpot !== 'function') return;
    openSpot(b.dataset.aroundSpot);
    /* La fiche voisine se lit depuis le haut. */
    const w = document.getElementById('screenWrap'); if (w) w.scrollTop = 0;
  });
  /* Sport changé pendant que la fiche est ouverte : les voisins suivent. */
  document.addEventListener('ocean:sport', () => {
    if (document.body.dataset.screen !== 'detail' || typeof currentSpot === 'undefined' || typeof SPOTS === 'undefined') return;
    const s = SPOTS.find(x => x.id === currentSpot); if (s) update(s);
  });

  window.OceanAround = { update };
})();
