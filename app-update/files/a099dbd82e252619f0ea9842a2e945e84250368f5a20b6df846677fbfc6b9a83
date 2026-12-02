/* Ocean Buddy : chef d’orchestre des sollicitations (question rapide, note App Store, plus tard les notifications).
   Règles (plan « Avis et communauté », § 2 et § 5.1) :
   - jamais dans les 7 premiers jours (comptés depuis la première ouverture avec ce code) ;
   - une demande par jour au plus, toutes sortes confondues (la fenêtre Nouveautés compte) ;
   - rien le jour où la personne vient d’envoyer un avis ;
   - question rapide : une seule fois dans la vie de l’app, après 4 jours d’usage différents ; « Pas maintenant » vaut
     pour toujours ; jamais posée hors connexion ; si l’envoi n’a pas pu réussir (réseau, serveur plein, trop d’envois),
     elle reviendra un autre jour (questionReportee) ;
   - note App Store (phase 2, appelée par la part native) : au plus une fois tous les 120 jours, en plus de la limite
     d’Apple ; la décision ne dépend JAMAIS de la note donnée dans un avis (aucune donnée de l’avis n’est lue ici).
   Compteurs dans localStorage « ob_demandes_v1 » (effacés par privacy.js). Aucun envoi réseau.
   API : window.OceanDemandes.peutDemander(type), .noter(type), .avisEnvoye(), .questionRepondue(etat),
   .questionReportee(), .etat().
   Modèle testé par tests/demandes.test.js. */
