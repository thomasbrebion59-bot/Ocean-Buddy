/* Ocean Buddy : kit de composants (DIRECTION.md § 4, lot 0a). Fichier des lots 0a et 0b seulement : un besoin de
   composant est une demande à l'intégrateur, pas une copie locale.
   - Aucun composant ne s'insère seul dans un écran : c'est le propriétaire de l'écran qui appelle le kit. Les
     fonctions de rendu (OBKit.hero, .carteImg, .chiffres…) sont PURES : elles renvoient du HTML, sans toucher au DOM.
   - Au chargement, le kit ne fait que deux choses, sans rien insérer ni déplacer : il pose html.ob-grand-texte quand la
     base du texte dépasse 1,3 fois la normale (mesure faite avant le premier rendu, § 3), et il écoute en capture les
     images en échec pour les remplacer DANS LA MÊME BOÎTE (chaîne data-replis, puis fond plein ; jamais de noir).
   - Chaque rendu accepte quatre états : complet, { chargement: true } (squelette de même gabarit), { erreur: true }
     et vide (données absentes : la section rend moins, ou rien, mais jamais « undefined », « NaN » ni « [object »).
   - Toute donnée de mer porte sa source (critère 16★) : .ob-chiffre, .ob-houle[data-vivante] et pastille de verdict
     sont rendus avec un .ob-source dans le même bloc ([data-ob-bloc]). Test : tests/source-partout.test.js.
   - Symboles : uniquement les 12 glyphes de OBKit.glyphe (§ 4.16) ; tout le reste passe par un médaillon peint
     (OBKit.picto, table résolue par scripts/build-pictos.mjs). */
