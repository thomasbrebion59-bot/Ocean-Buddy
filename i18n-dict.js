/* Dictionnaire de la langue (anglais, espagnol), exécuté ici, juste avant le premier script de l’app.
   i18n.js (dans le <head>) l’écrivait lui-même : le navigateur attendait alors ce fichier de 1,3 Mo avant de dessiner
   quoi que ce soit, même le rideau de démarrage. Depuis le 14 déc. 2026, avec data-dict="later" sur sa balise, i18n.js
   le demande en préchargement (le téléchargement part aussi tôt qu’avant) et ce relais l’exécute ici : le dictionnaire
   est toujours en place avant le premier script de l’app et avant la traduction de la page (DOMContentLoaded), et le
   rideau (html.ob-booting, #obBoot) cache tout jusqu’à l’accueil prêt. Sur une connexion lente, la levée forcée du
   rideau (4 s) attend la traduction (capFn dans index.html, OB_I18N.settled), 60 s au plus : pas de français montré
   à un lecteur anglais ou espagnol. Français, ou dictionnaire déjà chargé : rien à faire. L’app iPhone n’utilise pas ce relais
   (scripts/build-mobile.cjs). */
(function () {
  'use strict';
  var OB = window.OB_I18N;
  if (!OB || !OB.dictSrc || window.OB_I18N_DICT || document.readyState !== 'loading') return;
  document.write('<script src="' + OB.dictSrc + '"><\/script>');
})();