(function (root) {
  'use strict';
  var KEY = 'ob_demandes_v1';
  var DELAI_JOURS = 7, JOURS_USAGE_QUESTION = 4, ECART_NOTE_JOURS = 120;

  function dayOf(ms) {
    var d = new Date(ms);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  /* Écart en jours entre deux dates « AAAA-MM-JJ » (heure locale, midi pour ignorer les changements d’heure). */
  function daysBetween(a, b) {
    var pa = String(a).split('-').map(Number), pb = String(b).split('-').map(Number);
    if (pa.length !== 3 || pb.length !== 3 || pa.some(isNaN) || pb.some(isNaN)) return 0;
    var ta = new Date(pa[0], pa[1] - 1, pa[2], 12).getTime(), tb = new Date(pb[0], pb[1] - 1, pb[2], 12).getTime();
    return Math.round((tb - ta) / 86400000);
  }
  var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

  function create(opts) {
    opts = opts || {};
    var storage = opts.storage || null;
    var now = typeof opts.now === 'function' ? opts.now : function () { return Date.now(); };

    function read() {
      var s = null;
      try { s = JSON.parse(storage && storage.getItem(KEY) || 'null'); } catch (_) { s = null; }
      if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
      var out = { v: 1 };
      out.debut = DAY_RE.test(s.debut) ? s.debut : null;
      out.jours = Number.isInteger(s.jours) && s.jours > 0 ? s.jours : 0;
      out.dernierJour = DAY_RE.test(s.dernierJour) ? s.dernierJour : null;
      out.derniere = s.derniere && DAY_RE.test(s.derniere.jour) ? { jour: s.derniere.jour, type: String(s.derniere.type || '') } : null;
      out.question = ['montree', 'envoyee', 'refusee'].indexOf(s.question) >= 0 ? s.question : null;
      out.note = DAY_RE.test(s.note) ? s.note : null;
      out.avis = DAY_RE.test(s.avis) ? s.avis : null;
      return out;
    }
    function write(s) { try { if (storage) storage.setItem(KEY, JSON.stringify(s)); } catch (_) {} }
    function today() { return dayOf(now()); }

    /* Première ouverture et jours d’usage (un par date). Appelé à chaque ouverture et retour dans l’app. */
    function jourDUsage() {
      var s = read(), d = today();
      if (!s.debut) s.debut = d;
      if (s.dernierJour !== d) { s.jours += 1; s.dernierJour = d; }
      write(s);
      return s;
    }

    function peutDemander(type) {
      var s = read(), d = today();
      if (!s.debut) return false;
      /* Horloge reculée : on attend qu’elle repasse la date de départ. */
      if (daysBetween(s.debut, d) < DELAI_JOURS) return false;
      if (s.derniere && s.derniere.jour === d) return false;
      if (s.avis === d) return false;
      if (type === 'question') return !s.question && s.jours >= JOURS_USAGE_QUESTION;
      if (type === 'note') return !s.note || daysBetween(s.note, d) >= ECART_NOTE_JOURS;
      return true;
    }

    /* Une demande vient d’être faite (affichée) : plus rien d’autre aujourd’hui. */
    function noter(type) {
      var s = read(), d = today();
      if (!s.debut) s.debut = d;
      s.derniere = { jour: d, type: String(type || '') };
      if (type === 'question' && !s.question) s.question = 'montree';
      if (type === 'note') s.note = d;
      write(s);
      return true;
    }
    /* Avis envoyé : aucune demande le même jour (pas de note App Store juste après un avis). */
    function avisEnvoye() { var s = read(); s.avis = today(); write(s); }
    function questionRepondue(etat) {
      var s = read();
      s.question = etat === 'envoyee' ? 'envoyee' : 'refusee';
      write(s);
    }
    /* La réponse n’a pas pu partir : la question pourra revenir un autre jour. La demande du jour reste comptée
       (derniere), donc toujours une demande par jour au plus. Une réponse déjà envoyée ou refusée ne change pas. */
    function questionReportee() {
      var s = read();
      if (s.question === 'montree') { s.question = null; write(s); }
    }
    return { jourDUsage: jourDUsage, peutDemander: peutDemander, noter: noter, avisEnvoye: avisEnvoye,
      questionRepondue: questionRepondue, questionReportee: questionReportee, etat: read };
  }

  var model = { KEY: KEY, DELAI_JOURS: DELAI_JOURS, JOURS_USAGE_QUESTION: JOURS_USAGE_QUESTION,
    ECART_NOTE_JOURS: ECART_NOTE_JOURS, create: create, dayOf: dayOf, daysBetween: daysBetween };
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (!root || !root.document) return;

  /* ---------- Dans l’app ---------- */
  var storage = null;
  try { storage = root.localStorage; } catch (_) {}
  var D = create({ storage: storage });
  D.KEY = KEY;
  root.OceanDemandes = D;
  try { D.jourDUsage(); } catch (_) {}
  var doc = root.document;
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden) { try { D.jourDUsage(); } catch (_) {} } });

  /* Moment calme pour la question rapide : retour d’une fiche vers Explorer, 2 s après, sans aucune fenêtre ouverte,
     jamais sous le rideau de démarrage ni pendant une lecture. */
  function busy() {
    var b = doc.body;
    if (!b || doc.hidden || doc.documentElement.classList.contains('ob-booting')) return true;
    if (root.OceanBoot && !root.OceanBoot.lifted) return true;
    if (b.dataset.screen !== 'spots') return true;
    var onb = doc.getElementById('onb');
    if (onb && !onb.classList.contains('hide') && onb.style.display !== 'none' && getComputedStyle(onb).display !== 'none') return true;
    return !!doc.querySelector('.as-news,.avis-wrap,.as-confirm.open,.app-update.show,dialog[open],#chatSheet.open,#settingsModal.open,#quizModal.open,#ecoInfo.open,.tb-cele,.tb-sheet-wrap') ||
      !!(root.OceanPlan && root.OceanPlan.isOpen && root.OceanPlan.isOpen()) ||
      !!(root.OceanExploreList && root.OceanExploreList.sheetOpen && root.OceanExploreList.sheetOpen());
  }
  var prev = doc.body && doc.body.dataset.screen, timer = 0;
  root.addEventListener('ocean:navigate', function (e) {
    var to = e.detail, from = prev;
    prev = to;
    clearTimeout(timer);
    if (to !== 'spots' || from !== 'detail') return;
    timer = setTimeout(function () {
      var A = root.OceanAvis;
      if (!A || !A.peutEnvoyer || !A.peutEnvoyer() || busy() || !D.peutDemander('question')) return;
      /* Hors connexion (fréquent sur un spot) : la question attend un autre retour, rien n’est compté. */
      if (root.navigator && root.navigator.onLine === false) return;
      D.noter('question');
      A.question();
    }, 2000);
  });
})(typeof window !== 'undefined' ? window : null);
