#!/usr/bin/env node
/*
 * Pictos peints : le chemin final de chacun, résolu à la fabrication, jamais à l'écran (DIRECTION.md § 4.3 et § 10.2).
 *
 *   node scripts/build-pictos.mjs              # écrit ob-pictos.json et la table embarquée dans ob-kit.js
 *   node scripts/build-pictos.mjs --verifier   # échoue si l'un des deux n'est pas à jour (rien n'est écrit)
 *
 * Pour chaque picto attendu (fichier commandé dans PICTOS.md ou au § 10.4), le script regarde si le fichier est livré.
 * S'il l'est, c'est lui. Sinon, c'est l'image peinte existante la plus proche, choisie à la main dans la table ci-dessous
 * (jamais un trait fin). OBKit.picto(nom) lit ensuite cette table de façon synchrone : aucun « onerror » en chaîne.
 *
 * Formes (elles disent au médaillon comment poser l'image) :
 *   medaillon : picto commandé, scène peinte qui remplit le carré aux coins doux (§ 4.3, object-fit: cover) ;
 *   peint     : peinture carrée du dépôt (assets/fiche, assets/ui/sports…), dans le carré aux coins doux du § 4.3 ;
 *   plat      : pictogramme plein de l'ancien jeu (assets/pictos/pictos), posé sur fond sable : repli quand aucune
 *               peinture ne convient ; il reste plein, jamais un trait fin ;
 *   scene     : grande scène (états vides, cartes de fin), jamais recadrée en vignette.
 *
 * Fichiers déjà présents à l'adresse attendue mais qui sont l'ANCIEN jeu (sports et niveaux plats que PICTOS.md
 * remplace) : reconnus par leur empreinte (ANCIENS) et traités comme « pas encore livrés ».
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* Tailles d'affichage : la table du § 10.2, qui fait foi face à PICTOS.md. */
export const TAILLES = {
  onglets: { repos: 28, actif: 44 },
  envies: { accueil: 64 },
  sports: { pastille: 32, onboarding: 72 },
  niveaux: { pastille: 32, profil: 44 },
  fiche: { onglets: 32 },
  chiffres: { chiffre: 36 },
  faits: { story: 44, fiche: 28 },
  actions: { fin: 64 },
  tribu: { choix: 44, carte: 24 },
  pepites: { liste: 44 },
  voyages: { liste: 44 },
  sac: { liste: 44 },
  alertes: { carte: 24 },
  profil: { liste: 36 }
};

/* Empreintes (sha256, 12 premiers caractères) des anciens pictos plats encore présents aux adresses attendues. */
export const ANCIENS = new Set([
  'f4f91a7fa03f', '40291d1b802c', '928e0b455661', '1bc7f17d3be1', '9d199eadeda6', '1e0735e8b2a5', '3a966f7baa4b',
  '048ce4390176', '7bf59699b24b', '3e39a3ce6cd0', 'dc9091a6003b', '860669541f13', '8abd44e09e11'
]);

