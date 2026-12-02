/* Ocean Buddy : le fil des nouveautés (« Quoi de neuf » de Parle-nous et fenêtre Nouveautés d’app-shell.js).
   La plus récente d’abord. date : jour de la mise en ligne (AAAA-MM-JJ) ; titre et ligne : textes en français,
   traduits à l’affichage (clés extraites par scripts/i18n-extract.cjs, d’où un .js et pas un .json) ; fenetre : la
   nouveauté est dans la fenêtre « Nouveautés » de cette version. Seulement ce qui est vraiment dans l’app.
   VERSION : identifiant de la fenêtre Nouveautés ; la changer la rouvre une fois chez ceux qui avaient déjà l’app. */
(function (root) {
  'use strict';
  var VERSION = '1.6';
  var LISTE = [
    { date: '2026-12-02', titre: 'Parle-nous', ligne: 'Une idée, un bug, un coup de cœur : donne ton avis en 20 secondes, on lit tout.' },
    { date: '2026-12-02', titre: 'Des fiches en pages', ligne: 'Conditions, Saisons, Sécurité, Le coin : un sujet par page.', fenetre: true },
    { date: '2026-12-02', titre: 'Le guide des 118 pays', ligne: 'La culture de chaque pays, et son surf, son kite, sa plongée.', fenetre: true },
    { date: '2026-12-02', titre: 'Des saisons plus justes', ligne: 'Le bon moment pour partir, mois par mois.', fenetre: true },
    { date: '2026-12-02', titre: 'Explorer sur la planète', ligne: 'Les spots sur la Terre en 3D, et la page de chaque pays en images.' },
    { date: '2026-12-02', titre: 'Poulpy a grandi', ligne: 'Ton guide a un nouveau look, partout dans l’app.' },
    { date: '2026-11-27', titre: 'Tes unités', ligne: 'Vent en nœuds, houle en pieds, températures en °F : à choisir dans les Réglages.' },
    { date: '2026-11-27', titre: 'La culture du coin', ligne: '50 spots de plus ont leurs faits sourcés : coutumes, lieux, mots du coin.' }
  ];
  function liste() { return LISTE.slice(); }
  function fenetre() { return LISTE.filter(function (n) { return n.fenetre; }); }
  var api = { VERSION: VERSION, liste: liste, fenetre: fenetre };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OceanNouveautes = api;
})(typeof window !== 'undefined' ? window : null);