(function (W) {
  'use strict';
  var D = W.document;

  /* Table des pictos : écrite par scripts/build-pictos.mjs (ne pas modifier à la main). « famille/nom » → [chemin, forme]. */
  var PICTOS = /*@pictos*/{"onglets/accueil":["assets/pictos/onglets-app/tab-accueil.webp","medaillon"],"onglets/explorer":["assets/pictos/onglets-app/tab-explorer.webp","medaillon"],"onglets/tribu":["assets/pictos/onglets-app/tab-tribu.webp","medaillon"],"onglets/voyages":["assets/pictos/onglets-app/tab-voyages.webp","medaillon"],"onglets/profil":["assets/pictos/onglets-app/tab-profil.webp","medaillon"],"onglets/accueil-actif":["assets/pictos/onglets-app/tab-accueil.webp","medaillon"],"onglets/explorer-actif":["assets/pictos/onglets-app/tab-explorer.webp","medaillon"],"onglets/tribu-actif":["assets/pictos/onglets-app/tab-tribu.webp","medaillon"],"onglets/voyages-actif":["assets/pictos/onglets-app/tab-voyages.webp","medaillon"],"onglets/profil-actif":["assets/pictos/onglets-app/tab-profil.webp","medaillon"],"envies/vagues":["assets/pictos/envies/vagues.webp","medaillon"],"envies/eau-turquoise":["assets/pictos/envies/eau-turquoise.webp","medaillon"],"envies/en-famille":["assets/pictos/envies/en-famille.webp","medaillon"],"envies/loin-de-tout":["assets/pictos/envies/loin-de-tout.webp","medaillon"],"envies/sous-l-eau":["assets/pictos/envies/sous-l-eau.webp","medaillon"],"envies/du-vent":["assets/pictos/envies/du-vent.webp","medaillon"],"envies/au-calme":["assets/pictos/envies/au-calme.webp","medaillon"],"envies/culture":["assets/pictos/envies/culture.webp","medaillon"],"sports/surf":["assets/pictos/sports/surf.webp","medaillon"],"sports/bodyboard":["assets/pictos/sports/bodyboard.webp","medaillon"],"sports/baignade":["assets/pictos/sports/baignade.webp","medaillon"],"sports/paddle":["assets/pictos/sports/paddle.webp","medaillon"],"sports/kayak":["assets/pictos/sports/kayak.webp","medaillon"],"sports/snorkeling":["assets/pictos/sports/snorkeling.webp","medaillon"],"sports/plongee":["assets/pictos/sports/plongee.webp","medaillon"],"sports/kitesurf":["assets/pictos/sports/kitesurf.webp","medaillon"],"sports/windsurf":["assets/pictos/sports/windsurf.webp","medaillon"],"sports/all":["assets/pictos/sports/all.webp","medaillon"],"niveaux/debutant":["assets/pictos/niveaux/debutant.webp","medaillon"],"niveaux/intermediaire":["assets/pictos/niveaux/intermediaire.webp","medaillon"],"niveaux/expert":["assets/pictos/niveaux/expert.webp","medaillon"],"fiche/conditions":["assets/pictos/fiche/conditions.webp","medaillon"],"fiche/le-coin":["assets/pictos/fiche/le-coin.webp","medaillon"],"fiche/nature":["assets/pictos/fiche/nature.webp","medaillon"],"fiche/securite":["assets/pictos/fiche/securite.webp","medaillon"],"fiche/saisons":["assets/pictos/fiche/saisons.webp","medaillon"],"fiche/preparer":["assets/pictos/fiche/preparer.webp","medaillon"],"chiffres/houle":["assets/pictos/chiffres/houle.webp","medaillon"],"chiffres/vent":["assets/pictos/chiffres/vent.webp","medaillon"],"chiffres/eau":["assets/pictos/chiffres/eau.webp","medaillon"],"chiffres/maree":["assets/pictos/chiffres/maree.webp","medaillon"],"chiffres/danger":["assets/pictos/chiffres/danger.webp","medaillon"],"chiffres/foule":["assets/pictos/chiffres/foule.webp","medaillon"],"chiffres/acces":["assets/fiche/panneau.webp","peint"],"chiffres/niveau":["assets/apprendre/lire-une-vague.webp","peint"],"faits/aeroport":["assets/pictos/faits/aeroport.webp","medaillon"],"faits/conduite":["assets/pictos/faits/conduite.webp","medaillon"],"faits/temperature-eau":["assets/pictos/faits/temperature-eau.webp","medaillon"],"faits/combinaison":["assets/pictos/faits/combinaison.webp","medaillon"],"faits/saison":["assets/pictos/faits/saison.webp","medaillon"],"faits/jauge-danger":["assets/pictos/faits/jauge-danger.webp","medaillon"],"faits/recif":["assets/pictos/faits/recif.webp","medaillon"],"faits/sortie-grotte":["assets/pictos/faits/sortie-grotte.webp","medaillon"],"faits/acces":["assets/pictos/faits/acces.webp","medaillon"],"faits/bonjour":["assets/pictos/faits/bonjour.webp","medaillon"],"faits/merci":["assets/pictos/faits/merci.webp","medaillon"],"faits/a-gouter":["assets/pictos/faits/a-gouter.webp","medaillon"],"faits/la-fete":["assets/pictos/faits/la-fete.webp","medaillon"],"faits/la-coutume":["assets/pictos/faits/la-coutume.webp","medaillon"],"faits/niveau":["assets/pictos/faits/niveau.webp","medaillon"],"faits/especes":["assets/pictos/faits/especes.webp","medaillon"],"faits/oursin":["assets/pictos/pictos/oursin.webp","plat"],"faits/meduse":["assets/pictos/pictos/meduse.webp","plat"],"faits/requin":["assets/pictos/pictos/requin.webp","plat"],"faits/courant":["assets/apprendre/courants-et-baines.webp","peint"],"faits/vue-360":["assets/ui/tour-du-monde.webp","peint"],"faits/parler":["assets/apprendre/respecter-les-locaux.webp","peint"],"faits/respect":["assets/apprendre/respecter-les-locaux.webp","peint"],"actions/voyage":["assets/pictos/actions/ajouter-voyage.webp","medaillon"],"actions/tribu":["assets/pictos/actions/partager-tribu.webp","medaillon"],"actions/pepites":["assets/pictos/tribu/pepites.webp","medaillon"],"actions/vue-360":["assets/pictos/actions/explorer-360.webp","medaillon"],"actions/securite":["assets/pictos/fiche/securite.webp","medaillon"],"actions/raconter":["assets/pictos/actions/raconter.webp","medaillon"],"tribu/fil":["assets/pictos/tribu/fil.webp","medaillon"],"tribu/questions":["assets/pictos/tribu/questions.webp","medaillon"],"tribu/apprendre":["assets/pictos/tribu/apprendre.webp","medaillon"],"tribu/pepites":["assets/pictos/tribu/pepites.webp","medaillon"],"tribu/raconter":["assets/pictos/tribu/raconter.webp","medaillon"],"tribu/merci":["assets/pictos/tribu/merci.webp","medaillon"],"tribu/repondre":["assets/pictos/tribu/repondre.webp","medaillon"],"tribu/signaler":["assets/pictos/tribu/signaler.webp","medaillon"],"pepites/manger":["assets/pictos/pepites/manger.webp","medaillon"],"pepites/se-changer":["assets/pictos/pepites/se-changer.webp","medaillon"],"pepites/coucher-soleil":["assets/pictos/pepites/coucher-soleil.webp","medaillon"],"pepites/avec-enfants":["assets/pictos/pepites/avec-enfants.webp","medaillon"],"pepites/abri-vent":["assets/pictos/pepites/abri-vent.webp","medaillon"],"pepites/reparer":["assets/pictos/pepites/reparer.webp","medaillon"],"pepites/secret":["assets/pictos/pepites/secret.webp","medaillon"],"alertes/courant-fort":["assets/pictos/alertes/courant-fort.webp","medaillon"],"alertes/baine":["assets/pictos/alertes/baine.webp","medaillon"],"alertes/rochers":["assets/pictos/alertes/rochers.webp","medaillon"],"alertes/oursins":["assets/pictos/alertes/oursins.webp","medaillon"],"alertes/meduses":["assets/pictos/alertes/meduses.webp","medaillon"],"alertes/foule-tendue":["assets/pictos/alertes/foule-tendue.webp","medaillon"],"alertes/bateaux":["assets/pictos/alertes/bateaux.webp","medaillon"],"alertes/eau-sale":["assets/pictos/alertes/eau-sale.webp","medaillon"],"alertes/vent-rafaleux":["assets/pictos/alertes/vent-rafaleux.webp","medaillon"],"alertes/acces-difficile":["assets/pictos/alertes/acces-difficile.webp","medaillon"],"alertes/parking-payant":["assets/pictos/alertes/parking-payant.webp","medaillon"],"voyages/nouveau-voyage":["assets/pictos/voyages/nouveau-voyage.webp","medaillon"],"voyages/compte-a-rebours":["assets/pictos/voyages/compte-a-rebours.webp","medaillon"],"voyages/sac":["assets/pictos/voyages/sac.webp","medaillon"],"voyages/itineraire":["assets/pictos/voyages/itineraire.webp","medaillon"],"voyages/carnet":["assets/pictos/voyages/carnet.webp","medaillon"],"voyages/partager":["assets/pictos/voyages/partager.webp","medaillon"],"sac/passeport":["assets/fiche/sac.webp","peint"],"sac/gourde":["assets/fiche/sac/gourde.webp","peint"],"sac/creme":["assets/fiche/sac/creme.webp","peint"],"sac/assurance":["assets/fiche/bouee.webp","peint"],"sac/transport":["assets/fiche/panneau.webp","peint"],"sac/hebergement":["assets/fiche/cabane.webp","peint"],"profil/mes-spots":["assets/pictos/profil/mes-spots.webp","medaillon"],"profil/favoris":["assets/pictos/profil/favoris.webp","medaillon"],"profil/carnet-tampons":["assets/pictos/profil/carnet-tampons.webp","medaillon"],"profil/reglages":["assets/pictos/profil/reglages.webp","medaillon"],"profil/langue":["assets/pictos/profil/langue.webp","medaillon"],"profil/unites":["assets/pictos/profil/unites.webp","medaillon"],"profil/parle-nous":["assets/pictos/profil/parle-nous.webp","medaillon"],"profil/donnees":["assets/pictos/profil/donnees.webp","medaillon"],"profil/hors-ligne":["assets/fiche/sac.webp","peint"],"profil/compte":["assets/pictos/pictos/cadenas.webp","plat"],"profil/aide":["assets/fiche/bouee.webp","peint"],"profil/apparence":["assets/fiche/soleil.webp","peint"],"profil/auteurs-masques":["assets/fiche/coutume.webp","peint"],"profil/regles":["assets/fiche/panneau.webp","peint"],"actions/coeur":["assets/pictos/pictos/coeur.webp","plat"],"etats/rien-trouve":["assets/etats/rien-trouve.webp","scene"],"etats/vide-voyages":["assets/etats/vide-voyages.webp","scene"],"etats/vide-tribu":["assets/etats/vide-tribu.webp","scene"],"etats/hors-ligne":["assets/etats/hors-ligne.webp","scene"],"etats/erreur":["assets/etats/erreur.webp","scene"],"etats/erreur-serveur":["assets/fiche/cabane.webp","scene"],"etats/erreur-carte":["assets/ui/tour-du-monde.webp","scene"],"etats/profil-sans-favori":["assets/fiche/sac/serviette.webp","scene"],"ui/planete-fin":["assets/ui/tour-du-monde.webp","scene"],"ui/immersion":["assets/ui/sports/plongee.webp","scene"],"scenes/surf":["assets/ui/sports/surf.webp","scene"],"scenes/bodyboard":["assets/ui/sports/bodyboard.webp","scene"],"scenes/baignade":["assets/ui/sports/baignade.webp","scene"],"scenes/paddle":["assets/ui/sports/paddle.webp","scene"],"scenes/kayak":["assets/ui/sports/kayak.webp","scene"],"scenes/snorkeling":["assets/ui/sports/snorkeling.webp","scene"],"scenes/plongee":["assets/ui/sports/plongee.webp","scene"],"scenes/kitesurf":["assets/ui/sports/kitesurf.webp","scene"],"scenes/windsurf":["assets/ui/sports/windsurf.webp","scene"],"scenes/all":["assets/ui/accueil-spots.webp","scene"]}/*@/pictos*/;

  /* ---------- Outils ---------- */
  var ECH = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return s == null ? '' : String(s).replace(/[&<>"']/g, function (c) { return ECH[c]; }); }
  function vrai(v) { return v != null && v !== '' && !(typeof v === 'number' && !isFinite(v)); }
  function texte(v) { return vrai(v) && typeof v !== 'object' && typeof v !== 'function' ? String(v) : ''; }
  var nId = 0;
  function id(p) { nId += 1; return 'ob-' + (p || 'k') + '-' + nId; }

  /* ---------- Langue : les mots du kit en français, anglais et espagnol ---------- */
  function langue() {
    var l = W.OB_I18N && W.OB_I18N.lang;
    return !l || l === 'fr' ? 'fr' : l === 'es' ? 'es' : 'en';
  }
  var MOTS = {
    fr: {
      retour: 'Retour', fermer: 'Fermer', enregistrer: 'Enregistrer {0}', enregistre: 'Retirer {0} de tes spots', retirer: 'Retirer {0}', lire: 'Lire',
      credit: 'Crédit photo', scene: 'Scène illustrée', toutVoir: 'Tout voir', voirTous: 'Voir tous les spots', reessayer: 'Réessayer',
      erreur: 'On n’a pas pu charger ça.', conditionsKo: 'Conditions indisponibles pour l’instant', saison: 'Saison habituelle : {0}',
      indicatif: 'indicatif', surQuatre: '{0} sur 4', danger: 'Danger {0} sur 4', bon: 'Bon', possible: 'Possible', pasAujourdhui: 'Pas aujourd’hui',
      normale: 'normale de {0}', normaleV: 'normale d’{0}', normaleCourt: 'normale', prevision: 'Prévision du {0}, {1}', chargement: 'Chargement',
      sansSource: 'Valeur indicative', photoDe: 'Photo de {0}', photoMembre: 'Photo de membre', menu: 'Plus d’options', partager: 'Partager',
      occupe: 'En cours', annuler: 'Annuler', rechercher: 'Rechercher', verrouille: 'Spot secret',
      horsLigne: 'Hors ligne', horsLigneTexte: 'tes spots enregistrés restent disponibles', releves: 'relevés du {0}',
      enLigne: 'De retour en ligne', attente: 'En attente d’envoi · {0}', rouvrir: 'Hors ligne : afficher le détail',
      glisser: 'Glisser vers le bas pour fermer'
    },
    en: {
      retour: 'Back', fermer: 'Close', enregistrer: 'Save {0}', enregistre: 'Remove {0} from your spots', retirer: 'Remove {0}', lire: 'Play',
      credit: 'Photo credit', scene: 'Illustrated scene', toutVoir: 'See all', voirTous: 'See all spots', reessayer: 'Try again',
      erreur: 'We couldn’t load this.', conditionsKo: 'Conditions unavailable right now', saison: 'Usual season: {0}',
      indicatif: 'indicative', surQuatre: '{0} of 4', danger: 'Danger {0} of 4', bon: 'Good', possible: 'Possible', pasAujourdhui: 'Not today',
      normale: '{0} average', normaleV: '{0} average', normaleCourt: 'average', prevision: 'Forecast from {0}, {1}', chargement: 'Loading',
      sansSource: 'Indicative value', photoDe: 'Photo of {0}', photoMembre: 'Member photo', menu: 'More options', partager: 'Share',
      occupe: 'In progress', annuler: 'Cancel', rechercher: 'Search', verrouille: 'Secret spot',
      horsLigne: 'Offline', horsLigneTexte: 'your saved spots are still available', releves: 'readings from {0}',
      enLigne: 'Back online', attente: 'Waiting to send · {0}', rouvrir: 'Offline: show details',
      glisser: 'Swipe down to close'
    },
    es: {
      retour: 'Volver', fermer: 'Cerrar', enregistrer: 'Guardar {0}', enregistre: 'Quitar {0} de tus spots', retirer: 'Quitar {0}', lire: 'Reproducir',
      credit: 'Crédito de la foto', scene: 'Escena ilustrada', toutVoir: 'Ver todo', voirTous: 'Ver todos los spots', reessayer: 'Reintentar',
      erreur: 'No pudimos cargar esto.', conditionsKo: 'Condiciones no disponibles por ahora', saison: 'Temporada habitual: {0}',
      indicatif: 'orientativo', surQuatre: '{0} de 4', danger: 'Peligro {0} de 4', bon: 'Bueno', possible: 'Posible', pasAujourdhui: 'Hoy no',
      normale: 'normal de {0}', normaleV: 'normal de {0}', normaleCourt: 'normal', prevision: 'Previsión del {0}, {1}', chargement: 'Cargando',
      sansSource: 'Valor orientativo', photoDe: 'Foto de {0}', photoMembre: 'Foto de miembro', menu: 'Más opciones', partager: 'Compartir',
      occupe: 'En curso', annuler: 'Cancelar', rechercher: 'Buscar', verrouille: 'Spot secreto',
      horsLigne: 'Sin conexión', horsLigneTexte: 'tus spots guardados siguen disponibles', releves: 'datos del {0}',
      enLigne: 'De nuevo en línea', attente: 'Pendiente de envío · {0}', rouvrir: 'Sin conexión: ver detalles',
      glisser: 'Desliza hacia abajo para cerrar'
    }
  };
  function mot(k, args) {
    var d = MOTS[langue()], s = d[k] != null ? d[k] : MOTS.fr[k];
    return args ? s.replace(/\{(\d)\}/g, function (_, i) { return texte(args[+i]); }) : s;
  }
  function locale() { var l = langue(); return l === 'fr' ? 'fr-FR' : l === 'es' ? 'es-ES' : (W.OB_LOCALE || 'en'); }

  /* ---------- Titres : un seul groupe en italique, balisé *…* dans les trois langues (§ 3) ---------- */
  function titre(chaine) {
    var s = texte(chaine);
    if (!s) return '';
    if (W.obT && langue() !== 'fr') { var t = W.obT(s); if (typeof t === 'string' && t) s = t; }
    var e = esc(s), fait = false;
    e = e.replace(/\*([^*]+)\*/g, function (_, g) { if (fait) return g; fait = true; return '<em>' + g + '</em>'; });
    return e.replace(/\*/g, '');
  }

  /* ---------- Nombres, heures et sources (« Open-Meteo · 8 h 40 », « normale de décembre ») ---------- */
  function nombre(v, dec) {
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    if (!isFinite(n)) return '';
    var d = dec == null ? (Math.round(n) === n ? 0 : 1) : dec;
    try { return new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(n); }
    catch (e) { return n.toFixed(d); }
  }
  function heure(date) {
    if (langue() === 'fr') { var h = date.getHours(), m = date.getMinutes(); return h + ' h' + (m ? ' ' + (m < 10 ? '0' : '') + m : ''); }
    try { return date.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }); } catch (e) { return date.getHours() + ':' + date.getMinutes(); }
  }
  function nomMois(m) {
    try { return new Intl.DateTimeFormat(locale(), { month: 'long' }).format(new Date(2026, m, 15)); } catch (e) { return String(m + 1); }
  }
  /* Texte de la source. s = { fournisseur, date } (relevé) | { mois: 0..11 } (climat) | chaîne déjà écrite. */
  /* court : version de carte (« normale », « 8 h 40 »), la source complète étant sous l'en-tête de la rangée. */
  function texteSource(s, court) {
    if (!s) return '';
    if (typeof s === 'string') return s;
    if (typeof s !== 'object') return '';
    if (vrai(s.texte) && typeof s.texte === 'string') return s.texte;
    if (typeof s.mois === 'number' && s.mois >= 0 && s.mois < 12) {
      if (court) return mot('normaleCourt');
      var nm = nomMois(s.mois);
      if (langue() === 'en') nm = nm.charAt(0).toUpperCase() + nm.slice(1);
      return mot(langue() === 'fr' && /^[aeiouyàâéèêîôû]/i.test(nm) ? 'normaleV' : 'normale', [nm]);
    }
    var f = texte(s.fournisseur), dt = s.date != null ? new Date(s.date) : null;
    if (dt && isFinite(dt.getTime())) {
      var age = OBKit.maintenant() - dt.getTime();
      if (age > 3 * 3600e3) {
        var jour = '';
        try { jour = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(dt); } catch (e) { jour = dt.getDate() + '/' + (dt.getMonth() + 1); }
        return court ? jour : mot('prevision', [jour, heure(dt)]);
      }
      return f && !court ? f + ' · ' + heure(dt) : heure(dt);
    }
    return f;
  }
  function source(s, o) {
    o = o || {};
    var t = texteSource(s) || mot('sansSource');
    return '<p class="ob-source' + (o.surPhoto ? ' ob-source--photo' : '') + '"' + (o.id ? ' id="' + esc(o.id) + '"' : '') + '>' + esc(t) + '</p>';
  }

  /* ---------- Glyphes pleins : la liste fermée du § 4.16 (13 glyphes ; la flèche de marée a deux sens) ---------- */
  var G = {
    retour: '<path d="M15 4.5 7.5 12l7.5 7.5"/>',
    suite: '<path d="M9 4.5 16.5 12 9 19.5"/>',
    croix: '<path d="M6 6l12 12M18 6 6 18"/>',
    pause: '<rect x="6" y="4.5" width="4.2" height="15" rx="1.4" class="p"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" class="p"/>',
    lecture: '<path class="p" d="M8 5.2v13.6c0 .9 1 1.5 1.8 1l10.6-6.8c.7-.5.7-1.5 0-2L9.8 4.2C9 3.7 8 4.3 8 5.2z"/>',
    menu: '<circle class="p" cx="5" cy="12" r="2.1"/><circle class="p" cx="12" cy="12" r="2.1"/><circle class="p" cx="19" cy="12" r="2.1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle class="p" cx="12" cy="7.6" r="1.5"/>',
    cadenas: '<path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><rect class="p" x="4.8" y="10" width="14.4" height="10.5" rx="2.6"/>',
    'maree-montante': '<path d="M12 19.5V5M6 10.5 12 4.5l6 6"/>',
    'maree-descendante': '<path d="M12 4.5V19M6 13.5l6 6 6-6"/>',
    loupe: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.6 15.6 4.6 4.6"/>',
    partage: '<path d="M12 14.5V3.8M7.6 8 12 3.6 16.4 8"/><path d="M5.5 11.5v7.2c0 .9.7 1.6 1.6 1.6h9.8c.9 0 1.6-.7 1.6-1.6v-7.2"/>',
    coche: '<path d="m4.8 12.6 4.6 4.6L19.4 7.2"/>',
    /* Treizième glyphe (lot Ambiance, tour 6, demandé par l'intégrateur) : nuage barré du médaillon hors ligne. */
    'hors-ligne': '<path d="M7.2 18.5h10a3.8 3.8 0 0 0 .9-7.5 6 6 0 0 0-10.6-2 4.8 4.8 0 0 0-.3 9.5z"/><path d="M4 4l16 16"/>'
  };
  function glyphe(nom, o) {
    var g = G[nom];
    if (!g) return '';
    o = o || {};
    return '<svg class="ob-glyphe ob-glyphe--' + nom + (o.classe ? ' ' + o.classe : '') + '" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' + g + '</svg>';
  }

  /* ---------- Pictos et médaillons (§ 4.3) ---------- */
  var DEFAUT = ['assets/fiche/houle.webp', 'peint'];
  function picto(nom) {
    var p = PICTOS[nom];
    return p ? { src: p[0], forme: p[1], connu: true } : { src: DEFAUT[0], forme: DEFAUT[1], connu: false };
  }
  var TAILLES_MEDAL = { xs: 24, s: 32, sm: 36, m: 44, l: 64, xl: 72 };
  /* medal('chiffres/houle', { taille: 's', actif, danger, alt, chargement }) ; medal(null, { photo: src, alt }) */
  function medal(nom, o) {
    o = o || {};
    var t = TAILLES_MEDAL[o.taille] ? o.taille : 'm', px = TAILLES_MEDAL[t];
    var cls = 'ob-medal ob-medal--' + t + (o.actif ? ' ob-medal--actif' : '') + (o.danger ? ' ob-medal--danger' : '') + (o.classe ? ' ' + o.classe : '');
    if (o.chargement) return '<span class="' + cls + ' ob-medal--chargement" aria-hidden="true"></span>';
    var src, forme;
    if (o.photo) { src = texte(o.photo); forme = 'photo'; }
    else { var p = picto(nom); src = p.src; forme = p.forme === 'scene' ? 'peint' : p.forme; }
    if (!src) return '<span class="' + cls + ' ob-medal--manque" aria-hidden="true"></span>';
    var alt = texte(o.alt);
    return '<span class="' + cls + ' ob-medal--' + forme + '"' + (alt ? '' : ' aria-hidden="true"') + (nom ? ' data-picto="' + esc(nom) + '"' : '') + '>' +
      '<img src="' + esc(src) + '" alt="' + esc(alt) + '" width="' + px + '" height="' + px + '" decoding="async"' + (o.eager ? '' : ' loading="lazy"') + ' draggable="false"></span>';
  }
  /* Médaillon avec libellé (§ 4.3) : bouton si o.action, sinon simple bloc. */
  function medalLib(nom, o) {
    o = o || {};
    var lib = texte(o.libelle), sous = texte(o.sous);
    var corps = medal(nom, { taille: o.taille || 'l', actif: o.actif, chargement: o.chargement }) +
      (lib ? '<span class="ob-medal-lib__lib">' + esc(lib) + '</span>' : '') + (sous ? '<span class="ob-medal-lib__sous">' + esc(sous) + '</span>' : '');
    var st = o.rang != null ? ' style="--i:' + (+o.rang || 0) + '"' : '';
    return o.action
      ? '<button type="button" class="ob-medal-lib"' + st + (o.actif ? ' aria-pressed="true"' : ' aria-pressed="false"') + attrs(o.attrs) + '>' + corps + '</button>'
      : '<span class="ob-medal-lib"' + st + '>' + corps + '</span>';
  }
  /* Attributs supplémentaires fournis par l'écran (data-*, aria-*, href…) : objet { nom: valeur }. */
  function attrs(a) {
    if (!a || typeof a !== 'object') return '';
    var s = '';
    for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k) && /^(data-[\w-]+|aria-[\w-]+|href|id|name|value|target|rel)$/.test(k) && vrai(a[k])) s += ' ' + k + '="' + esc(a[k]) + '"';
    return s;
  }

  /* ---------- Bande de houle (§ 4.2, § 5.3) : animée seulement par une donnée réelle et sourcée ---------- */
  var VAGUE_A = 'M0 14 C50 4 100 4 150 14 S250 24 300 14 S400 4 450 14 S550 24 600 14 S700 4 750 14 S850 24 900 14 S1000 4 1050 14 S1150 24 1200 14 V28 H0 Z';
  var VAGUE_B = 'M0 17 C75 9 150 9 225 17 S375 25 450 17 S600 9 675 17 S825 25 900 17 S1050 9 1125 17 S1275 25 1350 17 V28 H0 Z';
  /* houle({ periode (s), hauteur (m), source }) : vivante seulement avec une période, une hauteur ET une source. */
  function houle(d) {
    d = d || {};
    var p = +d.periode, h = +d.hauteur, vivante = isFinite(p) && p > 0 && isFinite(h) && h >= 0 && !!texteSource(d.source) && !d.chargement && !d.erreur;
    var st = '';
    if (vivante) {
      var per = Math.min(18, Math.max(5, p)), ech = Math.min(1.6, 0.4 + h * 0.4);
      st = ' style="--houle-periode:' + per + 's;--houle-hauteur:' + Math.round(ech * 100) / 100 + '"';
    }
    return '<div class="ob-houle"' + (vivante ? ' data-vivante=""' : '') + st + ' aria-hidden="true">' +
      '<svg class="ob-houle__trace ob-houle__trace--arriere" viewBox="0 0 1350 28" preserveAspectRatio="none"><path d="' + VAGUE_B + '"/></svg>' +
      '<svg class="ob-houle__trace ob-houle__trace--avant" viewBox="0 0 1200 28" preserveAspectRatio="none"><path d="' + VAGUE_A + '"/></svg></div>';
  }

  /* ---------- Jauge de danger (§ 4.15) : toujours avec « 3 sur 4 » écrit ---------- */
  function jauge(n, o) {
    o = o || {};
    var v = Math.round(+n);
    if (!isFinite(v) || v < 0 || v > 4) return '';
    var segs = '';
    for (var i = 0; i < 4; i++) segs += '<span class="ob-jauge__seg' + (i < v ? ' ob-jauge__seg--plein' : '') + '" style="--i:' + i + '"></span>';
    return '<span class="ob-jauge' + (o.surPhoto ? ' ob-jauge--photo' : '') + '" role="img" aria-label="' + esc(mot('danger', [v])) + '"><span class="ob-jauge__segs" aria-hidden="true">' + segs +
      '</span><span class="ob-jauge__txt ob-num" aria-hidden="true">' + esc(mot('surQuatre', [v])) + '</span></span>';
  }

  /* ---------- Chiffres et leur source (§ 4.15, critères 16★ et 17) ---------- */
  /* chiffre({ picto: 'chiffres/houle', libelle, valeur, unite, decimales, jauge }) : '' si la valeur manque. */
  function chiffre(c) {
    if (!c || typeof c !== 'object') return '';
    var lib = texte(c.libelle), val;
    if (c.jauge != null) { val = jauge(c.jauge, { surPhoto: c.surPhoto }); if (!val) return ''; }
    else {
      var n = nombre(c.valeur, c.decimales);
      if (!n) return '';
      val = '<span class="ob-chiffre__val ob-num">' + esc(n) + (texte(c.unite) ? '<small class="ob-unite">' + esc(c.unite) + '</small>' : '') + '</span>';
    }
    return '<div class="ob-chiffre">' + medal(c.picto || 'chiffres/houle', { taille: 'sm' }) +
      '<span class="ob-chiffre__txt">' + (lib ? '<span class="ob-chiffre__lib">' + esc(lib) + '</span>' : '') + val + '</span></div>';
  }
  /* chiffres({ items: [...], source, indicatif, saison, surPhoto, chargement, erreur }) : la rangée et sa source,
     obligatoire. Erreur : « Conditions indisponibles pour l'instant » et la saison habituelle. Vide : rien. */
  function chiffres(d) {
    d = d || {};
    var ph = d.surPhoto ? ' ob-chiffres--photo' : '';
    if (d.chargement) return squel('chiffres-3');
    if (d.erreur) return erreur({ genre: 'conditions', saison: d.saison, surPhoto: d.surPhoto });
    var items = Array.isArray(d.items) ? d.items : [], html = '';
    for (var i = 0; i < items.length && i < 4; i++) html += chiffre(Object.assign({}, items[i], { surPhoto: d.surPhoto }));
    if (!html) return '';
    return '<div class="ob-chiffres' + ph + '" data-ob-bloc=""><div class="ob-chiffres__liste">' + html + '</div>' +
      '<div class="ob-chiffres__pied">' + source(d.source, { surPhoto: d.surPhoto }) +
      (d.indicatif ? '<span class="ob-pastille ob-pastille--indicatif"><span class="ob-pastille__corps">' + esc(mot('indicatif')) + '</span></span>' : '') + '</div></div>';
  }

  /* ---------- Mention « Scène illustrée » et crédit (i) (§ 4.15, § 10.1) ---------- */
  function mention(o) {
    o = o || {};
    if (o.credit) {
      var c = texte(o.credit);
      if (!c) return '';
      var i = id('credit');
      return '<span class="ob-mention-credit"><button type="button" class="ob-mention ob-mention--credit" aria-expanded="false" aria-controls="' + i + '" aria-label="' + esc(mot('credit')) + '">' +
        glyphe('info') + '</button><span class="ob-mention ob-mention__texte" id="' + i + '" hidden>' + esc(c) + '</span></span>';
    }
    if (o.membre) return '<span class="ob-mention">' + esc(mot('photoMembre')) + (texte(o.membre) && o.membre !== true ? ' · ' + esc(o.membre) : '') + '</span>';
    return '<span class="ob-mention">' + esc(mot('scene')) + '</span>';
  }

  /* ---------- Squelettes (§ 4.9) : une variante par gabarit, aux dimensions du contenu ---------- */
  var GABARITS = { 'carte-img-portrait': 1, 'carte-img-mini': 1, 'carte-img-paysage': 1, 'carte-img-large': 1, 'ligne-spot': 1, 'medals-6': 1, 'chiffres-3': 1, hero: 1, pastille: 1 };
  function squel(g) {
    var gab = GABARITS[g] ? g : 'carte-img-portrait', inner = '';
    if (gab === 'medals-6') for (var i = 0; i < 6; i++) inner += '<span class="ob-squel__rond"></span>';
    else if (gab === 'chiffres-3') for (var j = 0; j < 3; j++) inner += '<span class="ob-squel__chiffre"><span class="ob-squel__rond"></span><span class="ob-squel__ligne"></span></span>';
    else if (gab === 'ligne-spot') inner = '<span class="ob-squel__vignette"></span><span class="ob-squel__lignes"><span class="ob-squel__ligne"></span><span class="ob-squel__ligne ob-squel__ligne--courte"></span></span>';
    return '<div class="ob-squel ob-squel--' + gab + '" role="status" aria-label="' + esc(mot('chargement')) + '">' + inner + '</div>';
  }

  /* ---------- Boutons (§ 4.7) ---------- */
  /* btn({ genre: principal|lecture|clair|secondaire|texte|rond|danger, texte, sous, photos[], picto, glyphe, label,
           etat: occupe|desactive, raison, progression (0..1), attrs, href }) */
  function btn(b) {
    b = b || {};
    var g = { principal: 1, lecture: 1, clair: 1, secondaire: 1, texte: 1, rond: 1, danger: 1 }[b.genre] ? b.genre : 'principal';
    var t = texte(b.texte), lab = texte(b.label), occupe = b.etat === 'occupe', off = b.etat === 'desactive' || b.chargement;
    var corps;
    if (g === 'rond') {
      corps = b.glyphe ? glyphe(b.glyphe) : medal(b.picto || 'actions/coeur', { taille: b.taille || 's' });
      if (!lab) lab = t;
    } else if (g === 'lecture') {
      var ph = Array.isArray(b.photos) ? b.photos.slice(0, 3) : [], pile = '';
      for (var i = 0; i < ph.length; i++) if (texte(ph[i])) pile += medal(null, { photo: ph[i], taille: 'm' });
      var prog = +b.progression, anneau = isFinite(prog) && prog > 0 ? '<svg class="ob-btn__anneau" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" pathLength="100" style="stroke-dashoffset:' + Math.round(100 - Math.min(1, prog) * 100) + '"/></svg>' : '';
      corps = (pile ? '<span class="ob-btn__photos" aria-hidden="true">' + pile + '</span>' : '') +
        '<span class="ob-btn__textes"><span class="ob-btn__titre">' + esc(t || '') + '</span>' + (texte(b.sous) ? '<span class="ob-btn__sous">' + esc(b.sous) + '</span>' : '') + '</span>' +
        '<span class="ob-btn__lire" aria-hidden="true">' + anneau + glyphe('lecture') + '</span>';
    } else {
      corps = (b.picto ? medal(b.picto, { taille: 's' }) : b.glyphe ? glyphe(b.glyphe) : '') + '<span class="ob-btn__lib">' + esc(t) + '</span>';
    }
    if (occupe) corps += '<span class="ob-btn__points" aria-hidden="true"><i></i><i></i><i></i></span>';
    var cls = 'ob-btn ob-btn--' + g + (occupe ? ' ob-btn--occupe' : '') + (b.classe ? ' ' + b.classe : '');
    var a = (lab ? ' aria-label="' + esc(lab) + '"' : '') + (occupe ? ' aria-busy="true"' : '') + attrs(b.attrs);
    var raisonId = off && texte(b.raison) ? id('raison') : '';
    var el = b.href && !off
      ? '<a class="' + cls + '" href="' + esc(b.href) + '"' + a + '>' + corps + '</a>'
      : '<button type="button" class="' + cls + '"' + a + (off ? ' disabled' : '') + (raisonId ? ' aria-describedby="' + raisonId + '"' : '') + '>' + corps + '</button>';
    return raisonId ? '<span class="ob-btn-bloc">' + el + '<span class="ob-btn__raison" id="' + raisonId + '">' + esc(b.raison) + '</span></span>' : el;
  }

  /* ---------- Pastilles (§ 4.6) ---------- */
  /* pastille({ genre: filtre|donnee|verdict|retirable|surPhoto, texte, picto, actif, valeur, unite, verdict: bon|possible|non, source, attrs }) */
  function pastille(p) {
    p = p || {};
    if (p.chargement) return squel('pastille');
    var g = p.genre || 'filtre', t = texte(p.texte);
    if (g === 'verdict') {
      var v = { bon: 'bon', possible: 'possible', non: 'non' }[p.verdict];
      if (!v || p.erreur) return '';
      var mots = { bon: mot('bon'), possible: mot('possible'), non: mot('pasAujourdhui') };
      return '<span class="ob-verdict" data-ob-bloc=""><span class="ob-pastille ob-pastille--verdict ob-pastille--' + v + '"><span class="ob-pastille__corps">' + esc(mots[v]) + '</span></span>' + source(p.source) + '</span>';
    }
    if (g === 'donnee') {
      var n = nombre(p.valeur, p.decimales);
      if (!n && !t) return '';
      return '<span class="ob-pastille ob-pastille--donnee' + (p.surPhoto ? ' ob-pastille--sur-photo' : '') + '"><span class="ob-pastille__corps">' + (p.picto ? medal(p.picto, { taille: 'xs' }) : '') +
        (t ? '<span>' + esc(t) + '</span>' : '') + (n ? ' <b class="ob-num">' + esc(n) + (texte(p.unite) ? '<small class="ob-unite">' + esc(p.unite) + '</small>' : '') + '</b>' : '') +
        (p.source ? '<span class="ob-source ob-source--inline">' + esc(texteSource(p.source, p.court)) + '</span>' : '') + '</span></span>';
    }
    if (!t) return '';
    if (g === 'retirable') {
      return '<span class="ob-pastille ob-pastille--retirable"><span class="ob-pastille__corps"><span>' + esc(t) + '</span>' +
        '<button type="button" class="ob-pastille__retirer" aria-label="' + esc(mot('retirer', [t])) + '"' + attrs(p.attrs) + '>' + glyphe('croix') + '</button></span></span>';
    }
    if (g === 'surPhoto') return '<span class="ob-pastille ob-pastille--sur-photo"><span class="ob-pastille__corps">' + (p.picto ? medal(p.picto, { taille: 'xs' }) : '') + '<span>' + esc(t) + '</span></span></span>';
    return '<button type="button" class="ob-pastille ob-pastille--filtre" aria-pressed="' + (p.actif ? 'true' : 'false') + '"' + attrs(p.attrs) + '><span class="ob-pastille__corps">' +
      (p.picto ? medal(p.picto, { taille: 's' }) : '') + '<span>' + esc(t) + '</span></span></button>';
  }

  /* ---------- Images : chaîne de repli dans la même boîte (§ 4.1, § 4.4) ---------- */
  function scenePeinte(sport) { return picto('scenes/' + (PICTOS['scenes/' + sport] ? sport : 'all')).src; }
  function image(d, cls, o) {
    var liste = [].concat(d.images || d.image || []).map(texte).filter(Boolean);
    var repli = scenePeinte(d.sport);
    var src = liste[0] || repli, suite = liste.slice(1, 3).concat(liste[0] === repli ? [] : [repli]);
    var alt = texte(d.alt) || (texte(d.lieu) ? mot('photoDe', [d.lieu]) : '');
    return '<img class="' + cls + '" src="' + esc(src) + '" alt="' + esc(alt) + '"' + (suite.length ? ' data-replis="' + esc(suite.join('|')) + '"' : '') +
      (o.eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"') + ' decoding="async" draggable="false">';
  }
  function dom(d) { return /^#[0-9a-f]{3,8}$/i.test(texte(d.dom)) ? ' style="--dom:' + d.dom + '"' : ''; }

  /* ---------- Grand visuel héros (§ 4.1) ---------- */
  /* hero({ taille: plein|fiche|bandeau|compact, images, alt, lieu, dom, sport, scene, credit, kicker, titre, phrase,
            faits: [chiffre…], source, houle: { periode, hauteur }, action: { …btn }, retour, actions: [{ glyphe|picto, label, attrs }],
            chargement, erreur }) */
  function hero(d) {
    d = d || {};
    var t = { plein: 1, fiche: 1, bandeau: 1, compact: 1 }[d.taille] ? d.taille : 'fiche';
    var cls = 'ob-hero ob-hero--' + t + ' ob-immersion';
    if (d.chargement) return '<section class="' + cls + ' ob-hero--chargement"' + dom(d) + ' aria-busy="true">' + squel('hero') + houle({}) + '</section>';
    var dd = d.erreur ? { sport: d.sport, alt: '' } : d;
    var haut = '';
    if (d.retour) haut += btn({ genre: 'rond', glyphe: 'retour', label: mot('retour'), classe: 'ob-btn--verre', attrs: d.retour.attrs || { 'data-ob-action': 'retour' } });
    haut += '<span class="ob-hero__espace"></span>';
    (Array.isArray(d.actions) ? d.actions : []).slice(0, 3).forEach(function (a) {
      if (a && (a.glyphe || a.picto) && texte(a.label)) haut += btn({ genre: 'rond', glyphe: a.glyphe, picto: a.picto, label: a.label, classe: 'ob-btn--verre', attrs: a.attrs });
    });
    var ment = d.erreur ? '' : d.scene ? mention() : d.credit ? mention({ credit: d.credit }) : '';
    var compact = t === 'bandeau' || t === 'compact';
    var faits = compact || d.erreur ? '' : chiffres({ items: d.faits, source: d.source, surPhoto: true });
    var hv = d.erreur ? {} : Object.assign({}, d.houle || {}, { source: d.source });
    var hh = houle(hv), vivante = hh.indexOf('data-vivante') > 0;
    var tx = '';
    if (texte(d.kicker) && t !== 'compact') tx += '<p class="ob-hero__kicker">' + esc(d.kicker) + '</p>';
    if (texte(d.titre)) tx += '<h1 class="ob-hero__titre">' + titre(d.titre) + '</h1>';
    if (texte(d.phrase) && !compact) tx += '<p class="ob-hero__phrase">' + esc(d.phrase) + '</p>';
    var bas = (tx ? '<div class="ob-hero__texte">' + tx + '</div>' : '') + (faits ? '<div class="ob-hero__faits">' + faits + '</div>' : '') +
      (vivante && !faits ? source(d.source, { surPhoto: true }) : '') +
      (d.action && !compact && !d.erreur ? '<div class="ob-hero__action">' + btn(d.action) + '</div>' : '');
    return '<section class="' + cls + '"' + dom(d) + ' data-ob-bloc="">' + image(dd, 'ob-hero__img ob-kb', { eager: true }) +
      '<div class="ob-voile ob-voile--haut" aria-hidden="true"></div>' +
      '<div class="ob-hero__haut">' + haut + '</div>' + (ment ? '<div class="ob-hero__mention">' + ment + '</div>' : '') +
      (bas ? '<div class="ob-hero__bas"><div class="ob-voile" aria-hidden="true"></div>' + bas + '</div>' : '') + hh + '</section>';
  }

  /* ---------- Carte image (§ 4.4) ---------- */
  /* carteImg({ format: portrait|mini|paysage|large|cine, images, alt, lieu, sport, scene, kicker, titre, phrase,
                donnee: { picto, texte, valeur, unite, source }, favori, id, attrs, label, chargement, erreur }) */
  var FORMATS = { portrait: 1, mini: 1, paysage: 1, large: 1, cine: 1 };
  function carteImg(d) {
    d = d || {};
    var f = FORMATS[d.format] ? d.format : 'portrait';
    if (d.chargement) return squel('carte-img-' + (f === 'cine' ? 'large' : f));
    var dd = d.erreur ? { sport: d.sport } : d;
    var tit = texte(d.titre), lieu = texte(d.lieu) || tit;
    /* Un seul arrêt pour le lecteur d'écran (§ 11) : « Uluwatu, Indonésie, Eau 27 °C, normale de décembre ». */
    var dn = d.donnee && !d.erreur ? [texte(d.donnee.texte), nombre(d.donnee.valeur, d.donnee.decimales) + (texte(d.donnee.unite) ? ' ' + d.donnee.unite : '')].join(' ').trim() : '';
    var etiquette = texte(d.label) || [tit.replace(/\*/g, ''), texte(d.kicker), dn, dn ? texteSource(d.donnee.source) : ''].filter(Boolean).join(', ');
    var don = !d.erreur && d.donnee ? pastille(Object.assign({ genre: 'donnee', surPhoto: true, court: f === 'portrait' || f === 'mini' }, d.donnee, (f === 'portrait' || f === 'mini') && d.donnee.picto ? { texte: '' } : {})) : '';
    var coeur = lieu && !d.sansCoeur ? '<button type="button" class="ob-carte-img__coeur' + (d.favori ? ' ob-carte-img__coeur--plein' : '') + '" aria-pressed="' + (d.favori ? 'true' : 'false') + '" aria-label="' +
      esc(mot(d.favori ? 'enregistre' : 'enregistrer', [lieu])) + '"' + (d.id ? ' data-ob-fav="' + esc(d.id) + '"' : '') + '>' + medal('actions/coeur', { taille: 's' }) + '</button>' : '';
    var tx = (texte(d.kicker) ? '<p class="ob-carte-img__kick">' + esc(d.kicker) + '</p>' : '') + (tit ? '<h3 class="ob-carte-img__titre">' + titre(tit) + '</h3>' : '') +
      (texte(d.phrase) && f !== 'mini' ? '<p class="ob-carte-img__phrase">' + esc(d.phrase) + '</p>' : '');
    var lien = etiquette ? '<button type="button" class="ob-carte-img__lien" aria-label="' + esc(etiquette) + '"' + (d.id ? ' data-ob-spot="' + esc(d.id) + '"' : '') + attrs(d.attrs) + '></button>' : '';
    var lecture = f === 'cine' ? '<span class="ob-carte-img__lecture" aria-hidden="true">' + glyphe('lecture') + '</span>' : '';
    return '<article class="ob-carte-img ob-carte-img--' + f + ' ob-immersion"' + dom(d) + '>' + image(dd, 'ob-carte-img__img', {}) +
      '<div class="ob-voile" aria-hidden="true"></div>' + lien + lecture +
      ((don || coeur) ? '<div class="ob-carte-img__haut">' + (don || '<span></span>') + coeur + '</div>' : '') +
      (d.scene && !d.erreur ? '<div class="ob-carte-img__mention">' + mention() + '</div>' : '') +
      (tx ? '<div class="ob-carte-img__texte">' + tx + '</div>' : '') + '</article>';
  }
  /* Carte de fin de rangée : planète peinte, « Voir tous les spots ». */
  function carteFin(o) {
    o = o || {};
    return '<button type="button" class="ob-carte-fin"' + attrs(o.attrs) + '><img src="' + esc(picto('ui/planete-fin').src) + '" alt="" loading="lazy" decoding="async">' +
      '<span class="ob-carte-fin__txt">' + esc(texte(o.texte) || mot('voirTous')) + '</span>' + glyphe('suite') + '</button>';
  }

  /* ---------- Rangée à aimantation (§ 4.5) ---------- */
  /* rangee({ titre, toutVoir: { attrs } | false, source, cartes: [html…] | [données de carteImg…], fin: { … } | false, chargement, erreur, format }) */
  function rangee(d) {
    d = d || {};
    var tid = id('rangee'), sid = d.source ? id('src') : '';
    var tete = texte(d.titre) ? '<div class="ob-rangee__tete"><h2 class="ob-rangee__titre" id="' + tid + '">' + titre(d.titre) + '</h2>' +
      (d.toutVoir ? '<button type="button" class="ob-rangee__tout"' + attrs(d.toutVoir.attrs) + '>' + esc(mot('toutVoir')) + '</button>' : '') + '</div>' : '';
    var f = FORMATS[d.format] ? d.format : 'portrait', items = '';
    if (d.chargement) { for (var i = 0; i < 3; i++) items += '<div role="listitem">' + squel('carte-img-' + f) + '</div>'; }
    else if (d.erreur) return '<section class="ob-rangee" data-ob-bloc="">' + tete + erreur({ action: d.reessayer }) + '</section>';
    else {
      (Array.isArray(d.cartes) ? d.cartes : []).forEach(function (c) {
        var h = typeof c === 'string' ? c : carteImg(Object.assign({ format: f }, c));
        if (h) items += '<div class="ob-rangee__item" role="listitem">' + h + '</div>';
      });
      if (!items) return '';
      if (d.fin !== false) items += '<div class="ob-rangee__item" role="listitem">' + carteFin(d.fin) + '</div>';
    }
    return '<section class="ob-rangee ob-rangee--' + f + '" data-ob-bloc=""' + (tete ? ' aria-labelledby="' + tid + '"' : '') + '>' + tete +
      (sid ? source(d.source, { id: sid }) : '') +
      '<div class="ob-rangee__liste" role="list"' + (sid ? ' aria-describedby="' + sid + '"' : '') + (d.chargement ? ' aria-busy="true"' : '') + '>' + items + '</div></section>';
  }

  /* ---------- Poulpy vivant (§ 6.3) : boucle avec transparence, image fixe de repli ----------
     poulpyVivant(pose, { taille, classe, present, une }) rend le HTML d'un Poulpy de taille FIXE (largeur et hauteur posées :
     rien ne bouge après le rendu). Boucle connue : <video muted playsinline loop preload="none"> avec la source .mov
     (HEVC avec alpha, iOS et Safari) puis la source .webm (VP9 avec alpha, Chrome et Android), et l'affiche WebP de la
     pose. Sans boucle (pointe) ou avec « réduire les animations » : l'image fixe seulement. La lecture ne part que si
     l'élément est à l'écran et l'app au premier plan (suivreVivants, plus bas). */
  var POSES = { salut: 1, content: 1, pointe: 1, reflechit: 1, carte: 1, raconte: 1, inquiet: 1, endormi: 1 };
  var BOUCLES = { salut: 1, content: 1, reflechit: 1, carte: 1, raconte: 1, inquiet: 1, endormi: 1 }; /* pointe : image fixe */
  function poseSrc(p) { return 'assets/poulpy/poses/' + (POSES[p] ? p : 'salut') + '.webp'; }
  function boucleSrc(p, ext) { return 'assets/poulpy/boucles/' + p + '.' + ext; }
  function poulpyVivant(pose, o) {
    o = o || {};
    var p = POSES[pose] ? pose : 'salut', t = Math.max(16, Math.min(512, Math.round(+o.taille || 96)));
    var commun = ' class="ob-poulpy-vivant' + (texte(o.classe) ? ' ' + esc(o.classe) : '') + '" data-pose="' + p + '" width="' + t + '" height="' + t +
      '" style="width:' + t + 'px;height:' + t + 'px"' + (o.present ? ' data-ob-poulpy-present=""' : '') + ' aria-hidden="true"';
    if (!BOUCLES[p] || reduit()) return '<img' + commun + ' src="' + poseSrc(p) + '" alt="" decoding="async"' + (o.une ? '' : ' loading="lazy"') + '>';
    return '<video' + commun + ' muted playsinline webkit-playsinline' + (o.une ? ' data-ob-une=""' : ' loop') + ' preload="' + (o.une ? 'auto' : 'none') +
      '" poster="' + poseSrc(p) + '" disablepictureinpicture disableremoteplayback tabindex="-1">' +
      '<source src="' + boucleSrc(p, 'mov') + '" type=\'video/quicktime; codecs="hvc1"\' />' +
      '<source src="' + boucleSrc(p, 'webm') + '" type="video/webm" /></video>';
  }
  /* poulpyJoue(img, nom, repli) : la réaction jouée par la boucle de la pose (§ 6.4), sur l'image d'un Poulpy déjà à l'écran
     (bouton de la barre, médaillon d'un toast, mini-Poulpy). Une vidéo posée exactement sur l'image (position absolue,
     même boîte, même disque de fond), jouée une fois jusqu'au bout (5 s au plus), puis retirée : l'image revient. Si elle ne démarre
     pas dans les 700 ms (premier chargement, lecture refusée), elle est retirée et repli() joue le mouvement CSS.
     Rend false (rien n'est posé) sans boucle pour ce nom ou avec « réduire les animations ». */
  var jeuEnCours = null;
  function poulpyJoue(img, nom, repli) {
    if (!D || !img || img.tagName !== 'IMG' || !img.parentNode || !BOUCLES[nom] || reduit()) return false;
    if (jeuEnCours) jeuEnCours();
    var v = noeud(poulpyVivant(nom, { taille: Math.max(img.offsetWidth, img.offsetHeight) || 56, une: true }));
    if (!v || v.tagName !== 'VIDEO') return false;
    var cs = W.getComputedStyle(img), st = v.style;
    v.classList.add('ob-poulpy-reaction');
    st.left = img.offsetLeft + 'px'; st.top = img.offsetTop + 'px'; st.width = img.offsetWidth + 'px'; st.height = img.offsetHeight + 'px';
    st.borderRadius = cs.borderRadius; st.padding = cs.padding; st.backgroundImage = cs.backgroundImage; st.backgroundColor = cs.backgroundColor;
    img.parentNode.insertBefore(v, img.nextSibling);
    var parti = false, fini = false, t1 = 0, t2 = 0;
    function finir() {
      if (fini) return; fini = true; if (jeuEnCours === finir) jeuEnCours = null;
      W.clearTimeout(t1); W.clearTimeout(t2);
      img.style.visibility = '';
      try { v.pause(); } catch (e) { /* rien */ }
      if (v.parentNode) v.parentNode.removeChild(v);
    }
    function rate() { if (!parti) { finir(); if (typeof repli === 'function') repli(); } }
    jeuEnCours = finir;
    v.addEventListener('playing', function () { if (fini) return; parti = true; img.style.visibility = 'hidden'; });
    v.addEventListener('ended', finir);
    t1 = W.setTimeout(rate, 700);
    /* Jouée jusqu'au bout (ended) : les boucles durent environ 4,2 s ; 5 s est un filet si « ended » ne vient pas. */
    t2 = W.setTimeout(finir, 5000);
    var pr; try { pr = v.play(); } catch (e) { pr = null; }
    if (pr && pr.catch) pr.catch(rate);
    return true;
  }
  /* Le format que le navigateur choisira (même ordre que les sources) : sert au préchargement. */
  function boucleChoisie(p) {
    if (!BOUCLES[p] || !D || !D.createElement) return '';
    var v = D.createElement('video'), mov = v.canPlayType && v.canPlayType('video/quicktime; codecs="hvc1"');
    return boucleSrc(p, mov ? 'mov' : 'webm');
  }
  /* Lecture à l'écran seulement : un IntersectionObserver par document, des vidéos suivies par une collection vivante
     (getElementsByClassName) relue à chaque lot de mutations, pause quand l'app passe en arrière-plan. */
  var vivSuivies = [], vivIo = null;
  function vivJouer(v, oui) {
    if (oui && !reduit() && !D.hidden && v.isConnected) {
      var pr; try { pr = v.play(); } catch (e) { pr = null; }
      if (pr && pr.catch) pr.catch(function () { /* lecture refusée : l'affiche reste */ });
    } else {
      try { v.pause(); } catch (e) { /* rien */ }
      if (reduit()) { try { v.currentTime = 0; } catch (e) { /* rien */ } }
    }
  }
  function vivRelire() {
    if (!D || !D.getElementsByClassName) return;
    vivSuivies = vivSuivies.filter(function (v) { if (v.isConnected) return true; if (vivIo) vivIo.unobserve(v); vivJouer(v, false); return false; });
    var l = D.getElementsByClassName('ob-poulpy-vivant');
    for (var i = 0; i < l.length; i++) {
      var v = l[i];
      if (v.tagName !== 'VIDEO' || v.hasAttribute('data-ob-une') || vivSuivies.indexOf(v) >= 0) continue;
      vivSuivies.push(v);
      if (vivIo) vivIo.observe(v);
    }
  }
  function vivTous() { vivSuivies.forEach(function (v) { vivJouer(v, v.__obVu); }); }
  function suivreVivants() {
    if (!D || !D.addEventListener || !W.IntersectionObserver) return;
    vivIo = new W.IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.__obVu = e.isIntersecting; vivJouer(e.target, e.isIntersecting); });
    }, { threshold: 0.35 });
    var go = function () {
      vivRelire();
      if (W.MutationObserver) new W.MutationObserver(vivRelire).observe(D.body, { childList: true, subtree: true });
    };
    if (D.body) go(); else D.addEventListener('DOMContentLoaded', go);
    D.addEventListener('visibilitychange', vivTous);
    try { W.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', vivTous); } catch (e) { /* vieux moteur */ }
    if (W.MutationObserver) {
      var lance = function () { if (D.body) new W.MutationObserver(vivTous).observe(D.body, { attributes: true, attributeFilter: ['class'] }); };
      if (D.body) lance(); else D.addEventListener('DOMContentLoaded', lance);
    }
  }
  suivreVivants();

  /* ---------- États (§ 4.11, § 4.12) ---------- */
  /* Poulpy de chaque état (§ 4.11) : endormi hors ligne, inquiet sur une erreur, reflechit quand rien n'est trouvé,
     carte quand Voyages est vide, raconte quand la Tribu est vide. */
  var POSE_ETAT = { 'hors-ligne': 'endormi', erreur: 'inquiet', 'erreur-serveur': 'inquiet', 'erreur-carte': 'inquiet', 'rien-trouve': 'reflechit',
    'vide-voyages': 'carte', 'vide-tribu': 'raconte', 'profil-sans-favori': 'carte' };
  /* vide({ scene: 'rien-trouve', titre, phrase, action: { …btn } }) : jamais « 0 », jamais d'encadré pointillé. */
  function vide(d) {
    d = d || {};
    if (!texte(d.titre) && !texte(d.phrase)) return '';
    var nom = texte(d.scene) || 'rien-trouve', sc = picto('etats/' + nom).src;
    return '<section class="ob-vide" data-ob-bloc=""><div class="ob-vide__scene"><img class="ob-vide__img" src="' + esc(sc) + '" alt="" width="1080" height="810" loading="lazy" decoding="async">' +
      poulpyVivant(POSE_ETAT[nom] || 'carte', { taille: 96, classe: 'ob-vide__poulpy', present: true }) + '</div>' +
      (texte(d.titre) ? '<h2 class="ob-vide__titre">' + titre(d.titre) + '</h2>' : '') + (texte(d.phrase) ? '<p class="ob-vide__phrase">' + esc(d.phrase) + '</p>' : '') +
      (d.action && texte(d.action.texte) ? '<div class="ob-vide__action">' + btn(Object.assign({ genre: 'principal' }, d.action)) + '</div>' : '') + '</section>';
  }
  /* erreur({ phrase, action }) ; erreur({ genre: 'conditions', saison }) : jamais de terme technique. */
  function erreur(d) {
    d = d || {};
    if (d.genre === 'conditions') {
      return '<div class="ob-erreur ob-erreur--conditions' + (d.surPhoto ? ' ob-erreur--photo' : '') + '" role="status"><p class="ob-erreur__phrase">' + esc(mot('conditionsKo')) + '</p>' +
        (texte(d.saison) ? '<p class="ob-erreur__saison">' + esc(mot('saison', [d.saison])) + '</p>' : '') + '</div>';
    }
    var a = Object.assign({ genre: 'secondaire', texte: mot('reessayer') }, d.action || {});
    /* Pleine page (erreur({ scene: true, titre, phrase, action })) : la scène peinte assets/etats/erreur.webp (la cabane)
       et Poulpy inquiet, comme les états vides ; sinon la ligne compacte. */
    if (d.scene) return '<div role="alert">' + vide({ scene: 'erreur', titre: texte(d.titre) || texte(d.phrase) || mot('erreur'), phrase: texte(d.titre) ? d.phrase : '', action: Object.assign({}, a, { genre: 'principal' }) }) + '</div>';
    return '<div class="ob-erreur" role="alert">' + poulpyVivant('inquiet', { taille: 56, classe: 'ob-erreur__poulpy', present: true }) +
      '<div class="ob-erreur__corps"><p class="ob-erreur__phrase">' + esc(texte(d.phrase) || mot('erreur')) + '</p>' + btn(a) + '</div></div>';
  }
  /* etat(el, { genre: 'vide'|'erreur'|'chargement', … }) : remplit un conteneur de l'écran qui l'appelle. */
  function etat(el, o) {
    if (!el) return;
    o = o || {};
    el.innerHTML = o.genre === 'erreur' ? erreur(o) : o.genre === 'chargement' ? squel(o.gabarit) : vide(o);
    /* Le Poulpy de l'état masque le bouton flottant (§ 6.1). */
    var pp = el.querySelector && el.querySelector('[data-ob-poulpy-present]');
    if (pp && W.OceanPoulpy && typeof W.OceanPoulpy.present === 'function') W.OceanPoulpy.present(pp);
  }

  /* ---------- DOM (lot 0b) : calque #obCouches, feuille à geste, toasts, réseau, file d'envoi ----------
     Rien de ce bloc ne s'insère dans #home ni dans la barre d'onglets : tout ce qui est fixe vit dans le calque
     #obCouches (§ 4.17), frère du contenu, que rien ne transforme. Sans document (tests), les fonctions DOM rendent null. */
  function noeud(html) { var t = D.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function reduit() { return !!D && ((D.body && D.body.classList.contains('reduce-motion')) || !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches)); }
  /* Android modeste (§ 4.8) : pas de recul de l'écran. */
  function modeste() {
    var n = W.navigator || {};
    return (n.deviceMemory && n.deviceMemory <= 4) || (/Android/i.test(n.userAgent || '') && n.hardwareConcurrency && n.hardwareConcurrency < 6);
  }
  var FOCUSABLES = 'button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  function couches() { return D ? D.getElementById('obCouches') || D.body : null; }
  function visibleEl(e) {
    if (!e || !e.isConnected) return false;
    var r = e.getBoundingClientRect(), cs = W.getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05;
  }

  /* Glisser vers le bas pour fermer (§ 4.8) : plus de 80 px, ou plus de 0,5 px/ms au lâcher ; sinon retour élastique.
     Le geste part de la poignée ou de la tête (touch-action:none) : le corps garde son défilement. */
  function geste(el, o) {
    if (!el || !el.addEventListener) return null;
    o = o || {};
    var prises = (o.prises || []).filter(Boolean), actif = false, pid = null, y0 = 0, dy = 0, ly = 0, lt = 0, vit = 0;
    function dansPrise(t) { return prises.some(function (p) { return p === t || p.contains(t); }); }
    function debut(e) {
      if (e.button > 0 || !dansPrise(e.target)) return;
      if (typeof o.actif === 'function' && !o.actif()) return; /* ex. discussion de Poulpy : téléphone seulement */
      if (e.target.closest && e.target.closest('button,a,input,select,textarea') && !e.target.closest('.ob-feuille__poignee')) return;
      actif = true; pid = e.pointerId; y0 = ly = e.clientY; lt = e.timeStamp || Date.now(); dy = 0; vit = 0;
    }
    function bouge(e) {
      if (!actif || e.pointerId !== pid) return;
      var d = e.clientY - y0;
      if (!dy && d < 4) { if (d < -8) actif = false; return; }
      if (!dy) { try { el.setPointerCapture(pid); } catch (_) { /* rien */ } el.classList.add('ob-feuille--geste'); if (o.voile) o.voile.classList.add('ob-feuille--geste'); }
      dy = Math.max(1, d);
      var t = e.timeStamp || Date.now();
      if (t > lt) { vit = (e.clientY - ly) / (t - lt); ly = e.clientY; lt = t; }
      el.style.translate = '0 ' + dy + 'px';
      if (o.voile) o.voile.style.opacity = String(Math.max(0, 1 - dy / 420));
      if (e.cancelable) e.preventDefault();
    }
    function fin(e) {
      if (!actif || (e && e.pointerId !== pid)) return;
      actif = false;
      el.classList.remove('ob-feuille--geste'); if (o.voile) o.voile.classList.remove('ob-feuille--geste');
      if (dy && (dy > 80 || vit > 0.5)) { if (o.fermer) o.fermer(); }
      else { el.style.translate = ''; if (o.voile) o.voile.style.opacity = ''; }
      dy = 0;
    }
    /* capture : le geste passe avant les écouteurs posés sur la tête elle-même (o.bloquer les arrête : ancien glisser). */
    el.addEventListener('pointerdown', function (e) { debut(e); if (actif && o.bloquer) e.stopPropagation(); }, !!o.capture);
    el.addEventListener('pointermove', bouge, { passive: false });
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
    prises.forEach(function (p) { p.style.touchAction = 'none'; });
    return { actif: function () { return actif; } };
  }

  /* Pile des feuilles ouvertes : le Retour d'Android ferme la plus haute (app-shell.js, closeTopOverlay). */
  var pile = [];
  function fermerHaut() { var f = pile[pile.length - 1]; if (!f) return false; f.fermer(); return true; }
  /* L'écran qui recule (scale .96) : seulement le conteneur de contenu de l'écran actif, jamais un ancêtre de la barre,
     de Poulpy ou des toasts (§ 4.8). Un écran ancien sans .ob-ecran__contenu n'a que le voile. */
  var recule = null;
  function recul(on) {
    if (!D) return;
    if (on && !recule && !reduit() && !modeste()) {
      recule = D.querySelector('.screen.active .ob-ecran__contenu');
      if (recule) recule.classList.add('ob-recule');
    } else if (!on && recule && !pile.length) { recule.classList.remove('ob-recule'); recule = null; }
  }

  /* feuille({ titre, contenu (HTML ou nœud), hauteur: auto|moitie|pleine, surPhoto, surFermer }) → { el, corps, fermer } */
  function feuille(o) {
    o = o || {};
    if (!D || !D.body) return null;
    var avant = D.activeElement, tid = id('feuille');
    var h = { auto: 1, moitie: 1, pleine: 1 }[o.hauteur] ? o.hauteur : 'auto';
    var voile = noeud('<div class="ob-feuille-voile ob-feuille-voile--entree" aria-hidden="true"></div>');
    var f = noeud('<div class="ob-feuille ob-feuille--' + h + ' ob-feuille--entree' + (o.surPhoto ? ' ob-immersion ob-feuille--photo' : '') + '" role="dialog" aria-modal="true"' +
      (texte(o.titre) ? ' aria-labelledby="' + tid + '"' : ' aria-label="' + esc(texte(o.label) || mot('fermer')) + '"') + ' tabindex="-1">' +
      '<div class="ob-feuille__poignee" title="' + esc(mot('glisser')) + '"><span aria-hidden="true"></span></div>' +
      '<div class="ob-feuille__tete">' + (texte(o.titre) ? '<h2 class="ob-feuille__titre" id="' + tid + '">' + titre(o.titre) + '</h2>' : '<span></span>') +
      btn({ genre: 'rond', glyphe: 'croix', label: mot('fermer'), classe: 'ob-feuille__fermer' }) + '</div><div class="ob-feuille__corps"></div></div>');
    var corps = f.querySelector('.ob-feuille__corps');
    if (o.contenu && o.contenu.nodeType) corps.appendChild(o.contenu); else corps.innerHTML = typeof o.contenu === 'string' ? o.contenu : '';
    var ferme = false, moi = { el: f, corps: corps, fermer: fermer };
    function cle(e) {
      if (pile[pile.length - 1] !== moi) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); return; }
      if (e.key !== 'Tab') return;
      var l = [].filter.call(f.querySelectorAll(FOCUSABLES), function (x) { return x.offsetParent !== null || x === D.activeElement; });
      if (!l.length) { e.preventDefault(); return; }
      if (e.shiftKey && (D.activeElement === l[0] || D.activeElement === f)) { e.preventDefault(); l[l.length - 1].focus(); }
      else if (!e.shiftKey && (D.activeElement === l[l.length - 1] || !f.contains(D.activeElement))) { e.preventDefault(); l[0].focus(); }
    }
    function fermer() {
      if (ferme) return;
      ferme = true;
      var i = pile.indexOf(moi); if (i >= 0) pile.splice(i, 1);
      D.removeEventListener('keydown', cle, true);
      f.classList.add('ob-feuille--sortie'); voile.classList.add('ob-feuille-voile--sortie');
      f.style.translate = ''; voile.style.opacity = '';
      recul(false);
      W.setTimeout(function () { f.remove(); voile.remove(); }, reduit() ? 0 : 360);
      if (avant && avant.focus && avant.isConnected) try { avant.focus({ preventScroll: true }); } catch (e) { /* élément retiré */ }
      if (typeof o.surFermer === 'function') try { o.surFermer(); } catch (e) { /* rien */ }
    }
    voile.addEventListener('click', fermer);
    f.querySelector('.ob-feuille__fermer').addEventListener('click', fermer);
    D.addEventListener('keydown', cle, true);
    var c = couches(); c.appendChild(voile); c.appendChild(f);
    geste(f, { prises: [f.querySelector('.ob-feuille__poignee'), f.querySelector('.ob-feuille__tete')], voile: voile, fermer: fermer });
    pile.push(moi);
    recul(true);
    /* L'état de repos est visible : la classe d'entrée est retirée à l'image suivante (si rien ne joue, la feuille est là). */
    W.requestAnimationFrame(function () { W.requestAnimationFrame(function () { f.classList.remove('ob-feuille--entree'); voile.classList.remove('ob-feuille-voile--entree'); }); });
    try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); }
    return moi;
  }
  feuille.fermerHaut = fermerHaut;
  /* L'ancien toast d'app.js ferme celui du kit (un seul toast à l'écran, toutes sources confondues). */
  toast.fermer = function () { if (toastEnCours) toastEnCours.fermer(true); };
  feuille.ouvertes = function () { return pile.length; };

  /* Image de Poulpy pour un médaillon (toast, pilule) : petite image du voyageur, jamais un redessin (§ 6). */
  var POULPY_PETIT = 'assets/poulpy/adulte/voyageur-160.webp';
  function poulpyMedal(cls, px) {
    return '<span class="ob-medal ob-medal--s ob-medal--photo ob-poulpy-medal ' + (cls || '') + '" data-ob-poulpy aria-hidden="true"><img src="' + POULPY_PETIT + '" alt="" width="' + px + '" height="' + px + '" decoding="async"></span>';
  }

  /* toast({ picto, texte, action: { texte, faire }, poulpy }) : un seul à la fois, 2,4 s (6 s avec action), au-dessus de ce
     qui est fixe en bas et visible (barre d'onglets ou barre basse, Poulpy, « Raconter » : § 4.17). */
  var toastEnCours = null;
  function basToast() {
    var haut = W.innerHeight || 0, min = haut;
    ['.nav', '.ob-barre-fiche', '.tab-poulpy', '.ob-raconter'].forEach(function (s) {
      var e = D.querySelector(s);
      if (!visibleEl(e)) return;
      var r = e.getBoundingClientRect();
      if (r.top < haut * 0.5 || r.top >= haut) return; /* menu latéral, ou rentré sous l'écran */
      if (r.top < min) min = r.top;
    });
    return min < haut ? Math.round(haut - min + 16) + 'px' : 'calc(24px + env(safe-area-inset-bottom))';
  }
  /* Aucun émoji dans un toast du kit (certains messages de l'app en gardent un pour l'ancien toast). Construite à
     l'exécution : un moteur sans \p{…} garde le texte tel quel au lieu de casser le fichier. */
  var EMOJI = null;
  try { EMOJI = new RegExp('\\s*[\\p{Extended_Pictographic}\\uFE0F\\u200D]+', 'gu'); } catch (e) { EMOJI = null; }
  function sansEmoji(t) { return EMOJI ? t.replace(EMOJI, '').trim() : t; }
  function toast(o) {
    o = o || {};
    var t = sansEmoji(texte(o.texte));
    if (!t || !D || !D.body) return null;
    if (toastEnCours) toastEnCours.fermer(true);
    var ancien = D.getElementById('toast'); if (ancien) ancien.classList.remove('show'); /* un toast à la fois, ancien compris */
    var reac = o.poulpy && typeof o.poulpy === 'string' ? o.poulpy : o.poulpy ? 'content' : '';
    if (reac && fabVisible()) reac = ''; /* le bouton flottant est déjà Poulpy : jamais deux (§ 6.1) */
    var ico = reac ? poulpyMedal('ob-toast__poulpy', 32) : medal(o.picto || 'actions/coeur', { taille: 's' });
    var a = o.action && texte(o.action.texte) ? '<button type="button" class="ob-toast__action">' + esc(o.action.texte) + '</button>' : '';
    var el = noeud('<div class="ob-toast ob-immersion ob-toast--entree" role="status" aria-live="polite">' + ico + '<span class="ob-toast__txt">' + esc(t) + '</span>' + a + '</div>');
    el.style.bottom = basToast();
    var fini = false, minuteur;
    var moi = {
      el: el,
      fermer: function (vite) {
        if (fini) return;
        fini = true; W.clearTimeout(minuteur);
        if (toastEnCours === moi) toastEnCours = null;
        if (vite || reduit()) { el.remove(); recomptePilule(); return; }
        el.classList.add('ob-toast--sortie');
        W.setTimeout(function () { el.remove(); recomptePilule(); }, 200);
      }
    };
    if (a) el.querySelector('.ob-toast__action').addEventListener('click', function () { try { o.action.faire && o.action.faire(); } finally { moi.fermer(); } });
    couches().appendChild(el);
    W.requestAnimationFrame(function () { W.requestAnimationFrame(function () { el.classList.remove('ob-toast--entree'); }); });
    if (reac) recomptePilule();
    /* Poulpy joue sa réaction dans le médaillon (§ 6.4), en transform seulement ; rien avec « réduire les animations ». */
    if (reac && !reduit()) {
      var m = el.querySelector('.ob-toast__poulpy img');
      var css = function () { if (m) m.classList.add('ob-reagit', 'ob-reagit--' + reac); };
      /* Le toast vient d'entrer : la boucle se pose une image plus tard, quand le médaillon a sa place. */
      if (m) W.requestAnimationFrame(function () { if (!poulpyJoue(m, reac, css)) css(); }); else css();
    }
    minuteur = W.setTimeout(moi.fermer, a ? 6000 : 2400);
    toastEnCours = moi;
    return moi;
  }

  /* ---------- Stockage sûr ---------- */
  function lireJson(cle) { try { var v = W.localStorage && W.localStorage.getItem(cle); var o = v ? JSON.parse(v) : null; return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
  function ecrireJson(cle, v) { try { W.localStorage.setItem(cle, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function emettre(nom, detail) { try { if (D && W.CustomEvent) D.dispatchEvent(new W.CustomEvent(nom, { bubbles: true, detail: detail })); } catch (e) { /* rien */ } }

  /* ---------- Manifeste des images gardées (ob_images_cache_v1) ----------
     Écrit par cache-spot.js quand une image est réellement dans le cache ; lu de façon SYNCHRONE par home-feed.js pour
     décider, avant la levée du rideau et hors ligne, quelles photos il peut montrer (§ 7.1). Forme :
     { v:1, urls: { "<url>": { at, spots:["<id>", …] } } }. */
  var CLE_IMAGES = 'ob_images_cache_v1', memoImages = null;
  function manifeste() {
    if (memoImages) return memoImages;
    var m = lireJson(CLE_IMAGES);
    memoImages = m && m.urls && typeof m.urls === 'object' && !Array.isArray(m.urls) ? { v: 1, urls: m.urls } : { v: 1, urls: {} };
    return memoImages;
  }
  var images = {
    CLE: CLE_IMAGES,
    garde: function (url) { return !!(texte(url) && Object.prototype.hasOwnProperty.call(manifeste().urls, url)); },
    noter: function (urls, spot) {
      var m = manifeste(), at = OBKit.maintenant(), n = 0;
      (Array.isArray(urls) ? urls : [urls]).forEach(function (u) {
        if (!texte(u)) return;
        var e = m.urls[u] || (n++, { at: at, spots: [] });
        e.at = at;
        if (texte(spot) && e.spots.indexOf(spot) < 0) e.spots.push(spot);
        m.urls[u] = e;
      });
      ecrireJson(CLE_IMAGES, m);
      return n;
    },
    /* Retire un spot ; une image qui n'est plus gardée pour aucun spot quitte le manifeste. Rend les URL libérées. */
    oublier: function (spot) {
      var m = manifeste(), libres = [];
      Object.keys(m.urls).forEach(function (u) {
        var e = m.urls[u], s = Array.isArray(e.spots) ? e.spots : [];
        var i = s.indexOf(spot); if (i < 0) return;
        s.splice(i, 1);
        if (!s.length) { delete m.urls[u]; libres.push(u); }
      });
      ecrireJson(CLE_IMAGES, m);
      return libres;
    },
    spots: function () {
      var out = {}, m = manifeste();
      Object.keys(m.urls).forEach(function (u) { (m.urls[u].spots || []).forEach(function (s) { out[s] = (out[s] || 0) + 1; }); });
      return out;
    },
    relire: function () { memoImages = null; return manifeste(); }
  };

  /* ---------- File d'envoi locale (§ 9.3) : OBKit.envois ----------
     ajouter({type, corps}) écrit dans localStorage ob_envois_v1. Au retour du réseau, chaque élément dont le type a un
     traitement enregistré (traiter(type, fn), fn(corps) → promesse) est envoyé ; en cas d'échec, reprise espacée
     (15 s, 30 s, 1 min… plafonnée à 15 min), sans setInterval. Seul traitement enregistré : 'recit', par recits.js (moteur
     M3), qui confie le corps à OceanRecits.envoyer. Celui-ci garde toujours le récit (ob_recits_v1) et tient sa propre file :
     sa promesse se résout même en « file » ou « prive », l'élément quitte donc cette file sans que rien ne soit perdu.
     Service fermé (RETOURS_OUVERTS="0") : le récit reste en « Moi seul ». */
  var CLE_ENVOIS = 'ob_envois_v1', MAX_ENVOIS = 100, traitements = {}, enCours = false, relance = 0;
  function file() { var f = lireJson(CLE_ENVOIS); return f && Array.isArray(f.items) ? f.items.filter(function (x) { return x && texte(x.id) && texte(x.type); }) : []; }
  function ecrireFile(items) { var ok = ecrireJson(CLE_ENVOIS, { v: 1, items: items }); emettre('ocean:envois', { nombre: items.length }); return ok; }
  function delai(essais) { return Math.min(15 * 60e3, 15e3 * Math.pow(2, Math.max(0, essais - 1))); }
  function planifier() {
    W.clearTimeout(relance); relance = 0;
    var t = Infinity, now = OBKit.maintenant();
    file().forEach(function (x) { if (traitements[x.type] && x.prochain < t) t = x.prochain; });
    if (t === Infinity) return;
    relance = W.setTimeout(vider, Math.max(1000, t - now));
  }
  function vider() {
    if (enCours || !envoisEnLigne()) return Promise.resolve(0);
    var now = OBKit.maintenant(), prets = file().filter(function (x) { return traitements[x.type] && (x.prochain || 0) <= now; });
    if (!prets.length) { planifier(); return Promise.resolve(0); }
    enCours = true;
    var envoyes = 0;
    return prets.reduce(function (p, x) {
      return p.then(function () {
        return Promise.resolve().then(function () { return traitements[x.type](x.corps, x); }).then(function () {
          envoyes++;
          ecrireFile(file().filter(function (y) { return y.id !== x.id; }));
        }, function () {
          ecrireFile(file().map(function (y) { if (y.id !== x.id) return y; y.essais = (y.essais || 0) + 1; y.prochain = OBKit.maintenant() + delai(y.essais); return y; }));
        });
      });
    }, Promise.resolve()).then(function () { enCours = false; planifier(); return envoyes; }, function () { enCours = false; planifier(); return envoyes; });
  }
  function envoisEnLigne() { return !(W.navigator && W.navigator.onLine === false); }
  var envois = {
    CLE: CLE_ENVOIS,
    ajouter: function (o) {
      o = o || {};
      if (!texte(o.type)) return null;
      var items = file();
      var x = { id: 'e' + OBKit.maintenant().toString(36) + Math.random().toString(36).slice(2, 7), type: String(o.type), corps: o.corps == null ? null : o.corps, at: OBKit.maintenant(), essais: 0, prochain: 0 };
      items.push(x);
      while (items.length > MAX_ENVOIS) items.shift();
      if (!ecrireFile(items)) return null;
      if (traitements[x.type]) vider();
      return x.id;
    },
    traiter: function (type, fn) { if (!texte(type) || typeof fn !== 'function') return false; traitements[type] = fn; vider(); return true; },
    liste: function () { return file().map(function (x) { return { id: x.id, type: x.type, at: x.at, essais: x.essais || 0, prochain: x.prochain || 0, traitable: !!traitements[x.type] }; }); },
    nombre: function () { return file().length; },
    retirer: function (id) { var a = file(), b = a.filter(function (x) { return x.id !== id; }); if (b.length === a.length) return false; ecrireFile(b); return true; },
    /* « Réessayer » : remet le compteur à zéro et tente tout de suite. */
    reessayer: function (id) { ecrireFile(file().map(function (x) { if (!id || x.id === id) { x.prochain = 0; } return x; })); return vider(); },
    vider: vider
  };

  /* ---------- Réseau (§ 4.10) : OBKit.reseau ----------
     Une seule pilule dans toute l'app, fixe, par-dessus le contenu : elle entre et sort en translate et fondu, elle ne
     pousse jamais la page (AGENTS.md). Lot Ambiance, tour 6 : elle ne recouvre AUCUN texte ni élément touchable.
     - Démarrage hors ligne : le script du rideau pose html.ob-hors-boot AVANT le premier rendu ; --as-top grandit alors de
       44 px (app-shell.css) et tous les écrans (en-tête, titres, boutons de la fiche, héros de l'accueil) commencent
       44 px plus bas, pour toute la session. La pilule dépliée, sur UNE ligne (« Hors ligne · relevés du… »), loge dans
       cette bande ; au bout de 6 s elle se réduit.
     - Coupure en cours de session : rien n'a été réservé, donc seulement la version réduite, un médaillon de 28 px
       (nuage barré, cible de 44 px).
     Dans les deux cas, la position est MESURÉE (placerPilule) : on relève les textes et les éléments touchables du haut
     de l'écran, et la pilule va dans la première zone libre (de haut en bas, de droite à gauche pour le médaillon), via
     translate seulement (aucun décalage de mise en page). Elle se replace au changement d'écran et à la fin d'un
     défilement. Jamais deux Poulpy à l'écran (§ 6.1) : quand le bouton flottant est visible, la pilule n'a pas le sien. */
  var pil = null, pilMin = 0, pilEtat = '';
  /* Annonce (recette DA : la pilule naissait réduite, sans texte, et un appui ne la dépliait pas) : à une coupure en
     cours de session, ou quand on touche le médaillon, la pilule se déplie PAR-DESSUS l'écran, centrée sous la barre
     d'état, comme un toast, pendant PIL_ANNONCE ms ; puis elle redevient le médaillon placé dans une zone libre. */
  var pilAnnonce = false, PIL_ANNONCE = 4000;
  function dernierReleve() {
    var m = lireJson('ob_conditions_v1') || {}, max = 0;
    Object.keys(m).forEach(function (k) { var a = m[k] && +m[k].at; if (isFinite(a) && a > max) max = a; });
    return max || null;
  }
  function dateCourte(ms) {
    var d = new Date(ms), j;
    try { j = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(d); } catch (e) { j = d.getDate() + '/' + (d.getMonth() + 1); }
    return j + ', ' + heure(d);
  }
  function fabVisible() { var f = D && D.querySelector('.tab-poulpy'); return visibleEl(f) && !f.classList.contains('ob-poulpy-fab--cache'); }
  /* Un autre Poulpy à l'écran : le bouton flottant, un Poulpy posé par l'écran (bulle, état vide ou d'erreur) ou le
     médaillon d'un toast. Si oui, la pilule n'a pas le sien (§ 6.1). */
  function autrePoulpy() {
    if (fabVisible()) return true;
    var l = D ? D.querySelectorAll('[data-ob-poulpy-present],.ob-toast .ob-poulpy-medal,.ob-poulpy-mini') : [];
    for (var i = 0; i < l.length; i++) if (visibleEl(l[i])) return true;
    return false;
  }
  function pilule() {
    if (pil && pil.isConnected) return pil;
    pil = noeud('<div class="ob-horsligne ob-immersion ob-horsligne--sortie" role="status" aria-live="polite" hidden>' +
      '<button type="button" class="ob-horsligne__corps"><span class="ob-horsligne__poulpy">' + poulpyMedal('', 24) + '<span class="ob-horsligne__z" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span></span>' +
      glyphe('hors-ligne', { classe: 'ob-horsligne__nuage' }) + '<span class="ob-horsligne__textes"><span class="ob-horsligne__titre"></span><span class="ob-horsligne__sous"></span></span></button></div>');
    pil.querySelector('.ob-horsligne__corps').addEventListener('click', function () { if (pil.classList.contains('ob-horsligne--mini')) deplier(); });
    couches().appendChild(pil);
    return pil;
  }
  function textePilule() {
    var p = pilule(), n = envois.nombre(), r = dernierReleve();
    /* Une seule ligne : « Hors ligne · relevés du 9 déc., 21:57 » (ou les envois en attente, ou la phrase rassurante). */
    var titre = pilEtat === 'retour' ? mot('enLigne') : mot('horsLigne');
    var sous = pilEtat === 'retour' ? '' : n ? mot('attente', [n]) : r ? mot('releves', [dateCourte(r)]) : mot('horsLigneTexte');
    p.querySelector('.ob-horsligne__titre').textContent = titre;
    p.querySelector('.ob-horsligne__titre').setAttribute('data-court', titre);
    p.querySelector('.ob-horsligne__sous').textContent = sous;
    p.querySelector('.ob-horsligne__sous').hidden = !sous;
    p.classList.toggle('ob-horsligne--attente', !!n && pilEtat !== 'retour');
    p.classList.toggle('ob-horsligne--retour', pilEtat === 'retour');
    /* Poulpy : dans la pilule seulement si le bouton flottant n'est pas là. */
    var seul = !autrePoulpy();
    p.classList.toggle('ob-horsligne--sans-poulpy', !seul);
    var b = p.querySelector('.ob-horsligne__corps');
    b.setAttribute('aria-label', p.classList.contains('ob-horsligne--mini') ? mot('rouvrir') : titre + (sous ? ' · ' + sous : ''));
    b.tabIndex = p.classList.contains('ob-horsligne--mini') ? 0 : -1;
    placerPilule();
  }

  /* Zone libre mesurée. Obstacles : textes visibles (rectangles de leurs lignes) et éléments touchables visibles du haut
     de l'écran, plus le titre de l'en-tête collant (il paraît au défilement). Le médaillon garde 6 px d'air autour de
     son dessin, et sa cible de 44 px ne déborde sur aucun élément touchable. */
  var TOUCHABLES = 'a[href],button,input:not([type=hidden]),select,textarea,summary,label[for],[role=button],[role=link],[role=tab],[role=switch],[role=checkbox],[onclick],[tabindex]:not([tabindex="-1"])';
  var hautSur = null;
  function zoneSure() {
    if (hautSur !== null) return hautSur;
    var s = D.createElement('div');
    s.style.cssText = 'position:fixed;left:0;top:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
    D.body.appendChild(s); hautSur = s.getBoundingClientRect().height || 0; s.remove();
    return hautSur;
  }
  function obstacles(limite) {
    var out = [], vu = function (e) { return !e.checkVisibility || e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
    var garde = function (r, t) { if (r.width > 0.5 && r.height > 0.5 && r.top < limite && r.bottom > 0) out.push({ l: r.left, r: r.right, t: r.top, b: r.bottom, touche: t }); };
    D.querySelectorAll(TOUCHABLES).forEach(function (e) {
      if (pil && pil.contains(e)) return;
      var r = e.getBoundingClientRect(); if (r.top >= limite || r.bottom <= 0 || !r.width) return;
      if (!vu(e) || W.getComputedStyle(e).pointerEvents === 'none') return;
      garde(r, true);
    });
    var tw = D.createTreeWalker(D.body, 5 /* éléments et textes */, { acceptNode: function (n) {
      if (n.nodeType === 1) {
        if (n === pil || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|svg)$/i.test(n.nodeName)) return 2;
        if (!n.getClientRects().length && W.getComputedStyle(n).display !== 'contents') return 2;
        return 3;
      }
      return /\S/.test(n.nodeValue) ? 1 : 3;
    } });
    var rg = D.createRange(), n;
    while ((n = tw.nextNode())) {
      var e = n.parentElement; if (!e) continue;
      var re = e.getBoundingClientRect(); if (re.top >= limite || re.bottom <= 0) continue;
      var titre = e.closest && e.closest('.app-page-title');
      if (!titre && !vu(e)) continue;
      rg.selectNodeContents(n);
      var rs = rg.getClientRects(); for (var i = 0; i < rs.length; i++) garde(rs[i], false);
    }
    return out;
  }
  function libre(obs, x, y, w, h, air, cible) {
    for (var i = 0; i < obs.length; i++) {
      var o = obs[i];
      if (o.r > x - air && o.l < x + w + air && o.b > y - air && o.t < y + h + air) return false;
      if (cible && o.touche && o.r > x - cible && o.l < x + w + cible && o.b > y - cible && o.t < y + h + cible) return false;
    }
    return true;
  }
  /* Position STABLE (recette : chevauchement intermittent sous charge). On place tout de suite, puis on replace une fois
     l'écran posé : les animations finies en cours (changement d'écran, entrées) déplacent les obstacles, et une mesure
     prise en plein vol laissait la cible de 44 px sur un bouton une fois l'écran arrivé. data-place vaut « attente »
     tant que la position peut encore bouger, puis « stable » (lu par les tests, qui attendent cet état). */
  var pilGen = 0, pilVerif = 0;
  function animsEnCours(dans) {
    var src = dans ? dans : D;
    if (!src || typeof src.getAnimations !== 'function') return [];
    return src.getAnimations().filter(function (a) {
      if (a.playState !== 'running') return false;
      var t = a.effect && a.effect.target; if (!dans && t && pil && pil.contains(t)) return false;
      var tm = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
      return !!tm && isFinite(tm.endTime);
    });
  }
  function apres(anims, suite) {
    if (!anims.length || !W.Promise) { suite(); return; }
    var fait = false, une = function () { if (!fait) { fait = true; suite(); } };
    W.Promise.all(anims.map(function (a) { return a.finished.catch(function () { return 0; }); })).then(une);
    W.setTimeout(une, 1500);
  }
  function placerPilule() {
    placerMaintenant();
    var p = pil; if (!p || p.hidden) return;
    var gen = ++pilGen, essais = 0;
    p.setAttribute('data-place', 'attente');
    /* En annonce, la place n'est pas définitive : « stable » ne vient qu'avec le médaillon (ou la bande réservée). */
    if (pilAnnonce) return;
    W.clearTimeout(pilVerif);
    var vivant = function () { return gen === pilGen && pil && !pil.hidden; };
    var etape = function () {
      if (!vivant()) return;
      placerMaintenant();
      /* Puis la pilule elle-même a fini de glisser, et l'écran n'a plus rien en mouvement : position stable. */
      pilVerif = W.setTimeout(function () {
        if (!vivant()) return;
        apres(animsEnCours(pil), function () {
          if (!vivant()) return;
          if (animsEnCours().length && ++essais < 4) { apres(animsEnCours(), etape); return; }
          placerMaintenant();
          if (animsEnCours(pil).length) { apres(animsEnCours(pil), function () { if (vivant()) pil.setAttribute('data-place', 'stable'); }); return; }
          pil.setAttribute('data-place', 'stable');
        });
      }, 120);
    };
    apres(animsEnCours(), etape);
  }
  function placerMaintenant() {
    var p = pil; if (!p || p.hidden || !D.body) return;
    var b = p.querySelector('.ob-horsligne__corps'); if (!b) return;
    var vw = W.innerWidth || D.documentElement.clientWidth, top = zoneSure();
    var w = b.offsetWidth, h = b.offsetHeight, mini = p.classList.contains('ob-horsligne--mini');
    if (!w || !h) return;
    var obs = obstacles(top + 140), x, y, ok = false;
    if (!mini) {
      /* Dépliée : centrée, dans la bande réservée (4 px sous la barre d'état) ; en annonce, par-dessus, quoi qu'il y ait. */
      x = Math.round((vw - w) / 2); y = Math.round(top + 4);
      ok = pilAnnonce || libre(obs, x, y, w, h, 4, 0);
      if (!ok) { p.classList.add('ob-horsligne--mini'); textePilule(); return; }
    } else {
      var cible = Math.max(0, (44 - Math.min(w, h)) / 2);
      for (y = Math.round(top + 2); y <= top + 96 && !ok; y += 2)
        for (x = vw - 12 - w; x >= 12; x -= 2) if (libre(obs, x, y, w, h, 6, cible)) { ok = true; break; }
      if (!ok) { x = vw - 12 - w; y = Math.round(top + 2); }
      else y -= 2;
    }
    p.style.setProperty('--ob-hl-x', x + 'px');
    p.style.setProperty('--ob-hl-y', y + 'px');
    p.classList.add('ob-horsligne--place');
  }
  var pilPlace = 0;
  function replacerBientot(ms) {
    if (!pil || pil.hidden) return;
    pil.setAttribute('data-place', 'attente');
    W.clearTimeout(pilPlace); pilPlace = W.setTimeout(placerPilule, ms);
  }
  /* Après la transition du bouton flottant (260 ms) : son opacité est alors stable. */
  var pilCompte = 0;
  function recomptePilule() {
    if (!pil || pil.hidden) return;
    W.clearTimeout(pilCompte);
    pilCompte = W.setTimeout(function () { if (pil && !pil.hidden) textePilule(); }, reduit() ? 0 : 320);
  }
  function montrer() {
    var p = pilule();
    p.hidden = false;
    textePilule();
    /* Entrée sans attendre deux images (sous charge, requestAnimationFrame peut tarder d'une seconde et plus) : le style
       de départ est relevé de force, puis la transition part de lui. */
    void p.offsetWidth;
    p.classList.remove('ob-horsligne--sortie');
  }
  function cacher() {
    var p = pil; if (!p) return;
    p.classList.add('ob-horsligne--sortie');
    W.setTimeout(function () { if (p.classList.contains('ob-horsligne--sortie')) p.hidden = true; }, reduit() ? 0 : 260);
  }
  function reserveAuDemarrage() { return !!D && D.documentElement.classList.contains('ob-hors-boot'); }
  function deplier() {
    if (!pil) return;
    pilAnnonce = true;
    pil.classList.remove('ob-horsligne--mini'); textePilule();
    W.clearTimeout(pilMin); pilMin = W.setTimeout(replier, PIL_ANNONCE);
  }
  function replier() { if (pil && pilEtat === 'hors') { pilAnnonce = false; pil.classList.add('ob-horsligne--mini'); textePilule(); } }
  function poulpyDort(on) {
    var f = D && D.querySelector('.tab-poulpy');
    if (f) f.classList.toggle('ob-poulpy--endormi', !!on);
    if (pil) pil.classList.toggle('ob-poulpy--endormi', !!on);
  }
  function passeHors(auDemarrage) {
    if (!D || !D.body) return;
    D.body.classList.add('is-offline');
    pilEtat = 'hors';
    /* Dépliée seulement si la bande de 44 px a été réservée avant le rideau (html.ob-hors-boot) ; sinon le médaillon. */
    var deplie = !!auDemarrage && reserveAuDemarrage();
    /* Coupure en cours de session : l'annonce dépliée par-dessus, puis le médaillon. */
    pilAnnonce = !deplie;
    pilule().classList.remove('ob-horsligne--mini');
    montrer();
    poulpyDort(true);
    W.clearTimeout(pilMin); pilMin = W.setTimeout(replier, deplie ? 6000 : PIL_ANNONCE);
    if (!auDemarrage) emettre('ocean:reseau', { enLigne: false });
  }
  function passeEn() {
    if (!D || !D.body) return;
    D.body.classList.remove('is-offline');
    poulpyDort(false);
    W.clearTimeout(pilMin); pilAnnonce = false;
    if (pilEtat !== 'hors') return;
    /* « De retour en ligne » : 2 s, dans la bande réservée au démarrage, sinon en annonce par-dessus l'écran. */
    pilAnnonce = !reserveAuDemarrage();
    pilEtat = 'retour'; pil.classList.remove('ob-horsligne--mini'); montrer();
    pilMin = W.setTimeout(function () { pilEtat = ''; pilAnnonce = false; cacher(); }, 2000);
    emettre('ocean:reseau', { enLigne: true });
    vider();
  }
  var reseau = {
    enLigne: envoisEnLigne,
    etat: function () { return envoisEnLigne() ? 'en-ligne' : 'hors-ligne'; },
    dernierReleve: dernierReleve,
    images: images,
    pilule: function () { return pil; },
    /* Pour le banc et les tests : simule un passage (le vrai vient des événements online/offline). */
    simuler: function (hors) { if (hors) passeHors(false); else passeEn(); }
  };
  /* Au chargement, le kit ne fait qu'écouter (ob-kit.test.js) : la fenêtre seulement (les événements du document y
     remontent), et rien n'est inséré tant que le réseau est là. */
  function demarrerReseau() {
    if (typeof W.addEventListener !== 'function') return;
    W.addEventListener('offline', function () { passeHors(false); });
    W.addEventListener('online', function () { passeEn(); });
    W.addEventListener('ocean:envois', function () { if (pil && !pil.hidden) textePilule(); });
    /* Changement d'écran ou du bouton flottant : la pilule refait le compte des Poulpy (jamais deux, § 6.1). */
    var recompte = function () { recomptePilule(); replacerBientot(420); };
    W.addEventListener('ocean:navigate', recompte);
    W.addEventListener('resize', function () { replacerBientot(200); });
    /* Fin d'un défilement (n'importe quel conteneur) : la pilule se replace si la zone a changé. */
    D.addEventListener('scroll', function () { replacerBientot(260); }, { passive: true, capture: true });
    if (W.MutationObserver && D.body) {
      var mo = new W.MutationObserver(recompte);
      mo.observe(D.body, { attributes: true, attributeFilter: ['data-screen'] });
      var f = D.querySelector('.tab-poulpy'); if (f) mo.observe(f, { attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    }
    if (!envoisEnLigne()) passeHors(true);
    else if (W.setTimeout) W.setTimeout(vider, 0);
  }
  if (D && D.addEventListener) {
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', demarrerReseau); else demarrerReseau();
  } else if (W.addEventListener) W.addEventListener('online', function () { vider(); });

  /* ---------- Ambiance (§ 2.1, lot Ambiance) : « Nuit du lieu » et « Plein soleil » ----------
     L'attribut html[data-ambiance] (nuit | soleil) est posé AVANT le premier rendu par le script du rideau (index.html),
     d'après le réglage ob_ambiance_v1 (nuit | soleil | auto ; auto suit prefers-color-scheme). Ici : le réglage lui-même
     (OBKit.ambiance) et la teinte du lieu (OBKit.teinte).
     Teinte : la couleur dominante PERCEPTIBLE de la moitié basse de la photo (le ciel ne compte pas), chaque pixel
     pondéré par sa saturation ; le sable pâle des plages pèse peu (sinon presque toutes les plages donneraient une page
     marron). Bornes : saturation de 38 à 60 % (45 % au plus pour l'émeraude), luminosité du fond de 11 à 17 %, plus
     claire pour une eau claire (lagon) que pour une eau sombre ; jamais de violet. Sans couleur lisible (photo terne,
     image d'une autre origine, échec), c'est le bleu océan plancher (~ --ob-lieu-fond par défaut) qui sert. Résultat : les variables --ob-lieu-* posées sur <html> ; elles sont déclarées en couleurs (@property,
     activity-theme.css), donc la page passe d'un lieu à l'autre en 400 ms (aucune en mouvement réduit), sans jamais
     toucher à la mise en page. */
  var AMB_CLE = 'ob_ambiance_v1', AMB_CHOIX = ['nuit', 'soleil', 'auto'];
  function ambianceLue() {
    try { var v = W.localStorage && W.localStorage.getItem(AMB_CLE); return AMB_CHOIX.indexOf(v) >= 0 ? v : 'nuit'; } catch (e) { return 'nuit'; }
  }
  function ambianceResolue(choix) {
    if (choix !== 'auto') return choix === 'soleil' ? 'soleil' : 'nuit';
    try { return W.matchMedia && W.matchMedia('(prefers-color-scheme: light)').matches ? 'soleil' : 'nuit'; } catch (e) { return 'nuit'; }
  }
  function ambiancePoser() {
    var r = D && D.documentElement, mode = ambianceResolue(ambianceLue());
    if (!r || !r.setAttribute) return mode;
    if (r.getAttribute('data-ambiance') !== mode) r.setAttribute('data-ambiance', mode);
    barreCouleur();
    try { W.dispatchEvent(new W.CustomEvent('ocean:ambiance', { detail: mode })); } catch (e) { /* vieux moteur */ }
    return mode;
  }
  /* Barre du navigateur (meta theme-color) : en nuit, le fond du lieu affiché (le plancher sans lieu) ; en Plein soleil,
     le papier. Seul écrivain de la balise après le rideau (activity-theme.js passe par ici). */
  function barreCouleur() {
    var r = D && D.documentElement, m = D && D.querySelector && D.querySelector('meta[name="theme-color"]');
    if (!r || !m || !r.getAttribute) return '';
    /* Sous le rideau (nuit, comme l'écran de lancement natif), la barre reste nuit : la couleur de l'ambiance est posée à la levée (index.html). */
    if (r.classList && r.classList.contains && r.classList.contains('ob-booting')) return '';
    var mode = r.getAttribute('data-ambiance'), c = '';
    if (mode === 'nuit') c = (typeof lieuPose !== 'undefined' && lieuPose.fond) || gammeLieu(PLANCHER).fond;
    else if (W.getComputedStyle) c = W.getComputedStyle(r).getPropertyValue('--ob-fond').trim();
    if (c && m.getAttribute('content') !== c) m.setAttribute('content', c);
    return c;
  }
  function ambiance(choix) {
    if (choix === undefined) return ambianceLue();
    if (AMB_CHOIX.indexOf(choix) < 0) return ambianceLue();
    try { W.localStorage.setItem(AMB_CLE, choix); } catch (e) { /* stockage plein ou interdit : la session garde le choix */ }
    ambiancePoser();
    return choix;
  }
  ambiance.resolue = function () { return ambianceResolue(ambianceLue()); };
  ambiance.poser = ambiancePoser;
  ambiance.barre = barreCouleur;
  ambiance.CLE = AMB_CLE;

  var PLANCHER = { h: 209, s: 0.6, plancher: true };
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    function f(n) { var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }
  function rgb2hsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return [h, mx ? d / mx : 0, mx];
  }
  function hexDe(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function rgbDe(hex) {
    var m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex || '').trim()); if (!m) return null;
    var s = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }
  function luminance(c) {
    var a = c.map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function rapport(a, b) { var x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function melange(a, b, t) { return a.map(function (v, i) { return Math.round(v * (1 - t) + b[i] * t); }); }
  var SABLE = [244, 231, 207], SABLE2 = [196, 182, 156];
  /* Sable secondaire : même teinte, éclairci jusqu'à 4,6:1 contre chaque fond de la gamme (WCAG mesuré). */
  function sableLeve(fonds) {
    for (var t = 0; t <= 1.0001; t += 0.02) {
      var c = melange(SABLE2, SABLE, t);
      if (fonds.every(function (f) { return rapport(c, f) >= 4.6; })) return c;
    }
    return SABLE;
  }
  /* Clarté maximale d'une surface (teinte h, saturation s) pour que le sable y garde `mini`:1 : on assombrit tant
     qu'il le faut (jamais au-dessous de `bas`). */
  function surfaceLisible(h, s, l, bas, mini) {
    for (var x = l; x > bas; x -= 0.005) { var c = hsl2rgb(h, s, x); if (rapport(SABLE, c) >= mini) return c; }
    return hsl2rgb(h, s, bas);
  }
  /* Lecture d'une image déjà réduite (RGBA, largeur w, hauteur h) : la MOITIÉ BASSE seulement (le ciel ne compte pas),
     chaque pixel pondéré par sa saturation (au carré : la mer, la jungle, le couchant pèsent, le sable pâle et le gris
     presque pas). Histogramme de 72 cases de 5°, lissé ; on garde le pic et la moyenne circulaire à ± 30° autour de lui.
     Renvoie { h, s, part } (part : poids moyen par pixel, pour reconnaître une photo terne) ou null. */
  function lirePixels(px, w, h) {
    var N = 72, bins = [], sat = [], val = [], tot = 0, n = 0, k;
    for (k = 0; k < N; k++) { bins.push(0); sat.push(0); val.push(0); }
    for (var y = Math.floor(h / 2); y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4, v = rgb2hsv(px[i], px[i + 1], px[i + 2]); n++;
      if (v[2] < 0.1 || v[1] < 0.1 || (v[2] > 0.97 && v[1] < 0.2)) continue;
      var p = v[1] * v[1] * Math.min(1, v[2] / 0.35);
      /* Sable clair et peu saturé (plage au soleil) : il pèse quatre fois moins, la mer ou la végétation l'emportent. */
      if (v[0] >= 15 && v[0] < 55 && v[1] < 0.55 && v[2] > 0.5) p *= 0.25;
      var b = Math.floor(v[0] / 5) % N; bins[b] += p; sat[b] += p * v[1]; val[b] += p * v[2]; tot += p;
    }
    if (!n || !tot) return null;
    var best = 0, bw = -1;
    for (k = 0; k < N; k++) {
      var s5 = 0;
      for (var o = -3; o <= 3; o++) s5 += bins[(k + o + N) % N] * (1 - Math.abs(o) / 4);
      if (s5 > bw) { bw = s5; best = k; }
    }
    var ax = 0, ay = 0, ss = 0, vv = 0, ww = 0;
    for (var o2 = -6; o2 <= 6; o2++) {
      var k3 = (best + o2 + N) % N, a = (k3 * 5 + 2.5) * Math.PI / 180;
      ax += Math.cos(a) * bins[k3]; ay += Math.sin(a) * bins[k3]; ss += sat[k3]; vv += val[k3]; ww += bins[k3];
    }
    var hh = Math.atan2(ay, ax) * 180 / Math.PI; if (hh < 0) hh += 360;
    /* v : clarté moyenne de la couleur dominante (lagon clair ou mer sombre), arrondie au centième (déterminisme). */
    return { h: hh, s: ww ? ss / ww : 0, v: ww ? Math.round(vv / ww * 100) / 100 : 0.5, part: tot / n };
  }
  /* Choix de la teinte : celle de la photo, arrondie à 5° (même image, même teinte, quelle que soit la largeur de
     l'écran). Photo terne (poids moyen trop faible : gris, brume, noir et blanc) : le plancher bleu océan. */
  function choisirTeinte(t) {
    if (!t || !(t.part >= 0.03)) return PLANCHER;
    return { h: rangerTeinte(t.h, t.v), s: t.s, v: t.v };
  }
  /* La végétation au soleil tire vers le jaune-vert (50° à 150°) : en nuit, elle donnerait un olive boueux. On la
     ramène vers l’émeraude (140° à 150°), la couleur qu'on lit sur une côte de jungle. La mer (150° à 215°) se lit
     selon sa clarté v : un lagon clair tire vers le turquoise vert, une eau sombre vers le bleu pétrole (jusqu'à 14°
     d'écart de part et d'autre) ; deux mers de même teinte mais de clarté différente restent distinctes. Jamais de
     violet (240° à 300°) : il revient au bleu profond ou part vers l'aubergine. Arrondi à 5°. */
  function rangerTeinte(h, v) {
    h = ((h % 360) + 360) % 360;
    if (h >= 50 && h < 150) h = 140 + (h - 50) * 0.1;
    else if (h >= 150 && h <= 215 && typeof v === 'number') h += Math.max(-14, Math.min(14, (0.55 - v) * 80));
    if (h > 235 && h < 270) h = 235;
    else if (h >= 270 && h < 315) h = 320;
    return (Math.round(h / 5) * 5) % 360;
  }
  /* Gamme d'un lieu : voile (le plus sombre), fond (bas de page), haut (sous la photo : plus clair), carte, carte-2,
     filet, sable-2 (texte secondaire relevé au contraste). La teinte est celle de la photo (émeraude, turquoise,
     aubergine, brun chaud…) ; saturation bornée entre 38 et 60 %, luminosité du fond entre 11 et 17 % : une couleur
     perceptible, jamais grise ni criarde, toujours sous un texte sable lisible. */
  var L_FOND_MIN = 0.11, L_FOND_MAX = 0.17, S_MIN = 0.38, S_MAX = 0.6, S_EMERAUDE = 0.45;
  function gammeLieu(c) {
    c = c || PLANCHER;
    var h = ((c.h % 360) + 360) % 360, pl = !!c.plancher;
    var s = pl ? 0.6 : Math.max(S_MIN, Math.min(h >= 130 && h < 165 ? S_EMERAUDE : S_MAX, (c.s || 0) * 0.95));
    /* Teintes chaudes (rouge, orange, brun, aubergine) : un peu plus sombres, sinon elles tournent au marron terne.
       Clarté : celle de la couleur de la photo (v), ramenée entre 11,5 et 16,5 % ; sans v, la valeur moyenne. */
    var chaud = h < 70 || h > 290;
    var clair = typeof c.v === 'number' ? Math.max(0, Math.min(1, (c.v - 0.35) / 0.45)) : 0.6;
    var lf = pl ? 0.155 : 0.115 + 0.05 * clair - (chaud ? 0.015 : 0);
    lf = Math.max(L_FOND_MIN, Math.min(L_FOND_MAX, lf));
    var g = {
      voile: hsl2rgb(h, s, Math.max(0.05, lf - 0.075)), fond: hsl2rgb(h, s, lf), haut: null,
      /* Cartes : le sable (texte) y garde 7,8:1 et 6,8:1, quelle que soit la photo. */
      carte: surfaceLisible(h, s * 0.9, lf + 0.05, lf, 7.8), carte2: surfaceLisible(h, s * 0.85, lf + 0.095, lf, 6.8), filet: hsl2rgb(h, s * 0.6, lf + 0.23)
    };
    /* Sous la photo : le plus clair possible, mais le sable y garde 5:1 (titres et pastilles posés sur cette bande). */
    var sh = Math.min(0.7, s + 0.08);
    var hh = h >= 195 && h <= 235 ? h - (h - 195) * 0.5 : h; /* bleu profond : la bande sous la photo tire vers le cyan de la mer */
    for (var lh = lf + 0.13; lh > lf; lh -= 0.005) { g.haut = hsl2rgb(hh, sh, lh); if (rapport(SABLE, g.haut) >= 5) break; }
    g.sable2 = sableLeve([g.haut, g.fond, g.carte, g.carte2]);
    var out = { teinte: Math.round(h), saturation: Math.round(s * 100) / 100, luminosite: Math.round(lf * 1000) / 1000, plancher: pl };
    Object.keys(g).forEach(function (k) { out[k] = hexDe(g[k]); });
    return out;
  }
  /* Une couleur seule (data-dom, couleur dominante d'une donnée) : sa teinte si elle est lisible, le plancher sinon
     (gris, presque blanc, presque noir). */
  function teinteCouleur(coul) {
    var c = typeof coul === 'string' ? rgbDe(coul) : coul;
    if (!c) return gammeLieu(PLANCHER);
    var v = rgb2hsv(c[0], c[1], c[2]);
    if (v[1] < 0.12 || v[2] < 0.08 || (v[2] > 0.97 && v[1] < 0.2)) return gammeLieu(PLANCHER);
    return gammeLieu({ h: rangerTeinte(v[0], v[2]), s: v[1], v: Math.round(v[2] * 100) / 100 });
  }
  var LIEU_VARS = ['voile', 'fond', 'haut', 'carte', 'carte2', 'filet', 'sable2'];
  var teinteCache = {}, teinteCle = '', attenteImg = [], lieuPose = {};
  /* N'écrit que les variables qui changent : deux photos de même famille ne relancent ni recalcul ni transition. */
  function poserLieu(g, cle) {
    var r = D && D.documentElement; if (!r || !r.style) return g;
    if (teinteCle === (cle || '') && cle) return g;
    LIEU_VARS.forEach(function (k) { if (lieuPose[k] !== g[k]) { r.style.setProperty('--ob-lieu-' + k, g[k]); lieuPose[k] = g[k]; } });
    r.setAttribute('data-lieu', g.plancher ? 'plancher' : 'h' + g.teinte);
    teinteCle = cle || '';
    barreCouleur();
    return g;
  }
  function imageDe(cible) {
    if (!cible) return null;
    if (cible.tagName === 'IMG') return cible;
    return cible.querySelector ? cible.querySelector('img') : null;
  }
  /* L'image ENTIÈRE (pas le cadrage affiché, qui change avec la largeur de l'écran), réduite à 48 x 64 : même photo,
     même teinte, à 390 comme à 430 px. */
  function lireImage(img) {
    var cv = D.createElement('canvas'), w = 48, h = 64; cv.width = w; cv.height = h;
    var cx = cv.getContext('2d', { willReadFrequently: true }); if (!cx) return null;
    cx.drawImage(img, 0, 0, w, h); /* forme à 5 arguments : l'image entière, même avec srcset (naturalWidth y est corrigé de la densité) */
    return lirePixels(cx.getImageData(0, 0, w, h).data, w, h); /* SecurityError si l'image vient d'ailleurs : repli plus bas */
  }
  /* OBKit.teinte(img | élément | null) : calcule (ou relit du cache) la gamme du lieu et la pose sur <html>. Image
     absente, pas encore décodée, d'une autre origine ou illisible : le plancher (ou data-dom si l'élément en porte une).
     Renvoie la gamme posée. */
  function teinte(cible) {
    var el = cible && cible.nodeType === 1 ? cible : null, img = imageDe(el);
    var dom = el && (el.getAttribute('data-dom') || (el.closest && el.closest('[data-dom]') && el.closest('[data-dom]').getAttribute('data-dom')));
    var cle = img ? (img.currentSrc || img.src || '') : '';
    if (cle && teinteCache[cle]) return teinteCle === cle ? teinteCache[cle] : poserLieu(teinteCache[cle], cle);
    if (img && img.complete && img.naturalWidth && cle && !/^data:/.test(cle)) {
      var g;
      /* Lecture refusée (autre origine, SecurityError) ou illisible : le repli (data-dom ou plancher) est mis en cache
         lui aussi, pour ne pas redessiner le canevas à chaque défilement. */
      try { g = gammeLieu(choisirTeinte(lireImage(img))); } catch (e) { g = dom ? teinteCouleur(dom) : gammeLieu(PLANCHER); }
      teinteCache[cle] = g; return poserLieu(g, cle);
    }
    if (img && !img.complete && img.addEventListener && cle) {
      /* Pas encore décodée : on garde la teinte en place et on la reprend au chargement ; en cas d'échec (hors ligne,
         404) on pose le repli, pour ne jamais garder la teinte d'un autre lieu. Un seul des deux écouteurs sert. */
      if (attenteImg.indexOf(img) < 0) {
        attenteImg.push(img);
        var fini = function (ev) {
          img.removeEventListener('load', fini); img.removeEventListener('error', fini);
          attenteImg.splice(attenteImg.indexOf(img), 1);
          if ((img.currentSrc || img.src) !== cle) return;
          if (ev && ev.type === 'error') { teinteCache[cle] = dom ? teinteCouleur(dom) : gammeLieu(PLANCHER); poserLieu(teinteCache[cle], cle); }
          else teinte(img);
        };
        img.addEventListener('load', fini); img.addEventListener('error', fini);
      }
      if (dom) return poserLieu(teinteCouleur(dom), 'dom:' + dom);
      return null;
    }
    if (dom) return poserLieu(teinteCouleur(dom), 'dom:' + dom);
    return poserLieu(gammeLieu(PLANCHER), 'plancher');
  }
  teinte.gamme = gammeLieu;
  teinte.couleur = teinteCouleur;
  teinte.pixels = function (px, w, h) { return gammeLieu(choisirTeinte(lirePixels(px, w, h))); };
  teinte.plancher = function () { return gammeLieu(PLANCHER); };
  teinte.rapport = function (a, b) { return rapport(rgbDe(a), rgbDe(b)); };
  teinte.BORNES = { saturation: S_MIN, saturationMax: S_MAX, saturationEmeraude: S_EMERAUDE, fondMin: L_FOND_MIN, fondMax: L_FOND_MAX };
  /* Quel lieu est à l'écran : la photo du haut de l'accueil (diapositive affichée), la photo de la fiche ; ailleurs, le
     plancher (Tribu, Voyages, Profil, Explorer n'ont pas un lieu unique). Lu au changement d'écran, au défilement de
     la rangée de photos de l'accueil (une image par geste, après l'arrêt) et au chargement de ces photos. Ne fait rien
     en « Plein soleil ». */
  function lieuAffiche() {
    var b = D.body, scr = b && b.getAttribute('data-screen');
    if (scr === 'detail') return D.getElementById('dHeroPhoto');
    if (scr === 'home' || !scr) {
      var track = D.querySelector('#home [data-ac-slides]'); if (!track) return null;
      var slides = track.querySelectorAll('.ac-slide'); if (!slides.length) return null;
      var i = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
      return slides[i].querySelector('img');
    }
    return null;
  }
  /* Démarrage : la teinte du premier lieu est posée SOUS le rideau (étape « teinte » de OceanBoot), sans délai ni
     transition (html.ob-booting coupe les transitions) : rien ne change de couleur après la levée. Plafond de 2,5 s :
     une photo qui ne vient pas ne retient jamais le rideau (le plancher reste). */
  var suiviAttente = 0, B0 = W.OceanBoot, teinteAttendue = false;
  function teinteFaite() { if (teinteAttendue) { teinteAttendue = false; try { B0.done('teinte'); } catch (e) { /* rideau ancien */ } } }
  function suivreLieu() {
    var go = function () {
      suiviAttente = 0;
      if (D.documentElement.getAttribute('data-ambiance') !== 'nuit') { teinteFaite(); return; }
      var cible = lieuAffiche(), scr = D.body && D.body.getAttribute('data-screen');
      /* Accueil pas encore monté sous le rideau : on attend sa photo (écouteur « load » plus bas). */
      if (!cible && teinteAttendue && (scr === 'home' || !scr)) return;
      if (teinte(cible)) teinteFaite();
    };
    if (teinteAttendue) { if (suiviAttente && W.clearTimeout) W.clearTimeout(suiviAttente); suiviAttente = 0; go(); return; }
    if (suiviAttente) return;
    suiviAttente = W.setTimeout ? W.setTimeout(go, 90) : (go(), 0);
  }
  /* Barre d'onglets : sa largeur (place de Poulpy, ui-tabbar.css et ambiance.css) ne glisse qu'au changement d'onglet,
     jamais au démarrage ni quand Poulpy se masque seul sur un écran déjà affiché. */
  var glisse = 0;
  function ongletGlisse() {
    var r = D.documentElement; if (!r || !r.classList || (W.OceanBoot && !W.OceanBoot.lifted)) return;
    r.classList.add('ob-onglet-glisse'); W.clearTimeout(glisse);
    glisse = W.setTimeout(function () { r.classList.remove('ob-onglet-glisse'); }, 400);
  }
  function demarrerLieu() {
    if (!W.addEventListener || !D.body) return;
    W.addEventListener('ocean:navigate', ongletGlisse);
    if (B0 && B0.wait && !B0.lifted) { teinteAttendue = true; B0.wait('teinte'); if (W.setTimeout) W.setTimeout(teinteFaite, 2500); }
    W.addEventListener('ocean:navigate', suivreLieu);
    W.addEventListener('ocean:ambiance', suivreLieu);
    D.addEventListener('scroll', function (e) { if (e.target && e.target.matches && e.target.matches('#home [data-ac-slides]')) suivreLieu(); }, { capture: true, passive: true });
    D.addEventListener('load', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && (t.id === 'dHeroPhoto' || (t.closest && t.closest('#home .ac-slide')))) suivreLieu(); }, true);
    if (W.MutationObserver) new W.MutationObserver(suivreLieu).observe(D.body, { attributes: true, attributeFilter: ['data-screen'] });
    /* « Auto » : suit le téléphone quand il passe du clair au sombre. */
    try { W.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (ambianceLue() === 'auto') ambiancePoser(); }); } catch (e) { /* vieux moteur */ }
    suivreLieu();
  }
  if (D && D.addEventListener) {
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', demarrerLieu); else demarrerLieu();
  }

  /* ---------- Boucles permises (§ 5.6) : à l'écran seulement, 3 calques au plus (1 sur Android modeste) ---------- */
  function vivant(racine) {
    var r = racine || D;
    if (!W.IntersectionObserver) return;
    var max = W.navigator && W.navigator.deviceMemory && W.navigator.deviceMemory <= 4 ? 1 : 3;
    var vus = [], SEL = '.ob-kb,.ob-houle[data-vivante],img.ob-vide__poulpy';
    /* .ob-vu : à l'écran, dans le budget, et l'app au premier plan (§ 5.5). Relu à chaque entrée ou sortie d'écran
       et à chaque passage en arrière-plan ou retour (visibilitychange). */
    function appliquer() {
      [].forEach.call(r.querySelectorAll(SEL), function (el) {
        var k = vus.indexOf(el);
        el.classList.toggle('ob-vu', k >= 0 && k < max && !D.hidden);
      });
    }
    var io = new W.IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        var i = vus.indexOf(e.target);
        if (e.isIntersecting && i < 0) vus.push(e.target);
        if (!e.isIntersecting && i >= 0) vus.splice(i, 1);
      });
      appliquer();
    }, { threshold: 0.35 });
    [].forEach.call(r.querySelectorAll(SEL), function (el) { io.observe(el); });
    if (D.addEventListener) D.addEventListener('visibilitychange', appliquer);
    return io;
  }

  /* Mesure de la règle de densité du héros (§ 4.1) : part de la hauteur sans texte ni contrôle (barre du haut exclue). */
  function mesureHero(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var h = el.getBoundingClientRect().height, bas = el.querySelector('.ob-hero__bas');
    if (!h) return null;
    var occupe = 0;
    if (bas) [].forEach.call(bas.children, function (c) { if (!c.classList.contains('ob-voile')) occupe += c.getBoundingClientRect().height; });
    var cs = bas ? W.getComputedStyle(bas) : null, gaps = cs ? (parseFloat(cs.rowGap) || 0) * Math.max(0, bas.children.length - 2) : 0;
    return Math.round((1 - (occupe + gaps) / h) * 1000) / 1000;
  }

  /* ---------- Au chargement : texte agrandi et images en échec (rien n'est inséré) ---------- */
  function grandTexte() {
    try {
      var b = parseFloat(W.getComputedStyle(D.documentElement).fontSize) || 16;
      var u = W.CSS && W.CSS.supports && W.CSS.supports('font', '-apple-system-body') ? 17 : 16;
      D.documentElement.classList.toggle('ob-grand-texte', b > u * 1.3);
    } catch (e) { /* rien */ }
  }
  function surErreur(e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    var med = img.closest && img.closest('.ob-medal');
    var reste = (img.getAttribute('data-replis') || '').split('|').filter(Boolean);
    if (reste.length) {
      img.setAttribute('data-replis', reste.slice(1).join('|'));
      img.src = reste[0];
      return;
    }
    if (med) med.classList.add('ob-medal--manque');
    else if (img.closest && img.closest('.ob-hero,.ob-carte-img,.ob-vide,.ob-carte-fin')) img.classList.add('ob-img--manque');
  }
  function surClic(e) {
    var b = e.target.closest && e.target.closest('.ob-mention--credit');
    if (!b) return;
    var t = D.getElementById(b.getAttribute('aria-controls')), ouvert = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', ouvert ? 'false' : 'true');
    if (t) t.hidden = ouvert;
  }
  if (D && D.addEventListener) {
    grandTexte();
    D.addEventListener('error', surErreur, true);
    D.addEventListener('click', surClic);
  }

  var OBKit = W.OBKit = {
    version: 1,
    maintenant: function () { return Date.now(); },
    esc: esc, titre: titre, mot: mot, langue: langue, nombre: nombre,
    picto: picto, pictos: function () { return Object.keys(PICTOS); }, glyphe: glyphe, GLYPHES: Object.keys(G),
    medal: medal, medalLib: medalLib, houle: houle, jauge: jauge, chiffre: chiffre, chiffres: chiffres,
    source: source, texteSource: texteSource, mention: mention, squel: squel, btn: btn, pastille: pastille,
    hero: hero, carteImg: carteImg, carteFin: carteFin, rangee: rangee, vide: vide, erreur: erreur, etat: etat,
    poulpyVivant: poulpyVivant, poulpyJoue: poulpyJoue, poulpyPose: poseSrc, poulpyBoucle: boucleChoisie, POULPY_BOUCLES: Object.keys(BOUCLES),
    feuille: feuille, toast: toast, vivant: vivant, mesureHero: mesureHero, noeud: noeud,
    geste: geste, couches: couches, reseau: reseau, envois: envois, images: images,
    ambiance: ambiance, teinte: teinte
  };
})(typeof window !== 'undefined' ? window : globalThis);