const P = n => `assets/pictos/pictos/${n}.webp`;
const F = n => `assets/fiche/${n}.webp`;
/* [famille, nom, fichier attendu, repli, forme du repli] */
const SPORTS = ['surf', 'bodyboard', 'baignade', 'paddle', 'kayak', 'snorkeling', 'plongee', 'kitesurf', 'windsurf'];
export const TABLE = [
  /* Barre d'onglets (PICTOS.md § 1) : repos et actif. */
  ['onglets', 'accueil', 'assets/pictos/onglets-app/tab-accueil.webp', F('cabane'), 'peint'],
  ['onglets', 'explorer', 'assets/pictos/onglets-app/tab-explorer.webp', 'assets/ui/tour-du-monde.webp', 'peint'],
  ['onglets', 'tribu', 'assets/pictos/onglets-app/tab-tribu.webp', F('fete'), 'peint'],
  ['onglets', 'voyages', 'assets/pictos/onglets-app/tab-voyages.webp', F('sac'), 'peint'],
  ['onglets', 'profil', 'assets/pictos/onglets-app/tab-profil.webp', F('sac/serviette'), 'peint'],
  ['onglets', 'accueil-actif', 'assets/pictos/onglets-app/tab-accueil-actif.webp', '=onglets/accueil'],
  ['onglets', 'explorer-actif', 'assets/pictos/onglets-app/tab-explorer-actif.webp', '=onglets/explorer'],
  ['onglets', 'tribu-actif', 'assets/pictos/onglets-app/tab-tribu-actif.webp', '=onglets/tribu'],
  ['onglets', 'voyages-actif', 'assets/pictos/onglets-app/tab-voyages-actif.webp', '=onglets/voyages'],
  ['onglets', 'profil-actif', 'assets/pictos/onglets-app/tab-profil-actif.webp', '=onglets/profil'],
  /* Envies de l'accueil (§ 2). */
  ['envies', 'vagues', 'assets/pictos/envies/vagues.webp', F('houle'), 'peint'],
  ['envies', 'eau-turquoise', 'assets/pictos/envies/eau-turquoise.webp', F('saisons/air'), 'peint'],
  ['envies', 'en-famille', 'assets/pictos/envies/en-famille.webp', 'assets/ui/sports/baignade.webp', 'peint'],
  ['envies', 'loin-de-tout', 'assets/pictos/envies/loin-de-tout.webp', F('cabane'), 'peint'],
  ['envies', 'sous-l-eau', 'assets/pictos/envies/sous-l-eau.webp', 'assets/ui/sports/snorkeling.webp', 'peint'],
  ['envies', 'du-vent', 'assets/pictos/envies/du-vent.webp', 'assets/ui/sports/kitesurf.webp', 'peint'],
  ['envies', 'au-calme', 'assets/pictos/envies/au-calme.webp', 'assets/ui/sports/paddle.webp', 'peint'],
  ['envies', 'culture', 'assets/pictos/envies/culture.webp', F('marche'), 'peint'],
  /* Sports (§ 3) : les fichiers actuels de même nom sont l'ancien jeu plat ; repli sur les scènes peintes. */
  ...SPORTS.map(s => ['sports', s, `assets/pictos/sports/${s}.webp`, `assets/ui/sports/${s}.webp`, 'peint']),
  ['sports', 'all', 'assets/pictos/sports/all.webp', F('houle'), 'peint'],
  /* Niveaux (§ 4) : mer calme, vague moyenne, grosse vague. */
  ['niveaux', 'debutant', 'assets/pictos/niveaux/debutant.webp', F('saisons/air'), 'peint'],
  ['niveaux', 'intermediaire', 'assets/pictos/niveaux/intermediaire.webp', F('houle'), 'peint'],
  ['niveaux', 'expert', 'assets/pictos/niveaux/expert.webp', F('securite/danger'), 'peint'],
  /* Rubriques de la fiche (§ 5). */
  ['fiche', 'conditions', 'assets/pictos/fiche/conditions.webp', F('houle'), 'peint'],
  ['fiche', 'le-coin', 'assets/pictos/fiche/le-coin.webp', F('cabane'), 'peint'],
  ['fiche', 'nature', 'assets/pictos/fiche/nature.webp', F('dauphin'), 'peint'],
  ['fiche', 'securite', 'assets/pictos/fiche/securite.webp', F('bouee'), 'peint'],
  ['fiche', 'saisons', 'assets/pictos/fiche/saisons.webp', F('soleil'), 'peint'],
  ['fiche', 'preparer', 'assets/pictos/fiche/preparer.webp', F('sac'), 'peint'],
  /* Chiffres clés (§ 6, et § 10.4 : acces, niveau). */
  ['chiffres', 'houle', 'assets/pictos/chiffres/houle.webp', F('houle'), 'peint'],
  ['chiffres', 'vent', 'assets/pictos/chiffres/vent.webp', F('saisons/vent'), 'peint'],
  ['chiffres', 'eau', 'assets/pictos/chiffres/eau.webp', F('eau'), 'peint'],
  ['chiffres', 'maree', 'assets/pictos/chiffres/maree.webp', 'assets/apprendre/la-maree.webp', 'peint'],
  ['chiffres', 'danger', 'assets/pictos/chiffres/danger.webp', F('securite/danger'), 'peint'],
  ['chiffres', 'foule', 'assets/pictos/chiffres/foule.webp', 'assets/apprendre/respecter-les-locaux.webp', 'peint'],
  ['chiffres', 'acces', 'assets/pictos/chiffres/acces.webp', F('panneau'), 'peint'],
  ['chiffres', 'niveau', 'assets/pictos/chiffres/niveau.webp', 'assets/apprendre/lire-une-vague.webp', 'peint'],
  /* Faits de la story et des fiches (§ 7, compléments du § 10.4). */
  ['faits', 'aeroport', 'assets/pictos/faits/aeroport.webp', F('sac'), 'peint'],
  ['faits', 'conduite', 'assets/pictos/faits/conduite.webp', F('panneau'), 'peint'],
  ['faits', 'temperature-eau', 'assets/pictos/faits/temperature-eau.webp', F('eau'), 'peint'],
  ['faits', 'combinaison', 'assets/pictos/faits/combinaison.webp', F('sac/combinaison'), 'peint'],
  ['faits', 'saison', 'assets/pictos/faits/saison.webp', F('soleil'), 'peint'],
  ['faits', 'jauge-danger', 'assets/pictos/faits/jauge-danger.webp', F('securite/danger'), 'peint'],
  ['faits', 'recif', 'assets/pictos/faits/recif.webp', 'assets/ui/sports/snorkeling.webp', 'peint'],
  ['faits', 'sortie-grotte', 'assets/pictos/faits/sortie-grotte.webp', 'assets/apprendre/la-maree.webp', 'peint'],
  ['faits', 'acces', 'assets/pictos/faits/acces.webp', F('panneau'), 'peint'],
  ['faits', 'bonjour', 'assets/pictos/faits/bonjour.webp', F('accueil'), 'peint'],
  ['faits', 'merci', 'assets/pictos/faits/merci.webp', F('accueil'), 'peint'],
  ['faits', 'a-gouter', 'assets/pictos/faits/a-gouter.webp', F('table'), 'peint'],
  ['faits', 'la-fete', 'assets/pictos/faits/la-fete.webp', F('fete'), 'peint'],
  ['faits', 'la-coutume', 'assets/pictos/faits/la-coutume.webp', F('coutume'), 'peint'],
  ['faits', 'niveau', 'assets/pictos/faits/niveau.webp', 'assets/apprendre/lire-une-vague.webp', 'peint'],
  ['faits', 'especes', 'assets/pictos/faits/especes.webp', F('dauphin'), 'peint'],
  ['faits', 'oursin', 'assets/pictos/faits/oursin.webp', P('oursin'), 'plat'],
  ['faits', 'meduse', 'assets/pictos/faits/meduse.webp', P('meduse'), 'plat'],
  ['faits', 'requin', 'assets/pictos/faits/requin.webp', P('requin'), 'plat'],
  ['faits', 'courant', 'assets/pictos/faits/courant.webp', 'assets/apprendre/courants-et-baines.webp', 'peint'],
  ['faits', 'vue-360', 'assets/pictos/faits/vue-360.webp', 'assets/ui/tour-du-monde.webp', 'peint'],
  ['faits', 'parler', 'assets/pictos/faits/parler.webp', 'assets/apprendre/respecter-les-locaux.webp', 'peint'],
  ['faits', 'respect', 'assets/pictos/faits/respect.webp', 'assets/apprendre/respecter-les-locaux.webp', 'peint'],
  /* Actions de fin de story (§ 10.4, noms de fichiers). */
  ['actions', 'voyage', 'assets/pictos/actions/voyage.webp', 'assets/pictos/actions/ajouter-voyage.webp', 'medaillon'],
  ['actions', 'tribu', 'assets/pictos/actions/tribu.webp', 'assets/pictos/actions/partager-tribu.webp', 'medaillon'],
  /* Livrées sous un autre nom par le moteur (1daf9f1a) : pépites et sécurité reprennent tribu/pepites et fiche/securite. */
  ['actions', 'pepites', 'assets/pictos/actions/pepites.webp', 'assets/pictos/tribu/pepites.webp', 'medaillon'],
  ['actions', 'vue-360', 'assets/pictos/actions/vue-360.webp', 'assets/pictos/actions/explorer-360.webp', 'medaillon'],
  ['actions', 'securite', 'assets/pictos/actions/securite.webp', '=fiche/securite'],
  ['actions', 'raconter', 'assets/pictos/actions/raconter.webp', 'assets/apprendre/lire-une-vague.webp', 'peint'],
  /* Tribu (§ 9). */
  ['tribu', 'fil', 'assets/pictos/tribu/fil.webp', F('fete'), 'peint'],
  ['tribu', 'questions', 'assets/pictos/tribu/questions.webp', 'assets/ui/jouer-quiz.webp', 'peint'],
  ['tribu', 'apprendre', 'assets/pictos/tribu/apprendre.webp', 'assets/apprendre/lire-une-vague.webp', 'peint'],
  ['tribu', 'pepites', 'assets/pictos/tribu/pepites.webp', F('marche'), 'peint'],
  ['tribu', 'raconter', 'assets/pictos/tribu/raconter.webp', 'assets/apprendre/etiquette-line-up.webp', 'peint'],
  ['tribu', 'merci', 'assets/pictos/tribu/merci.webp', F('accueil'), 'peint'],
  ['tribu', 'repondre', 'assets/pictos/tribu/repondre.webp', 'assets/apprendre/respecter-les-locaux.webp', 'peint'],
  ['tribu', 'signaler', 'assets/pictos/tribu/signaler.webp', P('drapeau_attention'), 'plat'],
  /* Pépites (§ 10, clés de CATEGORIES dans pepites-model.js). */
  ['pepites', 'manger', 'assets/pictos/pepites/manger.webp', F('table'), 'peint'],
  ['pepites', 'se-changer', 'assets/pictos/pepites/se-changer.webp', F('sac/serviette'), 'peint'],
  ['pepites', 'coucher-soleil', 'assets/pictos/pepites/coucher-soleil.webp', F('soleil'), 'peint'],
  ['pepites', 'avec-enfants', 'assets/pictos/pepites/avec-enfants.webp', 'assets/ui/sports/baignade.webp', 'peint'],
  ['pepites', 'abri-vent', 'assets/pictos/pepites/abri-vent.webp', F('saisons/vent'), 'peint'],
  ['pepites', 'reparer', 'assets/pictos/pepites/reparer.webp', F('sur-place/location'), 'peint'],
  ['pepites', 'secret', 'assets/pictos/pepites/secret.webp', P('cadenas'), 'plat'],
  /* Alertes des retours (§ 11) : 24 px, pictogrammes pleins tant que les médaillons ne sont pas livrés. */
  ['alertes', 'courant-fort', 'assets/pictos/alertes/courant-fort.webp', P('spirale'), 'plat'],
  ['alertes', 'baine', 'assets/pictos/alertes/baine.webp', P('wave'), 'plat'],
  ['alertes', 'rochers', 'assets/pictos/alertes/rochers.webp', P('rocher'), 'plat'],
  ['alertes', 'oursins', 'assets/pictos/alertes/oursins.webp', P('oursin'), 'plat'],
  ['alertes', 'meduses', 'assets/pictos/alertes/meduses.webp', P('meduse'), 'plat'],
  ['alertes', 'foule-tendue', 'assets/pictos/alertes/foule-tendue.webp', P('affluence'), 'plat'],
  ['alertes', 'bateaux', 'assets/pictos/alertes/bateaux.webp', P('bateau'), 'plat'],
  ['alertes', 'eau-sale', 'assets/pictos/alertes/eau-sale.webp', P('bouteille'), 'plat'],
  ['alertes', 'vent-rafaleux', 'assets/pictos/alertes/vent-rafaleux.webp', P('vent'), 'plat'],
  ['alertes', 'acces-difficile', 'assets/pictos/alertes/acces-difficile.webp', P('marche'), 'plat'],
  ['alertes', 'parking-payant', 'assets/pictos/alertes/parking-payant.webp', P('interdit'), 'plat'],
  /* Voyages (§ 12). */
  ['voyages', 'nouveau-voyage', 'assets/pictos/voyages/nouveau-voyage.webp', F('sac'), 'peint'],
  ['voyages', 'compte-a-rebours', 'assets/pictos/voyages/compte-a-rebours.webp', F('soleil'), 'peint'],
  ['voyages', 'sac', 'assets/pictos/voyages/sac.webp', F('sac'), 'peint'],
  ['voyages', 'itineraire', 'assets/pictos/voyages/itineraire.webp', 'assets/ui/accueil-spots.webp', 'peint'],
  ['voyages', 'carnet', 'assets/pictos/voyages/carnet.webp', 'assets/ui/tampon-vague.webp', 'peint'],
  ['voyages', 'partager', 'assets/pictos/voyages/partager.webp', F('accueil'), 'peint'],
  /* Sac « Avant de partir » (§ 10.4). */
  ['sac', 'passeport', 'assets/pictos/sac/passeport.webp', F('sac'), 'peint'],
  ['sac', 'gourde', 'assets/pictos/sac/gourde.webp', F('sac/gourde'), 'peint'],
  ['sac', 'creme', 'assets/pictos/sac/creme.webp', F('sac/creme'), 'peint'],
  ['sac', 'assurance', 'assets/pictos/sac/assurance.webp', F('bouee'), 'peint'],
  ['sac', 'transport', 'assets/pictos/sac/transport.webp', F('panneau'), 'peint'],
  ['sac', 'hebergement', 'assets/pictos/sac/hebergement.webp', F('cabane'), 'peint'],
  /* Profil (§ 13, compléments du § 10.4). */
  ['profil', 'mes-spots', 'assets/pictos/profil/mes-spots.webp', 'assets/ui/accueil-spots.webp', 'peint'],
  ['profil', 'favoris', 'assets/pictos/profil/favoris.webp', P('coeur'), 'plat'],
  ['profil', 'carnet-tampons', 'assets/pictos/profil/carnet-tampons.webp', 'assets/ui/tampon-vague.webp', 'peint'],
  ['profil', 'reglages', 'assets/pictos/profil/reglages.webp', F('sac/lignes'), 'peint'],
  ['profil', 'langue', 'assets/pictos/profil/langue.webp', F('accueil'), 'peint'],
  ['profil', 'unites', 'assets/pictos/profil/unites.webp', F('eau'), 'peint'],
  ['profil', 'parle-nous', 'assets/pictos/profil/parle-nous.webp', 'assets/apprendre/respecter-les-locaux.webp', 'peint'],
  ['profil', 'donnees', 'assets/pictos/profil/donnees.webp', P('cadenas'), 'plat'],
  ['profil', 'hors-ligne', 'assets/pictos/profil/hors-ligne.webp', F('sac'), 'peint'],
  ['profil', 'compte', 'assets/pictos/profil/compte.webp', P('cadenas'), 'plat'],
  ['profil', 'aide', 'assets/pictos/profil/aide.webp', F('bouee'), 'peint'],
  ['profil', 'apparence', 'assets/pictos/profil/apparence.webp', F('soleil'), 'peint'],
  ['profil', 'auteurs-masques', 'assets/pictos/profil/auteurs-masques.webp', F('coutume'), 'peint'],
  ['profil', 'regles', 'assets/pictos/profil/regles.webp', F('panneau'), 'peint'],
  /* Actions courantes du kit : le cœur (enregistrer), Poulpy pour les toasts. */
  ['actions', 'coeur', 'assets/pictos/actions/coeur.webp', P('coeur'), 'plat'],
  /* Grandes scènes des états (PICTOS.md § 14, § 10.4) et de l'interface. */
  ['etats', 'rien-trouve', 'assets/etats/rien-trouve.webp', 'assets/ui/mes-spots-vide.webp', 'scene'],
  ['etats', 'vide-voyages', 'assets/etats/vide-voyages.webp', 'assets/ui/accueil-spots.webp', 'scene'],
  ['etats', 'vide-tribu', 'assets/etats/vide-tribu.webp', 'assets/apprendre/etiquette-line-up.webp', 'scene'],
  ['etats', 'hors-ligne', 'assets/etats/hors-ligne.webp', F('sac/serviette'), 'scene'],
  ['etats', 'erreur', 'assets/etats/erreur.webp', F('cabane'), 'scene'],
  ['etats', 'erreur-serveur', 'assets/etats/erreur-serveur.webp', F('cabane'), 'scene'],
  ['etats', 'erreur-carte', 'assets/etats/erreur-carte.webp', 'assets/ui/tour-du-monde.webp', 'scene'],
  ['etats', 'profil-sans-favori', 'assets/etats/profil-sans-favori.webp', F('sac/serviette'), 'scene'],
  ['ui', 'planete-fin', 'assets/ui/planete-fin.webp', 'assets/ui/tour-du-monde.webp', 'scene'],
  ['ui', 'immersion', 'assets/ui/immersion.webp', 'assets/ui/sports/plongee.webp', 'scene'],
  /* Scène peinte générique de chaque sport : dernier repli d'un héros ou d'une carte dont l'image manque (§ 4.1). */
  ...SPORTS.map(s => ['scenes', s, `assets/ui/sports/${s}.webp`, `assets/ui/sports/${s}.webp`, 'scene']),
  ['scenes', 'all', 'assets/ui/accueil-spots.webp', 'assets/ui/accueil-spots.webp', 'scene']
];

