/* DÉMO LOCALE SEULEMENT : faux serveur « Ils y étaient » pour vérifier l'écran sur un poste de développement.
   - Chargé par spot-retours.js UNIQUEMENT sur http://localhost ou http://127.0.0.1 avec le paramètre ?retours=demo ;
     jamais déclaré dans index.html, donc jamais copié dans le site (scripts/build-static.cjs) ni dans l'app
     (scripts/build-mobile.cjs) : il n'est jamais servi en production.
   - Tout ce qui suit est INVENTÉ pour la démonstration (pseudos suffixés « _demo », retours, photos prises dans le
     catalogue de l'app). Aucun de ces retours n'existe ; aucun ne doit être recopié dans le code livré.
   Forme des réponses : celle du contrat server/ob-api/RETOURS-CONTRAT.md. */
(() => {
  'use strict';
  const DAY = 864e5, now = Date.now();
  const jour = (k) => new Date(now - k * DAY).toISOString().slice(0, 10);
  const h = (i) => (i.toString(16) + 'a1b2c3d4e5f6a7b8c9d0').slice(0, 20).padEnd(20, '0');
  const rid = (i) => 'r_demo' + String(i).padStart(12, '0');
  const pid = (i) => 'p_demo' + String(i).padStart(12, '0');
  const PHOTOS = { [pid(1)]: 'assets/spots/anglet-cover.webp', [pid(2)]: 'assets/spots/biarritz-cover.webp' };
  const A = [
    { h: h(1), pseudo: 'lea_demo', niveau: 'intermediaire', fondateur: true },
    { h: h(2), pseudo: null, niveau: 'expert', fondateur: false },
    { h: h(3), pseudo: 'marco_demo', niveau: 'expert', fondateur: false },
    { h: h(4), pseudo: null, niveau: 'debutant', fondateur: false },
    { h: h(5), pseudo: 'ines_demo', niveau: 'debutant', fondateur: true }
  ];
  const R = (i, a, k, moment, choix, note, ressenti, points, alertes, conseil, photos, mercis, cree) =>
    ({ id: rid(i), spot: 'hossegor', auteur: A[a], date: jour(k), moment, activite: 'surf', choix, note, ressenti, points, alertes, conseil,
      photos: (photos || []).map((p) => ({ id: p, url: '/api/v1/retours/photo?id=' + p })), mercis, cree: now - (cree ?? k) * DAY });
  const HOSSEGOR = [
    R(1, 0, 0, 'matin', { taille: 'epaule', vent: 'leger', eau: 'fraiche', combi: '4/3', foule: 'monde', courant: 'leger' }, 4, 'cordes', ['vagues_propres', 'plusieurs_pics'], ['courant_fort'], 'Parking nord gratuit avant 9 h, la droite tient mieux à marée montante.', [pid(1)], 6, 0.2),
    R(2, 1, 0, 'matin', { taille: 'tete', vent: 'aucun', eau: 'fraiche', combi: '4/3', foule: 'bonde', courant: 'fort' }, 5, 'cordes', ['longues_vagues'], ['baine', 'foule_tendue'], null, [], 2, 0.4),
    R(3, 3, 1, 'midi', { taille: 'epaule', vent: 'moyen', eau: 'fraiche', foule: 'monde', courant: 'fort' }, 2, 'trop', [], ['courant_fort', 'baine'], null, [], 9),
    R(4, 2, 3, 'soir', { taille: 'tete', vent: 'leger', eau: 'fraiche', combi: '4/3', foule: 'monde' }, 4, 'cordes', ['vagues_propres'], [], 'Ça ferme vite sur le banc du milieu, reste au nord.', [pid(2)], 3),
    R(5, 4, 6, 'matin', { taille: 'taille', vent: 'leger', eau: 'fraiche', combi: '4/3', foule: 'quelques', courant: 'leger' }, 3, 'limite', ['ambiance'], ['courant_fort'], null, [], 1),
    R(6, 1, 9, 'matin', { taille: 'plus', vent: 'aucun', eau: 'froide', combi: '5/4', foule: 'monde', courant: 'fort' }, 5, 'cordes', ['longues_vagues', 'vagues_propres'], ['rochers'], null, [], 0),
    R(7, 3, 14, 'midi', { taille: 'taille', vent: 'moyen', eau: 'fraiche', foule: 'monde' }, 2, 'trop', [], ['baine'], null, [], 4),
    R(8, 0, 20, 'soir', { taille: 'epaule', vent: 'leger', eau: 'fraiche', combi: '4/3', foule: 'monde' }, 4, 'limite', ['plusieurs_pics'], [], null, [], 0)
  ];
  const compte = (l, k, vals) => Object.fromEntries(vals.map((v) => [v, l.filter((r) => r.choix[k] === v).length]));
  function synthese(l) {
    const n = l.length, NIV = ['debutant', 'intermediaire', 'expert'];
    const ressenti = Object.fromEntries(NIV.map((v) => [v, { cordes: 0, limite: 0, trop: 0 }]));
    l.forEach((r) => ressenti[r.auteur.niveau][r.ressenti]++);
    const cnt = (key) => { const m = new Map(); l.forEach((r) => r[key].forEach((x) => m.set(x, (m.get(x) || 0) + 1))); return [...m].map(([id, k]) => ({ id, n: k })).sort((a, b) => b.n - a.n); };
    const frais = l.filter((r) => r.cree >= now - DAY);
    return {
      retours: n, auteurs: new Set(l.map((r) => r.auteur.h)).size, fenetre: '12m', note: n >= 5 ? Math.round(l.reduce((s, r) => s + r.note, 0) / n * 10) / 10 : null, noteMin: 5,
      ressenti, foule: compte(l, 'foule', ['personne', 'quelques', 'monde', 'bonde']), taille: compte(l, 'taille', ['plat', 'genou', 'taille', 'epaule', 'tete', 'plus']),
      vent: compte(l, 'vent', ['aucun', 'leger', 'moyen', 'fort']), eau: compte(l, 'eau', ['chaude', 'bonne', 'fraiche', 'froide']),
      visibilite: {}, surface: {}, courant: compte(l, 'courant', ['aucun', 'leger', 'fort']),
      combi: { mois: new Date(now).getMonth() + 1, valeur: '4/3', n: 5, base: 'mois' },
      alertes: cnt('alertes'), points: cnt('points'),
      securite: { alerte: 'courant_fort', n: 3, jours: 30, verifie: false },
      jour: frais.length ? { n: frais.length, taille: 'tete', foule: 'bonde', alerte: 'baine' } : null
    };
  }
  const VIDE = { retours: 0, auteurs: 0, fenetre: '12m', note: null, noteMin: 5, ressenti: {}, foule: {}, taille: {}, vent: {}, eau: {}, visibilite: {}, surface: {}, courant: {}, combi: null, alertes: [], points: [], securite: null, jour: null };
  const pub = (r) => { const { cree, ...x } = r; return x; };
  const PROFILS = {
    lea_demo: { pseudo: 'lea_demo', activites: ['surf', 'paddle'], niveau: 'intermediaire', fondateur: true, membreDepuis: '2026-12', retours: 7, mercis: 21,
      spots: [{ id: 'hossegor', n: 3, dernier: jour(0) }, { id: 'biarritz', n: 2, dernier: jour(12) }, { id: 'lacanau', n: 1, dernier: jour(25) }, { id: 'mundaka', n: 1, dernier: jour(40) }] },
    marco_demo: { pseudo: 'marco_demo', activites: ['surf'], niveau: 'expert', fondateur: false, membreDepuis: '2026-12', retours: 2, mercis: 3, spots: [{ id: 'hossegor', n: 2, dernier: jour(3) }] },
    ines_demo: { pseudo: 'ines_demo', activites: ['surf', 'snorkeling'], niveau: 'debutant', fondateur: true, membreDepuis: '2026-12', retours: 1, mercis: 1, spots: [{ id: 'hossegor', n: 1, dernier: jour(6) }] }
  };
  let moi = null, masques = [];
  function repondre(path, { method = 'GET', body } = {}) {
    const u = new URL(path, 'http://demo.local'), p = u.pathname, q = u.searchParams;
    const ok = (data, status = 200) => ({ status, data });
    if (p === '/retours/etat') return ok({ ouvert: true, photos: true, regles: '2026-12', ageMin: 15 });
    if (p === '/retours' && method === 'GET') {
      const spot = q.get('spot'), niv = q.get('niveau'), n = Number(q.get('n')) || 10;
      const tous = spot === 'hossegor' ? HOSSEGOR : [];
      let l = tous.filter((r) => !niv || niv === 'tous' || r.auteur.niveau === niv);
      const apres = q.get('apres'); if (apres) { const i = l.findIndex((r) => r.date + '.' + r.id === apres); l = l.slice(i + 1); }
      const page = l.slice(0, n);
      return ok({ spot, ouvert: true, synthese: tous.length ? synthese(tous) : VIDE, recents24h: apres ? [] : tous.filter((r) => r.cree >= now - DAY).map(pub),
        recents: page.map(pub), suite: l.length > n ? page[page.length - 1].date + '.' + page[page.length - 1].id : null, genere: now });
    }
    if (p === '/retours/merci') { const r = HOSSEGOR.find((x) => x.id === body.retour); if (!r) return ok({ error: 'introuvable' }, 404); r.mercis += body.merci === false ? -1 : 1; return ok({ ok: true, merci: body.merci !== false, mercis: r.mercis }); }
    if (p === '/retours/signaler') return ok({ ok: true }, 202);
    if (p === '/blocages') {
      // Comme le serveur : on masque par l'id du retour, la clé renvoyée est opaque ; {tous:true, masque:false} rétablit tout.
      if (method === 'POST') {
        if (body.masque === false) masques = body.tous === true ? [] : masques.filter((x) => x !== body.auteur);
        else { const r = HOSSEGOR.find((x) => x.id === body.retour); if (!r) return ok({ error: 'introuvable' }, 404); masques = [...new Set([...masques, ('b' + r.id.replace(/[^0-9a-f]/g, '') + '0'.repeat(20)).slice(0, 20)])]; }
      }
      return ok({ auteurs: masques });
    }
    if (p === '/profil') { const d = PROFILS[String(q.get('pseudo') || '').toLowerCase()]; return d ? ok(d) : ok({ error: 'profil_introuvable' }, 404); }
    if (p === '/profil/moi' && method === 'GET') return ok({ ouvert: true, profil: moi, regles: '2026-12', aJour: !!moi, ageMin: 15 });
    if (p === '/profil/moi' && method === 'PUT') {
      if (!moi && body.age15 !== true) return ok({ error: 'age_requis' }, 403);
      if (body.pseudo && PROFILS[String(body.pseudo).toLowerCase()]) return ok({ error: 'pseudo_pris' }, 409);
      moi = { pseudo: body.pseudo ?? moi?.pseudo ?? null, activites: body.activites || [], niveau: body.niveau ?? null, fondateur: true, regles: '2026-12', restreint: false, creeLe: now };
      return ok({ ouvert: true, profil: moi, regles: '2026-12', aJour: true, ageMin: 15 });
    }
    return ok({ error: 'not_found' }, 404);
  }
  window.OceanSpotRetoursDemo = { repondre, photo: (id) => PHOTOS[id] || '', compte: true };
})();
