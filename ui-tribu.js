/*
 * Ocean Buddy — composants d'interface de la tribu (8 décembre 2026).
 *
 * Partage des rôles : la session « tribu » (branche tribu) fait les données, l'appel serveur et les actions ;
 * ce fichier ne fait que l'apparence. Il expose window.OBUI :
 *   OBUI.emptyState(opts)          → élément « Sois le premier à raconter » (jamais d'écran vide)
 *   OBUI.retourCard(retour, opts)  → carte d'un retour de membre ; actions par rappels onMerci, onSignaler, onMasquer, onAuteur
 *   OBUI.founderBadge()            → pastille « Membre fondateur »
 *   OBUI.slot(name)                → conteneur [data-slot] où la tribu monte son rendu (« ils-y-etaient », « sur-place-24h »)
 *
 * Règle de design obligatoire : un retour complète la jauge de danger et le verdict du spot, il ne les remplace jamais.
 * La carte reste donc neutre (pas de vert « rassurant », pas de grand chiffre, pas de verdict) ; seules les alertes prennent
 * une couleur, celle de la prudence. Le texte source est en français, traduit par window.obT (i18n.js).
 */
(function () {
  'use strict';

  var T = function (s) { return typeof window.obT === 'function' ? window.obT(s) : s; };
  var fmt = function (s, a) { return T(s).replace(/\{(\d+)\}/g, function (m, i) { return a[i] == null ? '' : a[i]; }); };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function safeUrl(u) {
    var s = String(u || '');
    if (!s || /^\/\//.test(s)) return '';
    var scheme = /^([a-z][a-z0-9+.-]*):/i.exec(s);
    if (!scheme) return s; // chemin relatif de l'app
    return /^(https:\/\/|blob:|data:image\/)/i.test(s) ? s : '';
  }

  /* ---------- Libellés ---------- */
  var NIVEAUX = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Confirmé' };
  var MOMENTS = { matin: 'le matin', midi: 'à midi', 'apres-midi': "l'après-midi", soir: 'le soir' };
  var RESSENTI = { cordes: 'Dans mes cordes', limite: 'À ma limite', trop: 'Trop fort pour moi' };

  /* Clés figées par le contrat serveur (Ocean-Buddy-tribu/server/ob-api/RETOURS-CONTRAT.md, 8 déc.). Une clé inconnue
     s'affiche « humanisée » sans planter. Les valeurs dépendent de la clé (VALEURS[clé][valeur]). */
  var CHOIX = {
    taille: { ic: 'wave', label: 'Vagues' }, visibilite: { ic: 'eye', label: 'Visibilité' }, surface: { ic: 'current', label: 'Surface' },
    vent: { ic: 'wind', label: 'Vent' }, eau: { ic: 'temp', label: 'Eau' }, combi: { ic: 'suit', label: 'Combi' },
    foule: { ic: 'people', label: 'Monde' }, courant: { ic: 'current', label: 'Courant' }
  };
  var VALEURS = {
    taille: { plat: 'Plat', genou: 'Genou', taille: 'Taille', epaule: 'Épaule', tete: 'Tête', plus: 'Plus haut' },
    visibilite: { moins5: 'Moins de 5 m', '5a10': '5 à 10 m', '10a20': '10 à 20 m', plus20: 'Plus de 20 m' },
    surface: { lisse: 'Lisse', clapot: 'Clapot', agitee: 'Agitée' },
    vent: { aucun: 'Aucun', leger: 'Léger', moyen: 'Moyen', fort: 'Fort' },
    eau: { chaude: 'Chaude', bonne: 'Bonne', fraiche: 'Fraîche', froide: 'Froide' },
    combi: { aucune: 'Aucune', shorty: 'Shorty', '3/2': '3/2', '4/3': '4/3', '5/4': '5/4' },
    foule: { personne: 'Personne', quelques: 'Quelques-uns', monde: 'Du monde', bonde: 'Bondé' },
    courant: { aucun: 'Aucun', leger: 'Léger', fort: 'Fort' }
  };
  var POINTS = {
    vagues_propres: 'Vagues propres', longues_vagues: 'Longues vagues', plusieurs_pics: 'Plusieurs pics', vent_regulier: 'Vent régulier',
    grand_plan_eau: 'Grand plan d’eau', eau_claire: 'Eau claire', belle_faune: 'Belle faune', beau_cadre: 'Beau cadre',
    ambiance: 'Bonne ambiance', peu_de_monde: 'Peu de monde', acces_simple: 'Accès simple', parking_proche: 'Parking proche',
    snack_proche: 'Snack proche'
  };
  var ALERTES = {
    courant_fort: 'Courant fort', baine: 'Baïne', rochers: 'Rochers', oursins: 'Oursins', meduses: 'Méduses',
    foule_tendue: 'Ambiance tendue', bateaux: 'Bateaux', eau_sale: 'Eau sale', vent_rafaleux: 'Vent en rafales',
    acces_difficile: 'Accès difficile', parking_payant: 'Parking payant'
  };
  // Seules ces alertes prennent la couleur prudence (elles remontent aussi vers Sécurité) ; les autres sont des pastilles neutres.
  var ALERTES_SECURITE = { courant_fort: 1, baine: 1, rochers: 1, oursins: 1, meduses: 1, bateaux: 1, eau_sale: 1, vent_rafaleux: 1 };
  var lib = function (map, k) { return map[k] ? T(map[k]) : String(k || '').replace(/[_-]+/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); };

  function dateLabel(iso, moment) {
    var d = new Date(String(iso || '') + 'T12:00:00');
    if (isNaN(d)) return '';
    var now = new Date();
    var jours = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    var jour = jours <= 0 ? T("Aujourd'hui") : jours === 1 ? T('Hier') : jours < 7 ? fmt('Il y a {0} jours', [jours])
      : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
    return moment && MOMENTS[moment] ? jour + ' ' + T(MOMENTS[moment]) : jour;
  }

  /* ---------- Pastille « Membre fondateur » ---------- */
  function founderBadge() {
    var b = el('span', 'obt-founder');
    b.setAttribute('title', T('Membre fondateur'));
    var ic = el('span', 'obt-founder-ic');
    ic.setAttribute('aria-hidden', 'true');
    b.appendChild(ic);
    b.appendChild(el('span', 'obt-founder-txt', T('Fondateur')));
    b.setAttribute('aria-label', T('Membre fondateur'));
    return b;
  }

  /* ---------- État vide qui invite ---------- */
  // opts : { title, text, action, onAction, compact }
  function emptyState(opts) {
    var o = opts || {};
    var box = el('div', 'obt-empty' + (o.compact ? ' is-compact' : ''));
    var ic = el('span', 'obt-empty-ic');
    ic.setAttribute('aria-hidden', 'true');
    box.appendChild(ic);
    var body = el('div', 'obt-empty-body');
    body.appendChild(el('p', 'obt-empty-title', o.title || T('Sois le premier à raconter')));
    var txt = o.text === undefined ? T('Tes conditions du jour aideront les prochains.') : o.text;
    if (txt) body.appendChild(el('p', 'obt-empty-text', txt));
    box.appendChild(body);
    if (typeof o.onAction === 'function') {
      var btn = el('button', 'obt-btn obt-btn-main', o.action || T('Raconter ma session'));
      btn.type = 'button';
      btn.addEventListener('click', function (e) { o.onAction(e); });
      box.appendChild(btn);
    }
    return box;
  }

  /* ---------- Carte d'un retour ---------- */
  function avatar(auteur) {
    var a = el('span', 'obt-avatar');
    var url = safeUrl(auteur && auteur.photo);
    if (url) {
      var img = el('img');
      img.src = url; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      a.appendChild(img);
    } else {
      var p = auteur && auteur.pseudo ? String(auteur.pseudo).trim().charAt(0).toUpperCase() : '';
      a.textContent = p || '';
      a.classList.add(p ? 'is-letter' : 'is-anon');
    }
    a.setAttribute('aria-hidden', 'true');
    return a;
  }

  // opts : { onMerci(retour, btn), onSignaler(retour), onMasquer(retour), onAuteur(retour), maxChoix (4) }
  function retourCard(r, opts) {
    var o = opts || {};
    r = r || {};
    var au = r.auteur || {};
    var card = el('article', 'obt-retour');
    if (r.id) card.dataset.retour = r.id;

    // En-tête : avatar, pseudo, niveau, fondateur ; date à droite ; menu ⋯.
    var head = el('header', 'obt-retour-head');
    var who = el(typeof o.onAuteur === 'function' && au.pseudo ? 'button' : 'div', 'obt-who');
    if (who.tagName === 'BUTTON') { who.type = 'button'; who.addEventListener('click', function () { o.onAuteur(r); }); }
    who.appendChild(avatar(au));
    var id = el('span', 'obt-who-id');
    var nameRow = el('span', 'obt-who-name');
    nameRow.appendChild(el('span', 'obt-pseudo', au.pseudo || T('Un membre')));
    if (au.fondateur) nameRow.appendChild(founderBadge());
    id.appendChild(nameRow);
    var niv = au.niveau && NIVEAUX[au.niveau] ? T(NIVEAUX[au.niveau]) : '';
    var quand = dateLabel(r.date, r.moment);
    if (niv && quand) quand = quand.charAt(0).toLocaleLowerCase() + quand.slice(1);
    var sub = [niv, quand].filter(Boolean).join(', ');
    if (sub) id.appendChild(el('span', 'obt-who-sub', sub));
    who.appendChild(id);
    head.appendChild(who);

    if (typeof o.onSignaler === 'function' || typeof o.onMasquer === 'function') {
      var more = el('button', 'obt-more');
      more.type = 'button';
      more.setAttribute('aria-label', T('Plus d’options'));
      more.setAttribute('aria-haspopup', 'menu');
      more.setAttribute('aria-expanded', 'false');
      var menu = el('div', 'obt-menu');
      menu.setAttribute('role', 'menu');
      menu.hidden = true;
      var addItem = function (label, fn) {
        if (typeof fn !== 'function') return;
        var it = el('button', 'obt-menu-item', label);
        it.type = 'button';
        it.setAttribute('role', 'menuitem');
        it.addEventListener('click', function () { close(); fn(r); });
        menu.appendChild(it);
      };
      var close = function () { menu.hidden = true; more.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', outside, true); };
      var outside = function (e) { if (!menu.contains(e.target) && e.target !== more) close(); };
      more.addEventListener('click', function () {
        if (!menu.hidden) return close();
        menu.hidden = false; more.setAttribute('aria-expanded', 'true');
        document.addEventListener('click', outside, true);
      });
      addItem(T('Signaler'), o.onSignaler);
      addItem(T('Masquer cet auteur'), o.onMasquer);
      head.appendChild(more);
      head.appendChild(menu);
    }
    card.appendChild(head);

    // Alertes d'abord, en couleur prudence : c'est ce qui compte pour la sécurité.
    var alertes = (Array.isArray(r.alertes) ? r.alertes : []).slice().sort(function (a, b) { return (ALERTES_SECURITE[b] ? 1 : 0) - (ALERTES_SECURITE[a] ? 1 : 0); });
    if (alertes.length) {
      var al = el('ul', 'obt-alertes');
      al.setAttribute('aria-label', T('Alertes signalées'));
      alertes.forEach(function (k) { al.appendChild(el('li', ALERTES_SECURITE[k] ? 'obt-alerte' : 'obt-alerte is-info', lib(ALERTES, k))); });
      card.appendChild(al);
    }

    // 3 ou 4 choix rapides, en ligne, avec pictogramme.
    var choix = r.choix && typeof r.choix === 'object' ? Object.keys(r.choix).filter(function (k) { return r.choix[k] != null && r.choix[k] !== ''; }) : [];
    if (choix.length) {
      var cl = el('dl', 'obt-choix');
      choix.slice(0, o.maxChoix || 4).forEach(function (k) {
        var c = el('div', 'obt-choix-it');
        var meta = CHOIX[k] || { ic: 'dot', label: k };
        var ic = el('span', 'obt-ic obt-ic-' + meta.ic);
        ic.setAttribute('aria-hidden', 'true');
        c.appendChild(ic);
        c.appendChild(el('dt', null, CHOIX[k] ? T(meta.label) : lib({}, k)));
        var v = r.choix[k];
        c.appendChild(el('dd', null, typeof v === 'number' ? String(v) : lib(VALEURS[k] || {}, v)));
        cl.appendChild(c);
      });
      card.appendChild(cl);
    }

    // Ressenti et points forts : texte sobre, jamais de couleur « tout va bien ».
    var tags = [];
    if (r.ressenti && RESSENTI[r.ressenti]) tags.push(T(RESSENTI[r.ressenti]));
    (Array.isArray(r.points) ? r.points : []).slice(0, 3).forEach(function (k) { tags.push(lib(POINTS, k)); });
    if (tags.length) {
      var tl = el('ul', 'obt-tags');
      tags.forEach(function (t) { tl.appendChild(el('li', null, t)); });
      card.appendChild(tl);
    }

    if (r.conseil) {
      var q = el('p', 'obt-conseil');
      q.textContent = String(r.conseil).slice(0, 140);
      card.appendChild(q);
    }

    var photos = (Array.isArray(r.photos) ? r.photos : []).filter(function (p) { return p && safeUrl(p.url); }).slice(0, 3);
    if (photos.length) {
      var ph = el('div', 'obt-photos is-n' + photos.length);
      photos.forEach(function (p) {
        var img = el('img');
        img.src = safeUrl(p.url); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        if (p.l && p.h) { img.width = p.l; img.height = p.h; }
        ph.appendChild(img);
      });
      card.appendChild(ph);
    }

    // Pied : « Merci, ça m'a aidé » (pas de « j'aime »).
    var foot = el('footer', 'obt-retour-foot');
    var merci = el('button', 'obt-merci' + (r.monMerci ? ' is-on' : ''));
    merci.type = 'button';
    merci.setAttribute('aria-pressed', r.monMerci ? 'true' : 'false');
    var mi = el('span', 'obt-merci-ic'); mi.setAttribute('aria-hidden', 'true');
    merci.appendChild(mi);
    merci.appendChild(el('span', 'obt-merci-txt', T('Merci, ça m’a aidé')));
    var n = Number(r.mercis != null ? r.mercis : r.merci) || 0;
    var count = el('span', 'obt-merci-n', n ? String(n) : '');
    merci.appendChild(count);
    if (typeof o.onMerci === 'function') merci.addEventListener('click', function () { o.onMerci(r, merci); });
    else merci.disabled = true;
    foot.appendChild(merci);
    card.appendChild(foot);

    return card;
  }

  /* ---------- Emplacements réservés ---------- */
  // La tribu y monte son rendu ; l'interface garantit la place (hauteur réservée gérée par la feuille).
  function slot(name) {
    var s = el('section', 'obt-slot');
    s.dataset.slot = name;
    return s;
  }

  window.OBUI = Object.assign(window.OBUI || {}, {
    version: 1, emptyState: emptyState, retourCard: retourCard, founderBadge: founderBadge, slot: slot,
    _labels: { CHOIX: CHOIX, VALEURS: VALEURS, POINTS: POINTS, ALERTES: ALERTES, ALERTES_SECURITE: ALERTES_SECURITE }
  });
})();