const existe = rel => fs.existsSync(path.join(RACINE, rel));
const empreinte = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(RACINE, rel))).digest('hex').slice(0, 12);
export function livre(rel) { return existe(rel) && !ANCIENS.has(empreinte(rel)); }

/* Résout la table : chemin final, forme, et si le picto commandé est livré. */
export function construire() {
  const pictos = {};
  for (const [famille, nom, attendu, repli, forme] of TABLE) {
    const cle = famille + '/' + nom;
    if (pictos[cle]) throw new Error('picto en double : ' + cle);
    if (livre(attendu)) pictos[cle] = { src: attendu, forme: famille === 'etats' || famille === 'ui' || famille === 'scenes' ? 'scene' : 'medaillon', livre: true };
    else if (repli.startsWith('=')) {
      const base = pictos[repli.slice(1)];
      if (!base) throw new Error(`${cle} : repli ${repli} inconnu (il doit le précéder)`);
      pictos[cle] = { src: base.src, forme: base.forme, livre: false };
    } else {
      if (!existe(repli)) throw new Error(`${cle} : repli absent du disque (${repli})`);
      pictos[cle] = { src: repli, forme, livre: false };
    }
  }
  return {
    _: 'Généré par scripts/build-pictos.mjs : ne pas modifier à la main. Chemin final de chaque picto (livré, ou repli peint choisi à la main). DIRECTION.md § 4.3 et § 10.2.',
    tailles: TAILLES,
    pictos
  };
}

