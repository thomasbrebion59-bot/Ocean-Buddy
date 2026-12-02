/* Ocean Buddy : liens vers Instagram, l’e-mail de contact et l’App Store.
   Le nom du compte Instagram, l’adresse de contact et l’identifiant App Store sont écrits ICI SEULEMENT.
   Modèle pur (tests/social-links.test.js) ; dans une page, apply() remplit les liens marqués data-ob-link
   (instagram, message, email, review, store) et les textes data-ob-handle (« @compte ») et data-ob-email (adresse).
   Dans l’app iPhone, data-ob-system confie le lien à iOS (mobile/client.js) au lieu du navigateur intégré : l’app
   Instagram ou l’App Store s’ouvrent directement. */
(function (root) {
  'use strict';
  var INSTAGRAM = 'oceanbuddy.app';
  var EMAIL = 'oceanbuddy.contact@gmail.com';
  var APP_STORE_ID = '6811870966';
  /* Nom de la langue de l’e-mail, écrit dans cette langue (le texte de l’e-mail est dans la langue de l’app). */
  var LANG_NAMES = { fr: 'français', en: 'English', es: 'español' };

  function handle() { return '@' + INSTAGRAM; }
  function instagram() { return 'https://www.instagram.com/' + INSTAGRAM + '/'; }
  function message() { return 'https://ig.me/m/' + INSTAGRAM; }
  function store(native) { return (native ? 'itms-apps' : 'https') + '://apps.apple.com/app/id' + APP_STORE_ID; }
  /* Lien permanent de note (Apple : « action=write-review », permis dans les réglages et l’assistance). */
  function review(native) { return store(native) + '?action=write-review'; }

  /* RFC 6068 : les retours à la ligne du corps s’écrivent %0D%0A. */
  function enc(s) { return encodeURIComponent(String(s).replace(/\r\n|\r|\n/g, '\r\n')); }
  function mailto(o) {
    o = o || {};
    var q = [];
    if (o.subject) q.push('subject=' + enc(o.subject));
    if (o.body) q.push('body=' + enc(o.body));
    return 'mailto:' + EMAIL + (q.length ? '?' + q.join('&') : '');
  }

  /* E-mail prérempli de l’avis (phase 0) : textes passés par la traduction de l’app (t = window.obT), version,
     plateforme et langue réelles, visibles et modifiables par la personne. Avec un spot : « Le spot Hossegor ». */
  function feedbackMail(o) {
    o = o || {};
    var t = typeof o.t === 'function' ? o.t : function (s) { return s; };
    var info = 'Ocean Buddy' + (o.version ? ' ' + o.version : '') + (o.platform ? ', ' + o.platform : '') +
      ', ' + (LANG_NAMES[o.lang] || LANG_NAMES.fr);
    if (o.spotName) {
      return mailto({ subject: t(`Le spot ${o.spotName}`), body: t('Ce qui est faux ou ce qui manque :') + '\n\n\n' + info });
    }
    return mailto({
      subject: t('Mon avis sur Ocean Buddy'),
      body: [t('Ce que j’aime :'), '', t('Ce qui me manque :'), '', t('Ce qui ne marche pas :'), '', info].join('\n')
    });
  }

  /* Adresse confiée au système dans l’app iPhone : l’App Store par itms-apps, Instagram par son adresse https. */
  function systemUrl(kind) {
    if (kind === 'review') return review(true);
    if (kind === 'store') return store(true);
    if (kind === 'instagram') return instagram();
    if (kind === 'message') return message();
    return '';
  }

  function apply(doc) {
    if (!doc || !doc.querySelectorAll) return;
    var links = doc.querySelectorAll('[data-ob-link]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i], kind = a.getAttribute('data-ob-link');
      var url = kind === 'instagram' ? instagram() : kind === 'message' ? message() : kind === 'review' ? review(false) :
        kind === 'store' ? store(false) : kind === 'email' ? mailto() : '';
      if (!url) continue;
      a.setAttribute('href', url);
      if (kind !== 'email') {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
        a.setAttribute('data-ob-system', systemUrl(kind));
      }
    }
    var handles = doc.querySelectorAll('[data-ob-handle]');
    for (var j = 0; j < handles.length; j++) handles[j].textContent = handle();
    var mails = doc.querySelectorAll('[data-ob-email]');
    for (var k = 0; k < mails.length; k++) mails[k].textContent = EMAIL;
  }

  var api = {
    INSTAGRAM: INSTAGRAM, EMAIL: EMAIL, APP_STORE_ID: APP_STORE_ID, LANG_NAMES: LANG_NAMES,
    handle: handle, instagram: instagram, message: message, store: store, review: review,
    mailto: mailto, feedbackMail: feedbackMail, systemUrl: systemUrl, apply: apply
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.OceanSocial = api;
    var doc = root.document;
    if (doc) {
      if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { apply(doc); });
      else apply(doc);
    }
  }
})(typeof window !== 'undefined' ? window : null);
