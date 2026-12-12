# Reprise du projet Ocean Buddy (état au 12 décembre 2026)

Cette fiche sert à quiconque reprend le travail (personne ou assistant). Elle ne contient que des informations
techniques : rien de privé, aucun identifiant. Le dépôt est public.

## Ce que veut le fondateur, en clair

- **Garder le format actuel de l'app** (accueil, Explorer, Pays, Voyages, Profil, fiches de spot) et **l'améliorer** :
  plus de mouvement, plus de fluidité, espace mieux utilisé, plus de contenu utile.
- Deux refontes visuelles ont été **rejetées** le 12 décembre : la refonte « bleu nuit » de la branche `interface`
  et une planche « agence de voyage ». Ne pas les reprendre, ne pas fusionner `interface` sans son accord.
- Pas de décor de Noël. Pas de style enfantin. Vérifier à l'écran (375, 390, 430 px) avant de montrer.
- Rien n'est mis en ligne sans son accord écrit dans la conversation, donné pour le lot en question.

## Où en est le code

- `main` est la version en ligne : site https://oceanbuddy.app (Cloudflare Pages) et GitHub Pages (lu par les apps
  installées, mises à jour directes dans `app-update/`).
- Branche de travail : `motion-plus` (même contenu que `main` après chaque publication).
- Autres branches, non publiées : `interface` (refonte rejetée, garde le bloc « avis en ligne »), `tribu`,
  `prochaine-version`.

## Ce qui a été fait le 12 décembre

1. **Mouvement, seconde couche** : `motion-plus.css` et `motion-plus.js`, branchés dans `index.html` juste après
   `motion.css` et `motion.js`.
   - lié au défilement : photo d'ouverture de l'accueil en profondeur, cartes des rangées qui se posent en glissant,
     profondeur des cartes de pays, blocs qui se posent en entrant par le bas (Pays, liste d'Explorer, Profil, fiche) ;
   - cascades à l'arrivée d'un écran : filtres d'Explorer et de Pays, feuille de la carte, pictogrammes, relevés et
     onglets de la fiche ;
   - chiffres qui montent jusqu'à leur valeur (carnet du mois, relevés de la fiche, compteurs).
   - Règles tenues : rien en mouvement réduit, aucune boucle, aucune hauteur changée, repli immobile si le navigateur
     ne sait pas lier une animation au défilement.
2. **Décor de Noël éteint** : `OUVERT=false` dans `noel-model.js` ; `?saison=noel` le rallume pour un essai.
3. **Place** : en-tête d'Explorer resserré sur la vue Planète (fin de `ui-listes.css`).
4. **Fluidité** : `content-visibility:auto` sur les blocs hors écran de Pays, de l'accueil et du Profil (fin de
   `motion-plus.css`). Mesures, processeur ralenti quatre fois dans Chrome : retour à l'accueil 345 → 149 ms de
   blocage, accueil → Pays 262 → 166 ms, ouverture d'une fiche 655 → 398 ms.

5. **Voyages** (après la dernière mise en ligne, sur la branche `motion-plus`) : carnet vide resserré (les idées de
   voyage remontent à l'écran, fin de `ui-listes.css`), illustration qui se pose, étapes qui s'allument l'une après
   l'autre.

6. **Mise en ligne du 12 décembre au soir** : `main` contient tout ce qui précède (mise à jour directe
   `202612122109`). Contrôle après coup à 375 et 430 px et en anglais : aucun débordement, aucune erreur.

## Prochaine amélioration proposée : les catégories de spots sur l'accueil

Le fondateur a parlé des « catégories de spots » et de « rajouter plus de choses ». Tout existe à moitié :
`COLLECTIONS` dans `home-feed.js` (lagons, vagues de légende, plongées, l'été au frais, débuter, îles du bout du
monde) et la fonction `moods()` (tuiles « Envies du moment », textes déjà traduits), mais l'accueil actuel
(`renderV2`) ne les affiche plus. Ce qui manque : une destination. La liste d'Explorer (`explore-list.js`) sait
filtrer par sport, niveau, saison, favoris, pays, pas par collection. À faire dans l'ordre : montrer une capture au
fondateur, ajouter un filtre « collection » à la liste d'Explorer, puis la rubrique sur l'accueil. Attention : il a
aussi demandé le 16 novembre « moins d'informations d'un coup » ; ne pas dépasser une rubrique de plus.

## Ce qui a été essayé sans suite

- Première ouverture d'Explorer : le temps part dans l'envoi de l'image de la Terre à la carte graphique
  (`streamTexture`, `ocean-globe.js`), déjà découpé en bandes pendant les moments d'inactivité. Pas de gain simple
  trouvé ; ne pas y passer du temps sans mesure sur un vrai téléphone.
- Test sur le moteur de Safari : aucun simulateur d'iPhone installé, et Safari refuse d'être piloté tant que
  « Autoriser l'automatisation à distance » n'est pas coché dans ses réglages (menu Développement). À faire par le
  fondateur s'il le souhaite.

## Ce qui reste à faire (par ordre d'intérêt)

1. Vérifier sur un vrai iPhone : les animations liées au défilement n'ont été vues que dans Chrome.
4. Place sur l'accueil : rien de changé ; le fondateur l'a demandé (« optimiser l'espace »).
5. Contenu en plus : rien d'ajouté ; il l'a demandé aussi (« tu rajoutes beaucoup plus de choses »).
6. Le calendrier de l'Avent n'existe plus à l'écran ; son code reste, éteint.

## Comment travailler

- Tests : `npm test` (environ 5 minutes, tout doit passer). Contrôle de démarrage : `npm run check:boot`
  (obligatoire avant toute mise à jour directe des apps).
- Après toute modification JavaScript ou CSS : `python3 scripts/version-assets.py`.
- Publication (seulement sur accord écrit) : voir `AGENTS.md`, section « À la fin d'une modification », et
  `docs/ADRESSE-PUBLIQUE.md`. Jamais de `git push --force`.
- Mesurer avant d'optimiser : tâches longues (`PerformanceObserver`, type `longtask`) et durée des images pendant un
  geste, avec le processeur ralenti quatre fois ; comparer avant et après.
- Les règles de `motion.css` et `motion.js` sont tenues par des tests (durées de 120 à 380 ms, aucune boucle) : le
  mouvement nouveau va dans `motion-plus.css` et `motion-plus.js`.