/* Table compacte embarquée dans ob-kit.js : { "famille/nom": ["chemin", "forme"] }. */
export function tableEmbarquee(donnees) {
  const t = {};
  for (const [k, v] of Object.entries(donnees.pictos)) t[k] = [v.src, v.forme];
  return JSON.stringify(t);
}
const DEBUT = '/*@pictos*/', FIN = '/*@/pictos*/';
export function injecter(js, donnees) {
  const i = js.indexOf(DEBUT), j = js.indexOf(FIN);
  if (i < 0 || j < i) throw new Error('marqueurs /*@pictos*/ … /*@/pictos*/ absents de ob-kit.js');
  return js.slice(0, i + DEBUT.length) + tableEmbarquee(donnees) + js.slice(j);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const verifier = process.argv.includes('--verifier');
  const donnees = construire();
  const json = JSON.stringify(donnees, null, 1) + '\n';
  const fJson = path.join(RACINE, 'ob-pictos.json'), fKit = path.join(RACINE, 'ob-kit.js');
  const kit = fs.readFileSync(fKit, 'utf8'), kit2 = injecter(kit, donnees);
  const avant = fs.existsSync(fJson) ? fs.readFileSync(fJson, 'utf8') : '';
  if (verifier) {
    const ok = avant === json && kit === kit2;
    console.log(ok ? 'ob-pictos.json et ob-kit.js à jour.' : 'À régénérer : node scripts/build-pictos.mjs');
    process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(fJson, json);
  fs.writeFileSync(fKit, kit2);
  const n = Object.values(donnees.pictos), l = n.filter(p => p.livre).length;
  console.log(`${n.length} pictos : ${l} livrés, ${n.length - l} en repli peint.`);
}
