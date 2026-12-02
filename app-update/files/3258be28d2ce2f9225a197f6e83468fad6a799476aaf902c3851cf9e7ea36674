/* Ocean Buddy : modèle pur de l’avis (« Donne ton avis » et question rapide), sans DOM ni réseau.
   Contrat serveur (POST /api/v1/avis, 4 Ko au plus) : { id, note, genre, texte, email, choix,
   contexte: { v, p, l, e, s }, t, site }. Il faut un texte OU un choix. Listes fermées ci-dessous, les mêmes que
   celles du Worker ob-api. Tests : tests/avis-model.test.js. */
(function (root) {
  'use strict';
  var GENRES = ['idee', 'bug', 'coeur', 'spot_manquant', 'spot_souci', 'autre'];
  var CHOIX = ['spots', 'previsions', 'pratique', 'voyages', 'autre'];
  /* Écran d’où part l’avis : Parle-nous, Profil, fenêtre Nouveautés, Réglages, page « Le coin » d’une fiche (spot),
     question rapide. Toutes dans la liste du Worker (server/ob-api/src/avis.js, ECRANS). */
  var ECRANS = ['commu', 'profil', 'nouveautes', 'reglages', 'spot', 'question'];
  var LANGS = ['fr', 'en', 'es'];
  var TEXTE_MIN = 3, TEXTE_MAX = 1000, EMAIL_MAX = 254, CORPS_MAX = 4096;
  /* Version du paquet web (site) : celle de la dernière version App Store préparée. Dans l’app iPhone, la version
     vient de l’app elle-même (OceanMobile.appVersion). */
  var WEB_VERSION = '1.6.0';
  var ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

  /* Identifiant créé sur l’appareil : « a_ » + 20 caractères. Le même pour tous les essais d’un même avis : un double
     appui ou un nouvel essai ne crée pas de doublon côté serveur. */
  function newId(randomBytes) {
    var bytes = randomBytes(20), s = 'a_';
    for (var i = 0; i < 20; i++) s += ALPHABET[bytes[i] % 36];
    return s;
  }
  function browserRandom(n) {
    var a = new Uint8Array(n);
    if (root && root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(a);
    else for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return a;
  }
  function isId(id) { return typeof id === 'string' && /^a_[a-z0-9]{16,32}$/.test(id); }

  /* Comme le Worker (nettoyerTexte) : fins de ligne unifiées, tabulations en espaces, caractères de contrôle,
     d’inversion de sens et invisibles retirés (même liste que BIDI_RE du Worker ; les « tags » U+E0000 à U+E007F
     s’écrivent ici en paires de substitution, sans le drapeau u), au plus deux lignes vides de suite, espaces au bord ôtés. */
  var INVISIBLES = /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB]|\uDB40[\uDC00-\uDC7F]/g;
  function clean(v) {
    return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/\t/g, ' ')
      .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u2028\u2029]/g, '')
      .replace(INVISIBLES, '')
      .replace(/\n{3,}/g, '\n\n').trim();
  }
  /* Forme stricte, la même que le Worker (strictEmail) : une seule arobase, partie locale en « dot-atom » de 64 caractères
     au plus, domaine avec un point et une extension en lettres, 6 à 254 caractères, aucun espace ni caractère de contrôle
     (l’adresse sert d’en-tête « Répondre à » côté serveur). */
  var LOCAL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
  var DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  function isEmail(v) {
    if (typeof v !== 'string' || /[\u0000-\u001F\u007F-\u009F\u2028\u2029\s]/.test(v)) return false;
    var e = v.toLowerCase();
    if (e.length < 6 || e.length > EMAIL_MAX) return false;
    var at = e.lastIndexOf('@');
    if (at < 1 || e.indexOf('@') !== at) return false;
    var local = e.slice(0, at), domain = e.slice(at + 1);
    return local.length <= 64 && LOCAL_RE.test(local) && DOMAIN_RE.test(domain);
  }
  function bytes(s) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(s).length;
    return unescape(encodeURIComponent(s)).length;
  }

  /* Contexte en liste fermée : rien d’autre ne part (version, plateforme, langue, écran, spot du catalogue). */
  function contexte(c) {
    c = c || {};
    var v = typeof c.v === 'string' && /^\d{1,3}(\.\d{1,3}){1,3}$/.test(c.v) ? c.v : WEB_VERSION;
    var s = typeof c.s === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(c.s) && c.s.indexOf('custom-') !== 0 ? c.s : null;
    return {
      v: v,
      p: c.p === 'ios' ? 'ios' : 'web',
      l: LANGS.indexOf(c.l) >= 0 ? c.l : 'fr',
      e: ECRANS.indexOf(c.e) >= 0 ? c.e : 'commu',
      s: s
    };
  }

  /* Vérifie la saisie et fabrique le corps de la requête. Erreurs : texte « vide », « court » ou « long » ;
     email « forme ». */
  function build(input, ctx) {
    input = input || {};
    var errors = {};
    var texte = clean(input.texte);
    var email = clean(input.email);
    var choix = CHOIX.indexOf(input.choix) >= 0 ? input.choix : null;
    var genre = GENRES.indexOf(input.genre) >= 0 ? input.genre : null;
    var note = Number.isInteger(input.note) && input.note >= 1 && input.note <= 5 ? input.note : null;
    /* Longueur en caractères (un émoji compte pour un), comme le Worker. */
    var n = Array.from(texte).length;
    if (!texte && !choix) errors.texte = 'vide';
    else if (texte && n < TEXTE_MIN) errors.texte = 'court';
    else if (n > TEXTE_MAX) errors.texte = 'long';
    if (email && !isEmail(email)) errors.email = 'forme';
    var payload = {
      id: isId(input.id) ? input.id : newId(browserRandom),
      note: note,
      genre: genre,
      texte: texte || null,
      email: email || null,
      choix: choix,
      contexte: contexte(ctx),
      t: Math.max(0, Math.round(Number(input.t) || 0)),
      site: typeof input.site === 'string' ? input.site.slice(0, 200) : ''
    };
    /* Taille comptée au pire cas : le vrai temps passé et la version de l’app sont posés juste avant l’envoi (avis.js),
       ils ne doivent pas faire passer le corps au-dessus des 4 Ko du Worker (413). */
    var pire = {};
    for (var k in payload) pire[k] = payload[k];
    pire.t = 1e12;
    pire.contexte = { v: '999.999.999.999', p: payload.contexte.p, l: payload.contexte.l, e: payload.contexte.e, s: payload.contexte.s };
    if (!errors.texte && bytes(JSON.stringify(pire)) > CORPS_MAX) errors.texte = 'long';
    return { ok: !errors.texte && !errors.email, errors: errors, payload: payload };
  }

  /* Réponse du serveur : 202 accepté (y compris un piège ou un doublon, que le serveur ignore) ; 429 trop d’envois ;
     0 pas de réseau ; tout le reste (400, 413, 503 avis_plein ou interrupteur, 404 avant le déploiement) : échec visible. */
  function outcome(status) {
    if (status >= 200 && status < 300) return 'ok';
    if (status === 429) return 'trop_vite';
    if (!status) return 'reseau';
    return 'echec';
  }

  var api = {
    GENRES: GENRES, CHOIX: CHOIX, ECRANS: ECRANS, LANGS: LANGS, TEXTE_MIN: TEXTE_MIN, TEXTE_MAX: TEXTE_MAX,
    EMAIL_MAX: EMAIL_MAX, CORPS_MAX: CORPS_MAX, WEB_VERSION: WEB_VERSION,
    newId: newId, isId: isId, clean: clean, isEmail: isEmail, contexte: contexte, build: build, outcome: outcome
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OceanAvisModel = api;
})(typeof window !== 'undefined' ? window : null);
