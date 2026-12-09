# Ocean Buddy : direction de la vraie interface

**Date : 8 décembre 2026. Version 2, corrigée après la critique indépendante** (le détail des changements est au § 14, les points non retenus au § 12, les décisions qui attendent Thomas au § 13).

Document de direction artistique et produit. Il remplace les maquettes comme référence : un développeur doit pouvoir coder un écran avec ce seul fichier, `PICTOS.md` et le cahier `RECHERCHE-UX.md` (les numéros « critère n » renvoient à sa grille § 7, « § 3.x » à ses écrans). Sur le **contenu** des écrans, `VIS-LE-AVANT.md` prime : quand ce document s'en écartait, il a été réaligné.

## Sommaire

1. Intention
2. Palette (jetons, contrastes, zones d'immersion, sports)
3. Typographie (Fraunces et Figtree, échelle, Dynamic Type, langues)
4. Bibliothèque de composants (4.1 à 4.17)
5. Mouvement (jetons réels, données vivantes, boucles permises)
6. Poulpy (lieux, états, réactions avec repli sans clip)
7. Écran par écran : 7.1 Accueil · 7.2 Explorer, carte · 7.3 Recherche · 7.4 Fiche · 7.5 Story · 7.6 Tribu · 7.7 Apprendre · 7.8 Voyages · 7.9 Profil et réglages · 7.10 Onboarding · 7.11 Hors ligne · 7.12 Partage · 7.13 Page pays · 7.14 Chat de Poulpy
8. Barre d'onglets iOS : décision
9. Plan de réalisation en lots (règles, contrat avec le moteur, lots 0a à Z)
10. Visuels à commander (règle de la mention, ordre par écran, liste)
11. Grands écrans, transparence, contraste, lecteur d'écran
12. Arbitrages (points de la critique non retenus tels quels)
13. Questions pour Thomas
14. Ce qui a changé après la critique

Sources : les audits des 7 designers du 8 décembre (accueil, Explorer, fiche et story, Tribu et Apprendre, Voyages, Profil et onboarding, système), la maquette `docs/maquettes/plein-de-vie.html`, les captures de l'app actuelle, les illustrations déjà produites (`assets/fiche/faits/`, `assets/apprendre/`, `assets/scenes/`, `assets/fiche/*.webp`, `assets/poulpy/adulte/`), puis la critique indépendante du 8 décembre (40 problèmes, 11 oublis).

Ce qui a été vérifié pour écrire ce document : la maquette, l'accueil et la fiche d'Uluwatu ont été capturés et regardés en 390 px ; tous les contrastes du § 2 ont été calculés (formule WCAG 2.2), y compris ceux ajoutés en version 2 (voile à plateau, verre, corail foncé, plongée de nuit, lignes) ; les jetons de `motion.css`, les rubriques de `tribu-screen.js`, les champs de `data/catalog.json` et les modules de la branche tribu ont été relus. Rien n'a été mesuré sur un vrai téléphone : toutes les durées, tailles de pictos et budgets de vitesse restent à confirmer à l'écran.

---

## 1. Intention

1. **On voit le lieu avant de lire un chiffre.** Chaque écran s'ouvre sur une image qui occupe au moins 40 % de la hauteur : une vraie photo du spot, ou une scène peinte de gens et de culture. Le texte vient après, une phrase à la fois.
2. **Deux matières, jamais mélangées au hasard.** La *photo réelle* dit « c'est comme ça là-bas ». La *peinture* (gouache chaude, personnages adultes, lumière de fin de journée) dit « voilà comment on y vit ». Les pictos sont de petites scènes vivantes en carré aux coins doux (§ 4.3), pas des traits.
3. **La nuit du lieu porte les images.** Toute l'app est posée sur une nuit profonde teintée par le lieu affiché (§ 2.1) : la photo coule dans la page et les vignettes brillent comme des fenêtres. Le réglage « Plein soleil » passe en papier chaud à aplats pour lire dehors.
4. **Tout bouge pour une raison.** La houle bat à la vraie période du spot, la marée monte à la vraie heure, le J-x bascule, le tampon se pose. Les photos respirent (zoom lent), mais seulement à l'écran et dans la liste fermée du § 5.6.
5. **Poulpy accompagne, il ne coupe jamais la parole.** Il réagit en moins d'une seconde aux gestes utiles, puis il s'efface.

**Le juste milieu (consigne de Thomas, 8 déc., nuit, pour toute l'interface)** : « c'est vraiment l'ambiance de l'appli qui doit être vivante. On doit ressortir vivant sans être oppressé avec trop d'informations… pas trop de détails d'informations, mais assez pour que ça paraisse vivant. » Le ton est **professionnel, adulte, et fait rêver** : ni enfantin, ni « tableau de bord ». Règles pour chaque lot :
- La vie passe par les **images et le mouvement** (grandes scènes, photos qui respirent, Poulpy, transitions), **jamais** par la quantité de texte ou de chiffres.
- Par écran, **une seule idée forte** et **au plus 3 informations visibles d'emblée** ; le reste se découvre au toucher (feuille, dépli, page suivante).
- **Critère « densité »** (ajouté à la grille, mesuré à 390 x 844 et 430 x 932, au repos, sans défilement) : nombre d'éléments de texte visibles au-dessus de la ligne de flottaison (chaque nœud texte distinct : titre, kicker, phrase, chiffre avec son unité, libellé ; les libellés de la barre d'onglets ne comptent pas). Cible : **accueil ≤ 8**, **fiche ≤ 7**. Le test `densite.test.mjs` du lot Z le mesure dans Chrome sans tête ; chaque lot A et D le vérifie sur ses captures.

**Ce qui rend Ocean Buddy unique à l'œil** (aucun concurrent étudié ne l'a) :
- la *scène peinte de culture* à côté de la donnée de mer (Surfline n'a que des chiffres, Polarsteps que des photos de l'utilisateur, AllTrails que des cartes) ;
- le *médaillon peint* comme alphabet de toute l'app : onglets, sports, chiffres, faits, actions ;
- le *corail de Poulpy* réservé à l'action principale : un seul bouton corail par écran (sur la fiche, c'est « Vis-le avant ») ;
- les *titres Fraunces avec un mot en italique doré* (« Où l'océan *t'emmène*-t-il ? ») ;
- la *mer vivante* : une bande de houle animée par la donnée réelle sépare l'image du contenu, sur l'accueil, la fiche et les voyages.

---

## 2. Palette

### 2.1 Décision

> **DÉCIDÉ (8 déc., nuit) : « Nuit du lieu », avec un mode « Plein soleil »** (Thomas : « je te laisse entre tes mains », sur la recommandation de l'intégrateur, après 3 tours d'échantillons critiqués ; planche finale `ambiances-v3/planche.png`). Cette décision **remplace** le reste de ce § 2.1 (Jour par défaut, sable chaud) partout où ils divergent ; les valeurs du § 2.2 seront remplacées par le lot « Ambiance ». Les surcharges validées servent de référence exacte : `docs/interface/ambiance/_amb-nuitlieu.css` et `.js` (Nuit du lieu), `_amb-affiche.css` (Plein soleil).

- **Nuit du lieu, par défaut, partout** : page sombre et profonde dont la **teinte vient de la photo du lieu affiché** (comme Apple Music avec les pochettes). Uluwatu donne un bleu océan profond, Maafushi un lagon sarcelle, Raja Ampat un émeraude de jungle. La photo du haut **se fond** dans la page (plus clair et plus cyan sur 150 à 200 px, puis la teinte s'approfondit) ; jamais de coupure nette. La teinte se propage à toute la page : cartes en verre teinté, barre d'onglets, boutons du haut, bulle Poulpy.
  - **Teinte** : `OBKit.teinte(img|dom)` (nouveau, lot Ambiance) échantillonne la mer ou la végétation plutôt que la moyenne, ou lit `dom` des données (photos du mois, `mois.json`) ; **planchers** de saturation et de luminosité (jamais d'ardoise ni de gris, jamais de violet) ; le pétrole profond sert de teinte plancher pour une photo terne. Elle pose les variables `--ob-lieu-*` sur l'écran ; tous les jetons de page en dérivent. Transition de teinte de 400 ms entre deux lieux, aucune en mouvement réduit.
  - **Texte** : sable (jamais blanc pur) ; **corail brique à texte blanc** = l'unique accent d'action par écran ; **or** réservé à un seul élément par écran (le mot du mois). Contrastes mesurés sur la teinte la plus claire possible après plancher.
  - Les vignettes « Plus vivant » restent dorées et nettes, sans aucun filtre ni voile.
- **Plein soleil** (réglage Profil > Réglages > Ambiance : « Nuit du lieu / Plein soleil / Auto », `localStorage ob_ambiance_v1`, posé sur `html[data-ambiance]` par le script du rideau avant le premier rendu ; livré au lot Ambiance) : la direction **Affiche de voyage**. Papier chaud, vrais aplats lagon profond, sable et ocre passé ; bord en vague sous la photo ; mêmes règles d'accent. Pour lire dehors, en plein soleil. `Auto` suit la préférence claire/sombre du téléphone.
- **`.ob-immersion`** reste la portée des zones posées sur une image ; en Nuit du lieu elle ne change presque rien, en Plein soleil elle garde les zones d'image sombres.
- **Livré au lot Ambiance** : jetons dans `activity-theme.css` (`html[data-ambiance=nuit|soleil]`, plancher `--ob-lieu-*`), mise en forme dans `ambiance.css`, `OBKit.teinte` et `OBKit.ambiance` dans `ob-kit.js`, tests `tests/ambiance.test.js`. Le rideau de démarrage reste crème, identique au splash natif (changer le splash demande une version App Store).
- Défauts connus à corriger au lot Ambiance (relevés par le DA) : un seul placement pour les badges des vignettes (« Bon », points de sécurité, « Top en décembre » sur une ligne) ; tuiles Houle/Eau/Danger en verre teinté du lieu (pas en dalle marine opaque) ; plancher bleu océan en bas de page (vers `#0e2a44`, pas de marine neutre) ; crédit photo avec 10 à 12 px d'air ; voile d'accueil allégé à gauche ; pastilles de température des cartes pas coupées par la barre.

### 2.2 Jetons

Tous déclarés dans `activity-theme.css` (seul fichier autorisé à contenir des hex, test `cream-tokens.test.js`). Préfixe `--ob-`. Les anciens `--t-*` deviennent des alias de ces jetons (table au § 2.4).

**Jetons fixes (identiques dans les deux modes)**

| Jeton | Hex | Rôle |
|---|---|---|
| `--ob-nuit` | `#07242B` | fond des zones d'immersion, barre d'onglets, story |
| `--ob-nuit-2` | `#0D3A44` | cartes dans une zone d'immersion |
| `--ob-nuit-3` | `#14505C` | pastilles et champs dans une zone d'immersion |
| `--ob-sable` | `#FFF1DC` | texte sur nuit et sur photo voilée, fond des médaillons |
| `--ob-lagon` | `#22BDB0` | turquoise vivant : houle animée, anneau actif, barres de progression |
| `--ob-corail` | `#F2542D` | fond du bouton principal, cœur actif (l'orange de Poulpy) |
| `--ob-sur-corail` | `#1B1410` | texte et picto posés sur le corail |
| `--ob-soleil` | `#FFC24B` | mot en italique des titres, moments, bouton lecture, étoiles |
| `--ob-danger-vif` | `#E5383B` | liseré des alertes sur page de jour (jamais du texte, plus la jauge : § 2.3) |
| `--ob-voile` | `#04141B` | couleur des voiles sur photo (plateau à 80 %, § 2.3) |
| `--ob-verre` | `--ob-voile` à 66 % | fond des pastilles, boutons ronds et mentions posés sur une photo (jamais moins de 66 %) |
| `--ob-corail-fonce` | `#C24019` vers `#B93A14` | dégradé du bouton « Vis-le avant » (blanc dessus : 5,2 à 5,7:1) |
| `--ob-sport-nuit` | par sport, § 2.4 | accent du sport dans une zone d'immersion |

**Jetons de page (changent avec le mode)**

| Jeton | Jour | Nuit | Rôle |
|---|---|---|---|
| `--ob-fond` | `#FEF9EB` | `#07242B` | fond de page |
| `--ob-carte` | `#FFFDF7` | `#0D3A44` | cartes, feuilles |
| `--ob-carte-2` | `#FCEBCB` | `#14505C` | pastilles, zones teintées, squelettes |
| `--ob-encre` | `#10262E` | `#FFF1DC` | texte principal, titres |
| `--ob-encre-2` | `#4A5A5F` | `#A9C2C4` | texte secondaire, légendes |
| `--ob-ligne` | `#7C928F` | `#7FA9B1` | bord des champs et contrôles sur fond et carte (3:1) |
| `--ob-ligne-teinte` | `#66807C` | `#7FA9B1` | bord des contrôles posés sur `--ob-carte-2` (3,6:1 en jour, 3,5:1 sur nuit-3) |
| `--ob-filet` | encre à 12 % | sable à 14 % | filet décoratif de carte (via `color-mix`) |
| `--ob-lagon-texte` | `#0A6F6A` | `#22BDB0` | liens, pastille active, « Tout voir » |
| `--ob-corail-texte` | `#B93A14` | `#FF8A66` | texte d'action secondaire |
| `--ob-soleil-texte` | `#8A5300` | `#FFC24B` | « Possible », mention de fiabilité |
| `--ob-danger` | `#B42318` | `#FF7A7C` | texte et fond de danger |
| `--ob-ok` | `#17693A` | `#6FD39A` | « Bon », confirmation |
| `--ob-ombre` | `#0A1F27` à 18 % | `#000000` à 40 % | ombre portée des cartes image |

### 2.3 Contrastes vérifiés

Calculés le 8 décembre (rapport WCAG). Texte courant : 4,5:1. Gros texte (24 px, ou 18,66 px gras) et éléments graphiques : 3:1.

| Couple | Rapport | Usage autorisé |
|---|---|---|
| encre `#10262E` sur fond jour `#FEF9EB` | 14,9 | tout |
| encre-2 `#4A5A5F` sur fond / carte / carte-2 jour | 6,8 / 7,1 / 6,1 | tout |
| lagon-texte `#0A6F6A` sur fond / carte / carte-2 jour | 5,7 / 5,9 / 5,1 | tout |
| corail-texte `#B93A14` sur fond jour | 5,4 | tout |
| sur-corail `#1B1410` sur corail `#F2542D` | 5,3 | libellé du bouton principal |
| blanc sur corail `#F2542D` | 3,5 | **interdit en texte** (un titre Fraunces 600 de 22 px n'est pas du « gros texte ») : le bouton « Vis-le avant » passe en corail foncé, voir plus bas |
| corail `#F2542D` sur fond jour | 3,3 | bord et picto, jamais du texte |
| soleil-texte `#8A5300` sur fond / carte jour | 6,0 / 6,2 | tout |
| encre sur soleil `#FFC24B` | 9,8 | pastille « Possible », bouton lecture |
| danger `#B42318` sur fond / carte-2 jour | 6,3 / 5,6 | tout |
| blanc sur danger `#B42318` | 6,6 | bouton d'urgence |
| ok `#17693A` sur fond jour ; blanc sur ok | 6,4 ; 6,7 | tout |
| ligne `#7C928F` sur fond jour | 3,1 | bord de contrôle |
| sable `#FFF1DC` sur nuit / nuit-2 / nuit-3 | 14,6 / 11,1 / 8,1 | tout |
| encre-2 nuit `#A9C2C4` sur nuit / nuit-2 / nuit-3 | 8,6 / 6,6 / 4,8 | tout |
| lagon `#22BDB0` sur nuit / nuit-2 | 6,9 / 5,3 | tout ; sur nuit-3 (3,9) : graphique seulement, le texte y est sable |
| nuit `#07242B` sur lagon `#22BDB0` | 6,9 | texte d'une pastille active pleine |
| corail-texte nuit `#FF8A66` sur nuit / nuit-2 | 7,0 / 5,3 | tout |
| soleil `#FFC24B` sur nuit / nuit-2 | 10,1 / 7,7 | tout |
| danger nuit `#FF7A7C` sur nuit / nuit-2 | 6,4 / 4,9 | tout |
| danger-vif `#E5383B` sur fond / carte jour | 4,0 / 4,2 | liseré d'alerte seulement (jamais du texte, plus jamais la jauge) |
| ok nuit `#6FD39A` sur nuit-2 | 6,7 | tout |
| ligne nuit `#7FA9B1` sur nuit / nuit-2 / nuit-3 | 6,3 / 4,8 / 3,5 | bord de contrôle dans une zone d'immersion |

**Couples ajoutés en version 2 (calculés)**

| Couple | Rapport | Usage autorisé |
|---|---|---|
| sable sur voile à 80 % posé sur du blanc pur (`#364349`) | 9,2 | tout texte du bas d'une photo |
| soleil `#FFC24B` sur ce même fond | 6,4 | kicker du bas d'une photo |
| sable sur verre à 66 % posé sur du blanc pur (`#596469`) | 5,5 | pastille sur photo, bouton rond, mention, texte du haut |
| soleil sur verre à 66 % | 3,8 | **interdit en texte** : sur le verre, le texte est sable |
| blanc sur corail foncé `#C24019` / `#B93A14` | 5,2 / 5,7 | titre du bouton « Vis-le avant » |
| sable sur corail foncé `#C24019` / `#B93A14` | 4,7 / 5,1 | sous-titre du même bouton |
| ligne-teinte jour `#66807C` sur carte-2 / fond / carte | 3,6 / 4,0 / 4,2 | bord de contrôle en zone teintée |
| ligne jour `#7C928F` sur carte-2 | 2,8 | **interdit** : sur carte-2, utiliser ligne-teinte |
| danger jour `#B42318` sur carte ; face au segment vide carte-2 | 6,5 ; 5,6 | jauge de danger en jour (plein contre vide) |
| danger nuit `#FF7A7C` sur nuit-3 | 3,6 | graphique seulement (segment plein contre segment vide), **jamais du texte** |
| danger-vif `#E5383B` sur nuit-2 | 2,9 | **interdit** |
| corail-texte nuit `#FF8A66` sur nuit-3 | 3,9 | **interdit en texte** : sur nuit-3, le texte est sable ou encre-2 |
| lagon `#22BDB0` sur nuit-3 | 3,9 | graphique seulement |
| soleil `#FFC24B` sur nuit-3 | 5,6 | tout |
| nuit `#07242B` sur ok nuit `#6FD39A` ; sur soleil ; sur sable | 8,8 ; 10,1 ; 14,6 | pastilles de verdict en immersion, bouton clair de la barre basse |
| plongée de nuit `#5AA9E6` sur nuit / nuit-2 / nuit-3 | 6,4 / 4,8 / 3,5 | accent du sport plongée en immersion |
| corail `#F2542D` sur nuit-2 | 3,6 | anneau de l'onglet actif (graphique) |

**Couleurs qui manquaient.**
- *Verdict* : « Bon » = fond `--ob-ok`, texte blanc en jour (6,7:1), texte nuit sur `#6FD39A` en immersion (8,8:1) ; « Possible » = fond `--ob-soleil`, texte encre ou nuit (9,8 et 10,1:1) ; **« Pas aujourd'hui »** = fond `--ob-carte-2`, bord 1,5 px `--ob-ligne-teinte`, texte `--ob-encre-2` (6,1:1 en jour, 4,8:1 sur nuit-3). Le mot est toujours écrit : la couleur seule ne dit rien.
- *Jauge de danger* : segments pleins en `--ob-danger` (jour `#B42318`, immersion `#FF7A7C`), segments vides en `--ob-carte-2` avec un bord 1,5 px `--ob-ligne-teinte`. Écart plein contre vide : 5,6:1 en jour, 3,6:1 en immersion. Le texte « 3 sur 4 » l'accompagne toujours.

Interdits qui en découlent : jamais de texte en `--ob-lagon` sur fond clair (2,2:1) ; jamais de texte blanc ou sable sur le corail vif `#F2542D` (3,5 et 3,1:1) ; jamais de texte en `--ob-danger-vif` ; jamais un jeton de page de jour dans une zone d'immersion (d'où `.ob-immersion`).

**Texte sur photo : le voile a un plateau.** La version 1 annonçait 72 % « dans le tiers bas » alors qu'un dégradé linéaire n'atteint 72 % qu'au dernier pixel : c'était faux (1,7:1 au tiers de la hauteur sur une image claire). Règle corrigée :
- **Voile du bas** `.ob-voile` : `linear-gradient(to top, rgb(4 20 27/.8) 0 40%, rgb(4 20 27/0) 62%)`. Le voile vaut 80 % sur les 40 % bas de l'image, puis s'efface jusqu'à 62 %. **Tout texte posé à nu sur la photo tient dans ces 40 % bas** : sur une image entièrement blanche, le sable y fait 9,2:1 et le kicker soleil 6,4:1.
- **Texte du haut** (logo, pastille du mois, nom de chapitre, « Passer », mention) : jamais à nu. Il est toujours sur une pastille `--ob-verre` (66 %, sable dessus : 5,5:1 sur du blanc). Le voile du haut (0 à 45 % sur 110 px) ne sert qu'aux glyphes de la barre d'état du système.
- Le test `tests/photo-contraste.test.mjs` (lot 0a) ne se contente plus des « 30 % bas » : pour chaque gabarit (héros plein, fiche, bandeau, carte portrait, mini, paysage, ciné, story) il lit la **boîte réelle de chaque texte** dans un rendu de 390 et 430 px, calcule la couleur du voile à cet endroit sur une image blanche puis sur les images livrées, et exige 4,5:1 (3:1 pour un titre de 24 px ou plus). Le text-shadow seul n'est plus accepté.
- Avec « contraste accru » : plateau à 85 % (11:1), § 11.

Un nouveau test `tests/ob-palette.test.mjs` verrouille les deux tables ci-dessus, en jour, en nuit et à l'intérieur de `.ob-immersion`, sur le modèle de `activity-palette.test.mjs`.

### 2.4 Thèmes par sport (`html[data-act]`) : adaptés, pas supprimés

Constat : aujourd'hui le sport repeint tout (fond, barres, boutons). Résultat à l'écran : hors accueil, le fond devient un gris-vert froid (`#f0f1ea` environ) où les cartes blanches disparaissent, et dix palettes fois deux modes seraient vingt jeux de couples à tenir.

Décision :
- **Le sport ne teinte plus les surfaces.** `--t-page`, `--t-card`, `--t-ink`, `--t-ink2`, `--t-line`, `--t-bar`, `--t-tint`, `--t-pill`, `--t-cta`, `--t-cta-ink` deviennent, dans toutes les palettes, des alias des jetons `--ob-*` (respectivement fond, carte, encre, encre-2, ligne, carte, carte-2, carte-2, corail, sur-corail). `--t-veil-pct` passe à 0.
- **Le sport reste un accent**, par un seul jeton `--ob-sport` : anneau du médaillon actif, soulignement de la pastille de sport, teinte de la bande de houle, couleur de l'épingle de carte. Jour : `--ob-sport` = le `--t-main` actuel du sport (tous entre 6,1 et 6,8:1 sur le fond jour, calculé). Nuit et zones d'immersion : `--ob-sport-nuit` = le `--t-nav-a` actuel (4,5 à 5,2:1 sur nuit, 3,4 à 3,9:1 sur nuit-2, calculé), **sauf la plongée** : son `--t-nav-a` actuel est `#0d4283` (1,6:1 sur nuit, 1,25:1 sur nuit-2 ; la version 1 citait par erreur `#1385b0`, qui est son `--t-bright`). La plongée de nuit est fixée à **`#5AA9E6`** (6,4 / 4,8 / 3,5:1 sur nuit, nuit-2, nuit-3). Le test exige 3:1 pour chaque sport sur nuit-2.
- `html[data-act]` reste en place. Côté JavaScript, un seul changement : `activity-theme.js` ne crée plus l'élément `#actAmb` (ligne 28). Ce fichier entre donc dans le lot 0a. La scène de transition entre activités (`activity-transition.js`) reste, elle devient un simple changement d'accent.
- L'ambiance `#actAmb` (rayons et vagues en plein écran sur tous les écrans) est supprimée : c'est une boucle permanente, sans lien avec un écran ni avec une donnée, hors de la liste fermée du § 5.6.

Les quatre couches d'alias historiques (`--ocean`, `--foam`, `--coral`, `--ob-cobalt`, `--g-*`…) ne sont pas renommées dans ce chantier : elles continuent de pointer sur `--t-*`, donc sur `--ob-*`. Le nettoyage est au lot Z.

---

## 3. Typographie

**Deux familles, embarquées.** Fraunces (titres) et Figtree (tout le reste), en woff2 variables dans `assets/fonts/` avec `@font-face` et `font-display:swap`, ajout au précache de `sw.js`. Fraunces : axes `opsz` et `wght` 400 à 700, romain et italique. Figtree : `wght` 400 à 800. **Budget de démarrage** : fichiers en sous-ensemble latin étendu (français, anglais, espagnol), deux préchargements au plus (Fraunces romain, Figtree romain) ; **l'italique de Fraunces n'est pas préchargé** : le mot doré du titre s'affiche d'abord en romain doré, puis passe en italique quand le fichier arrive (même chasse à 2 % près, pas de saut de ligne grâce à `text-wrap:balance` et à une largeur de titre réservée).

Google Fonts et Barlow Condensed sont retirés d'`index.html` (le premier lancement hors ligne ne retombe plus sur Georgia). Barlow est aussi appelée dans six feuilles, que le lot 0a corrige en même temps pour qu'aucun écran ne retombe sur Impact ou Arial Narrow : `adventure.css`, `app-shell.css` (`--as-condensed`), `badges.css`, `i18n.css` (règles `:lang(ur)`), `ocean-hub.css`, `app-update.css`. Les variables `--impact`, `--as-condensed` et `--tb-title` deviennent Figtree 800 (libellés, chiffres) ou Fraunces 600 (titres).

**Règle Fraunces** : titres d'écran, titres de section, nom d'un spot, d'un pays, d'un voyage, d'une leçon, grand J-x. Jamais sous 1,25 rem, jamais pour un bouton, une pastille, un chiffre de conditions ou un paragraphe. **Une seule exception écrite** : le titre « Vis-le avant » du bouton `.ob-btn--lecture`, parce qu'il est le titre de la story (22 px, Fraunces 600, blanc sur corail foncé, 5,2:1). Un titre d'écran peut porter **un seul** groupe de mots en italique `--ob-soleil` (sur zone d'immersion) ou `--ob-corail-texte` (sur page jour).

**Le mot doré dans les trois langues.** Dans les chaînes, le groupe en italique est balisé par des astérisques : `"Où l'océan *t'emmène*-t-il ?"`, `"Where will the ocean *take you*?"`, `"¿Adónde te *lleva* el océano?"`. Une seule fonction, `OBKit.titre(chaine)`, échappe le texte puis transforme `*…*` en `<em>`. Test `titres-trois-langues.test.js` : chaque titre balisé existe en français, anglais et espagnol, avec exactement un groupe, et tient en 2 lignes à 390 px.

**Échelle** (fichier `ob-type.css`). `html{font-size:100%}`, plus aucun `-webkit-text-size-adjust:100%`. Sur iOS, la base suit le réglage du téléphone (`font:-apple-system-body` sur `html`, puis les familles sur `body`) : 1 rem y vaut alors **17 px** au réglage par défaut, pas 16. Pour que l'échelle ne grossisse pas de 6 %, on définit l'unité **`--ob-u`** : `1rem` partout, et `calc(1rem * 16 / 17)` sous `@supports (font: -apple-system-body)`. Tous les jetons sont en multiples de `--ob-u`. Sur Android, `textZoom` du WebView est laissé au système. À `--ob-u` = 16 px :

| Jeton | rem | px | Famille, graisse, interligne | Usage |
|---|---|---|---|---|
| `--ob-fs-mention` | 0,75 | 12 | Figtree 600, 1,3 | « Scène illustrée », source et date, crédit |
| `--ob-fs-note` | 0,8125 | 13 | Figtree 500, 1,35 | légende, kicker en capitales (espacement 0,08 em) |
| `--ob-fs-label` | 0,9375 | 15 | Figtree 600, 1,3 | pastilles, libellés d'onglet, boutons secondaires |
| `--ob-fs-texte` | 1,0625 | 17 | Figtree 400, 1,45 | phrase de carte, texte courant |
| `--ob-fs-bouton` | 1,0625 | 17 | Figtree 700, 1,2 | bouton principal |
| `--ob-fs-t3` | 1,25 | 20 | Fraunces 600, 1,2 | titre de carte image |
| `--ob-fs-t2` | 1,5 | 24 | Fraunces 600, 1,15 | titre de section |
| `--ob-fs-t1` | 2 | 32 | Fraunces 600, 1,08 | titre d'écran (Tribu, Voyages, Profil) |
| `--ob-fs-hero` | `clamp(2.25u, 9.6vw, 2.75u)`, plafond 56 px | 36 à 44 | Fraunces 700, 1,02, `-0.02em` | titre de héros, nom du spot |
| `--ob-fs-chiffre` | 1,5, plafond 32 px | 24 | Figtree 800 | valeur de conditions (houle, eau, vent) |
| `--ob-fs-jx` | 4, plafond 88 px | 64 | Fraunces 600 | J-x du billet et du voyage |

(« u » = `var(--ob-u)`.)

- **Plafonds.** Aux tailles d'accessibilité d'iOS, 1 rem peut atteindre 53 px : sans plafond, le héros dépasserait 115 px. Les textes de lecture (`mention`, `note`, `label`, `texte`, `bouton`) **grossissent sans plafond**. Les titres sont plafonnés **en px** avec `min()` : `--ob-fs-t3` 30 px, `--ob-fs-t2` 36 px, `--ob-fs-t1` 44 px, héros 56 px, chiffre 32 px, J-x 88 px. Exemple : `--ob-fs-t1: min(calc(2 * var(--ob-u)), 44px)`. Un plafond en rem ne plafonnerait rien (il grossit avec la base), d'où les px, ici seulement.
- **Chiffres tabulaires** partout où un nombre change ou s'aligne : `font-variant-numeric:tabular-nums lining-nums` sur `.ob-num` (conditions, J-x, compteurs, prix, dates en colonne). L'unité est à 0,6 em, graisse 600.
- Plancher : rien sous 0,75 u. `text-wrap:balance` sur les titres, `pretty` sur les phrases.
- **Dynamic Type** : les hauteurs de carte qui contiennent du texte sont en `min-height`, jamais `height`. Quand la taille de base dépasse 1,3 fois la normale (`html.ob-grand-texte`, posée par une mesure de `1rem` avant le premier rendu), les rangées de vignettes à 3 colonnes passent à 2, les grilles à 2 colonnes passent à 1, les libellés d'onglet passent sur 2 lignes au plus, les médaillons gardent leur taille. Critère 29.
- **Conversion lot par lot, pas d'un coup.** L'app compte environ 2 350 `font-size` en px dans 51 feuilles, souvent dans des boîtes à hauteur fixe : les convertir tous au lot 0 casserait des écrans hors chantier. Chaque lot convertit **ses** fichiers quand il refait l'écran. Le test `tests/typo-rem.test.js` travaille sur une **liste blanche** (`tests/typo-rem.liste.json`) : il refuse tout `font-size` en px dans les fichiers nouveaux ou refaits, et chaque lot y ajoute ses fichiers à la livraison. Le lot Z vide ce qui reste.

---

## 4. Bibliothèque de composants

Fichiers : `ob-kit.css` (styles, marqué `/* @creme-tokens */`) et `ob-kit.js` (`window.OBKit`). Aucun composant ne s'insère seul dans un écran : c'est le propriétaire de l'écran qui l'appelle. Rayons : `--ob-r-carte:22px`, `--ob-r-pastille:999px`, `--ob-r-feuille:28px`. Espacement : pas de 4 px, marge de page 20 px, gouttière de rangée 12 px.

**Cibles tactiles (critère 27).** C'est **l'élément cliquable lui-même** qui mesure au moins 44 x 44 px : `min-width:var(--ob-cible); min-height:var(--ob-cible)` avec `--ob-cible:44px`, le visuel plus petit étant centré dedans (`display:grid; place-items:center`). La zone invisible `::after{inset:-8px}` de la version 1 est abandonnée : elle donnait 40 px à un médaillon de 24 px et 36 px à la croix de 20 px. Deux cibles voisines ne se chevauchent pas (8 px d'écart au moins entre leurs visuels). Le test `cibles-44.test.js` mesure la boîte de chaque `button`, `a` et `[role=button]` rendu par le kit.

**Toute donnée de mer porte sa source (critère 16★).** Un composant qui affiche une valeur de conditions (`.ob-chiffre`, `.ob-houle` animée, pastille de verdict, « Eau 24 °C ») contient ou suit immédiatement un `.ob-source` : soit « Open-Meteo · 8 h 40 » (relevé), soit « normale de décembre » (climat). Dans une rangée de cartes qui partagent la même source, un seul `.ob-source` sous l'en-tête de la rangée suffit, relié par `aria-describedby`. Le test `source-partout.test.js` (lot 0a) rend chaque composant et chaque section d'écran, et refuse un `.ob-chiffre`, un `.ob-houle[data-vivante]` ou un `.ob-pastille--verdict` sans `.ob-source` dans le même bloc ou la même rangée.

### 4.1 Grand visuel héros : `.ob-hero`
- **Anatomie** : `.ob-hero__img` (photo ou scène, `object-fit:cover`), `.ob-voile`, `.ob-hero__haut` (retour, loupe, actions rondes 44 px sur `--ob-verre`, donc 66 %), `.ob-hero__texte` (kicker, titre Fraunces, une phrase ; **toujours dans les 40 % bas**), `.ob-hero__faits` (0 à 3 chiffres + leur `.ob-source`), `.ob-hero__action` (au plus un bouton), `.ob-mention` en haut à droite sous les actions (« Scène illustrée » ou bouton (i) de crédit), `.ob-houle` collée en bas.
- **Tailles** : `--plein` 64 svh (accueil), `--fiche` 58 svh, `--bandeau` 200 px (Tribu, Voyages, Profil), `--compact` 120 px (fiche défilée). Hauteur plafonnée à 560 px sur grand écran (§ 11). Le bas se termine par la bande de houle, pas par un arrondi.
- **Règle de densité** : à 390 x 844, **au moins 45 % de la hauteur du héros ne porte ni texte ni contrôle** (hors barre du haut). Mesuré par capture à chaque lot. Un héros qui ne tient pas la règle perd une ligne, pas de la photo.
- **États** : chargement = couleur dominante de l'image (attribut `data-dom`, posée par le générateur d'images) puis fondu de l'image à `decode()` ; erreur d'image = **remplacement dans la même boîte** par l'image suivante de la chaîne de repli, à la fin la scène peinte générique du sport embarquée (§ 10) ; jamais de noir, jamais de changement de hauteur.
- **Chargement des images** : seule la première image d'un héros est en `loading="eager" fetchpriority="high"` ; les suivantes du carrousel sont en `loading="lazy"` et ne sont décodées qu'à l'approche du geste.
- **Mouvement** : Ken Burns `.ob-kb` sur l'image active (1 vers 1,06, 14 s, aller-retour), tant qu'elle est à l'écran (§ 5.6). Parallaxe au défilement : `translate3d(0, y*0.28, 0)`. Sur l'accueil, voir la question 2 du § 13 (zoom par diapositive).

### 4.2 Bande de houle : `.ob-houle`
Deux tracés SVG superposés, hauteur 28 px, couleur `--ob-fond` (elle « mord » l'image) et `--ob-lagon` à 35 %. Variables posées par l'écran : `--houle-periode` (secondes réelles, durée d'un aller du `translateX`), `--houle-hauteur` (0,4 à 1,6, `scaleY` proportionnel aux mètres). Sans donnée : immobile, pas d'animation inventée. Détails au § 5.3.

### 4.3 Vignette vivante : `.ob-medal`
- **Style des pictos et vignettes VALIDÉ par Thomas (8 déc., nuit) : « 2 · Plus vivant »**. Ce n'est plus le style des vignettes actuelles. Chaque picto est une **vraie scène illustrée**, riche, en lumière dorée, avec des gens et des détails de vie (dunes, panier, serviette, oiseaux), la scène **remplissant tout le cadre**. Références : `V2-surf.png`, `V2-en-famille.png`, `V2-culture.png` (session moteur, `pictos-v2/v2/`). Ses mots : « le site doit être vivant… une plateforme vivante… quelque chose de beau qui donne envie aux gens d'y aller ». La décision précédente (« on reprend les mêmes vignettes ») est remplacée.
- **Rendu** : **carré aux coins doux** (`border-radius` 22 % du côté), image en `object-fit:cover`, **sans liseré** ni disque crème. Ombre courte facultative (`--ob-medal-ombre`, `none` par défaut). Appui `scale(.95)`.
- **Plus grand partout où c'est possible** : la vie se voit en grand. Dans une rangée de catégories ou une grille, préférer `--l` (64) et `--xl` (72) ou une vignette 96 à 120 px ; les tailles 24 à 44 ne servent que là où la place manque (onglets, Tribu, profil, actions), avec des fichiers au **sujet serré** du même style produits par le moteur.
- **Livraison** : le moteur génère 71 vignettes (`PICTOS.md`, groupes 1 à 6 et 8 à 13), WebP carrés, aux noms de `PICTOS.md`. Alertes et faits à 28 px ensuite. Tant qu'un fichier manque, le repli du script de fabrication s'applique (ci-dessous).
- **Anatomie** : `<span class="ob-medal"><img alt=""></span>`. Variante photo `.ob-medal--photo` (même carré arrondi, pour la faune et les aperçus).
- **Tailles** : `--xs` 24, `--s` 32, `--sm` 36, `--m` 44, `--l` 64, `--xl` 72 px (table des usages au § 10.2, qui fait foi face à `PICTOS.md`). Un médaillon cliquable de moins de 44 px est centré dans une cible de 44 px (règle du § 4).
- **États** : actif = anneau 2,5 px `--ob-sport` (suivant le carré arrondi) et échelle 1,12 ; danger = anneau `--ob-danger` ; chargement = carré arrondi `--ob-carte-2`.
- **Fichier manquant : résolu à la fabrication, jamais à l'écran.** Le script `scripts/build-pictos.mjs` (lot 0a) parcourt la liste des pictos attendus, vérifie quel fichier existe, et écrit dans `ob-pictos.json` **le chemin final** de chacun : le fichier commandé s'il est livré, sinon l'image peinte existante la plus proche, choisie à la main dans la table de repli (jamais un trait fin). `OBKit.picto(nom)` est une simple lecture synchrone de ce fichier, inclus dans le paquet. **Aucun `onerror` en chaîne** sur la barre d'onglets ni sur l'accueil : leurs chemins sont écrits en dur dans le HTML par le même script, donc rien ne change après la levée du rideau (AGENTS.md). Le test `ob-pictos.test.js` vérifie que chaque chemin de `ob-pictos.json` existe sur le disque.
- **Mouvement** : entrée en cascade (`--i` posé par le parent, 40 ms par rang), appui `scale(.94)` en 90 ms, sélection `--ob-pop`.
- Avec libellé : `.ob-medal-lib` (médaillon au-dessus, libellé 15 px, sous-libellé 13 px sur une ligne).

### 4.4 Carte image : `.ob-carte-img`
- **Anatomie** : image plein cadre, voile bas à plateau, `.kick` (13 px capitales soleil ou sable), titre Fraunces `--ob-fs-t3`, une phrase facultative, coin haut gauche = pastille `--sur-photo` avec 1 médaillon + 1 chiffre et son origine (« Eau 24 °C · normale »), coin haut droit = cœur 44 px, mention. Titre, kicker et phrase tiennent dans les 40 % bas.
- **Formats** : `--portrait` 200 x 280, `--mini` 150 x 200, `--paysage` 300 x 190, `--large` pleine largeur 16:10, `--cine` 16:10 avec bouton lecture soleil 56 px.
- **États** : squelette de même gabarit ; image en erreur = scène peinte du sport ; pressée = `scale(.97)` ; favori = cœur corail plein.
- **Mouvement** : une seule carte visible à la fois peut avoir `.ob-kb` (la plus centrée de la rangée, choisie par `IntersectionObserver`).
- **Texte alternatif** : photo de spot = « Photo de <nom du spot> » ; scène peinte = sa description d'une phrase, tenue dans les données (`alt` de `culture-zones-illus.json`) ; règle complète au § 11.

### 4.5 Rangée horizontale à aimantation : `.ob-rangee`
`display:flex; overflow-x:auto; scroll-snap-type:x mandatory; scroll-padding-inline:20px; gap:12px`, enfants `scroll-snap-align:start`. La dernière carte visible dépasse toujours de 24 à 40 px (signe qu'il y en a d'autres). En-tête `.ob-rangee__tete` : titre Fraunces `--ob-fs-t2` à gauche, lien « Tout voir » à droite (cible 44 px). Carte de fin `.ob-carte-fin` (planète peinte, « Voir tous les spots »). Hauteur toujours réservée par `min-height` : la rangée ne pousse jamais la page en se remplissant.

### 4.6 Pastille : `.ob-pastille`
Hauteur visuelle 36 px, cible 44, rayon plein, `--ob-carte-2`, bord 1 px `--ob-ligne-teinte`, texte `--ob-fs-label`. Variantes : `--filtre` (médaillon 32 px à gauche, état actif = fond `--ob-lagon-texte` en jour avec texte blanc 6,0:1, fond `--ob-lagon` avec texte nuit en immersion), `--donnee` (chiffre + unité, non cliquable), `--verdict` (« Bon », « Possible », « Pas aujourd'hui » : couleurs au § 2.3, toujours avec le mot et un `.ob-source`), `--retirable` (croix de 20 px dans une cible de 44 px, la pastille s'allonge pour la loger), `--sur-photo` (fond `--ob-verre` à 66 %, texte sable, 5,5:1). Activation : ressort 0,92 vers 1,04 vers 1 en 260 ms.

### 4.7 Bouton principal : `.ob-btn`
- `--principal` : fond `--ob-corail`, texte `--ob-sur-corail`, hauteur 52 px, rayon plein, largeur pleine moins les marges. **Un seul bouton corail par écran**, `--lecture` compris.
- `--lecture` : le bouton « Vis-le avant ». Dégradé `--ob-corail-fonce` (`#C24019` vers `#B93A14`), 64 px de haut, trois médaillons photo qui se chevauchent à gauche, titre Fraunces 600 blanc 22 px (5,2 à 5,7:1 ; exception écrite au § 3), sous-titre 13 px sable (4,7 à 5,1:1), disque lecture sable à droite avec anneau de progression. Sur la fiche, c'est **le** bouton corail : la barre basse utilise `--clair`.
- `--clair` : fond `--ob-sable`, texte `--ob-nuit` (14,6:1), pour l'action principale d'une zone d'immersion quand le corail est déjà pris (« Ajouter à un voyage » dans la barre basse de fiche).
- `--secondaire` : fond `--ob-carte-2`, texte `--ob-encre`. `--texte` : texte `--ob-lagon-texte`, souligné au survol. `--rond` : 44 px, médaillon dedans. `--danger` : fond `--ob-danger`, texte blanc.
- États : pressé `scale(.97)` + assombri 6 % ; occupé = le libellé reste, trois points qui respirent à droite (jamais de roue) ; désactivé = opacité 0,5 et la raison écrite dessous en 13 px.

### 4.8 Feuille du bas : `.ob-feuille`
`OBKit.feuille({titre, contenu, hauteur:'auto'|'moitie'|'pleine', surPhoto})`. Poignée 36 x 4 px (dans une cible de 44 px), rayon haut 28 px, fond `--ob-carte` (ou `--ob-nuit-2` + `.ob-immersion` si `surPhoto`), fond d'écran voilé à 45 %. Entrée : `translateY(100%)` vers 0 en `--ob-t-sheet` (360 ms) `--ob-ease-out`. Glisser vers le bas de plus de 80 px ou à plus de 0,5 px/ms : fermeture ; sinon retour élastique. `role="dialog"`, `aria-modal`, piège de focus, retour du focus à l'élément d'origine, bouton retour Android (pile de `app-shell.js`). Remplace toutes les modales-cartes et tous les popovers (réglages, filtres, signalement, partage, choix de voyage).

**L'écran qui recule** (`scale(.96)`) ne s'applique **jamais** à un ancêtre de la barre d'onglets, du bouton Poulpy ou des toasts : un `transform` sur leur ancêtre casserait leur `position:fixed` et les ferait sauter. Le recul vise seulement le conteneur de contenu de l'écran actif (`.ob-ecran__contenu`), et les éléments fixes vivent dans le calque `#obCouches`, frère de ce conteneur (§ 4.17). Si un écran ancien n'a pas ce conteneur, il n'a pas de recul : seulement le voile. Recul désactivé avec « réduire les animations » et sur les Android modestes (`navigator.deviceMemory <= 4` ou moins de 6 cœurs).

### 4.9 Squelette : `.ob-squel`
Jamais un rectangle générique : une variante par gabarit, aux dimensions exactes du contenu (`--carte-img-portrait`, `--carte-img-paysage`, `--ligne-spot`, `--medals-6`, `--chiffres-3`, `--hero`). Fond `--ob-carte-2`, reflet qui glisse en `translateX` (1,4 s), avec en filigrane une petite vague peinte au centre des grandes cartes. Le contenu réel prend la place par fondu de 200 ms, sans changement de hauteur. Avec « réduire les animations » : pas de reflet.

### 4.10 Bandeau hors ligne : `.ob-horsligne`
Un seul dans toute l'app, posé par `OBKit.reseau` (remplace l'étiquette de `polish.css` et `.ac-offline`). Pilule de 36 px **en position fixe, par-dessus le contenu**, sous la barre d'état : Poulpy endormi 24 px, « Hors ligne · tes spots enregistrés restent disponibles », et à droite la date du dernier relevé (« relevés du 8 déc., 8 h »). Elle entre et sort par `translateY` et fondu : **elle ne pousse jamais la page**, donc un passage hors ligne ou « De retour en ligne » (2 s, puis elle sort) après la levée du rideau ne décale rien (AGENTS.md). Seule exception : quand l'app **démarre** déjà hors ligne, `home-feed.js` réserve 44 px en tête de l'accueil avant la levée du rideau, et ne les reprend pas pendant la session. Variante `--attente` : pastille « En attente d'envoi · 2 » (file d'envoi locale, § 9.3). Au bout de 6 s, la pilule se réduit à un médaillon Poulpy endormi de 32 px (cible 44) qu'on touche pour la rouvrir.

### 4.11 État vide illustré : `.ob-vide`
`OBKit.etat(el,{genre:'vide', scene, titre, phrase, action})`. Scène peinte 4:3 pleine largeur (`assets/etats/…`), Poulpy posé par-dessus en bas à droite (clip `pointe` ou `carte`, 96 px, hors de la scène pour que son dessin reste intact), titre Fraunces `--ob-fs-t2`, une phrase, un bouton. Jamais « 0 » affiché, jamais d'encadré pointillé. Si l'écran n'a rien de mieux à dire, la section disparaît.

### 4.12 État d'erreur : `.ob-erreur`
Petite carte `--ob-carte`, Poulpy prudent 56 px, une phrase sans terme technique (« On n'a pas pu charger ça. »), bouton « Réessayer ». Une donnée de conditions en erreur n'affiche pas cette carte : elle affiche « Conditions indisponibles pour l'instant » et la saison habituelle.

### 4.13 Toast : `.ob-toast`
`OBKit.toast({picto, texte, action, poulpy})`. Pilule `.ob-immersion` sur `--ob-nuit-2`, médaillon 32 px à gauche, texte sable 15 px, une action texte facultative (« Annuler », « Voir »). Avec `poulpy:'content'`, le médaillon est Poulpy lui-même, qui joue sa réaction (§ 6.4). Apparaît au-dessus de la barre d'onglets ou de la barre basse (empilement au § 4.17), 2,4 s (6 s avec action), `aria-live="polite"`. Cas types : « Enregistré » (cœur), « Ajouté à Maroc en hiver », « Gardé ici · envoi au retour du réseau », « Lien copié ». Un toast à la fois.

### 4.14 Barre basse de fiche : `.ob-barre-fiche`
Fixe, 64 px plus la zone de sécurité, fond `--ob-nuit`, classe `.ob-immersion` : cœur rond 48 px, bouton `--clair` « Ajouter à un voyage » (sable, pas corail : le corail de la fiche est « Vis-le avant »), bouton rond « J'y étais » (médaillon `raconter`, effet au § 7.4). Elle remplace la barre d'onglets sur la fiche. Le contenu réserve `padding-bottom:calc(88px + env(safe-area-inset-bottom))`. Le bouton Poulpy de la barre s'efface quand elle est là ; ses réactions sortent alors du cœur (§ 6.4).

### 4.15 Autres composants
- **Jauge de danger** `.ob-jauge` : 4 segments 14 x 6 px, pleins en `--ob-danger`, vides en `--ob-carte-2` bordés `--ob-ligne-teinte` (§ 2.3), toujours avec « 3 sur 4 » écrit. S'allume segment par segment à l'entrée (80 ms d'écart).
- **Chiffre** `.ob-chiffre` : médaillon 36 px (`assets/pictos/chiffres/`), libellé 12 px capitales, valeur `--ob-fs-chiffre` tabulaire, unité petite. Sous une rangée de chiffres : `.ob-source` (« Open-Meteo · 15 h 38 » ou « normale de décembre »), obligatoire (règle du § 4, critère 16★). Au-delà de J+3 : pastille « indicatif » (critère 17).
- **Frise des mois** `.ob-mois` : 12 pastilles J F M A… ; bons mois en `--ob-lagon`, mois courant cerclé soleil ; cascade de 40 ms.
- **Sélecteur à segments** `.ob-segments` : 44 px de haut, curseur qui glisse en `translateX`.
- **Barres de story** `.ob-barres` : segments de 3 px, remplissage `scaleX`.
- **Tampon** `.ob-tampon` : cachet rond peint 72 à 96 px, se pose par `translateY(-40px) rotate(-18deg) scale(1.3)` vers repos en 380 ms `--ob-pop`, vibration courte.
- **Anneau de progression** `.ob-anneau` : SVG, `stroke-dashoffset` animé à l'entrée.
- **Billet** `.ob-billet` : carte paysage avec perforation (masque radial), J-x en Fraunces.
- **Carte de membre** : `OBUI.retourCard` existant, rhabillé (médaillons à la place des masques au trait), avec prénom, niveau, date et « Photo de membre » (critère 6).
- **Mention** `.ob-mention` : 12 px, sable, fond `--ob-verre` (66 %, 5,5:1), rayon plein. Texte « Scène illustrée ». Où elle est obligatoire : règle du § 10.1.

### 4.16 Glyphes pleins : la liste fermée

Tout symbole passe par un médaillon peint, **sauf ces 13 glyphes**, dessinés une seule fois dans `ob-kit` (`OBKit.glyphe(nom)`, SVG plein ou trait de 2,5 px au moins, bouts ronds, 20 px dans une cible de 44) : chevron de retour, chevron « suite », croix (fermer, retirer), pause, lecture, trois points (menu), (i) (crédit, source), cadenas (spot secret), flèche de marée (montante, descendante), loupe (dans un champ de saisie), partage, coche, et (lot Ambiance, tour 6) nuage barré, le médaillon réduit de la pilule hors ligne. Les trois points qui respirent d'un bouton occupé sont du CSS. Un lot qui a besoin d'un treizième glyphe le demande à l'intégrateur ; il ne dessine rien lui-même. Test `glyphes-fermes.test.js` : aucun `<svg>` d'icône hors de `ob-kit.js` dans les fichiers de la liste blanche.

### 4.17 Empilement des éléments fixes

Un seul calque `#obCouches`, frère du contenu, porte tout ce qui est fixe. De bas en haut :

| Niveau | Élément | Position |
|---|---|---|
| 10 | barre d'onglets, ou barre basse de fiche | bas |
| 20 | bouton « Raconter ma session » (Tribu seulement) | au-dessus de la barre, pleine largeur moins 92 px à droite |
| 10 | bouton Poulpy (62 px) | dans la rangée de la barre, à droite (même ligne que la pilule, qui se raccourcit de 70 px) |
| 30 | toast | au-dessus de tout ce qui précède : `bottom: calc(barre + 16px)`, et `+ 72px` quand « Raconter » est visible |
| 40 | pilule hors ligne | haut |
| 50 | voile et feuilles | plein écran |
| 60 | story, recherche, onboarding | plein écran |

Poulpy vit dans la rangée de la barre d'onglets, à droite : il ne recouvre ni le contenu ni « Raconter » (qui reste au-dessus de la barre, pleine largeur moins 92 px à droite). Chaque écran réserve en bas `padding-bottom` = hauteur de ce qui est fixe au-dessus de lui (barre 88 px, plus 72 px sur Tribu).

---

## 5. Mouvement

### 5.1 Jetons : la vraie table

La version 1 disait « ceux de `motion.css`, gardés » en citant des noms qui n'y sont pas. Voici ce qui existe, et ce que le lot 0a y ajoute. **Les anciens noms restent** : des dizaines de feuilles les utilisent.

| Jeton | Aujourd'hui dans `motion.css` | Décision |
|---|---|---|
| `--ob-t-press` | 120 ms | **ramené à 90 ms** (réponse à l'appui sous 100 ms, P6) ; nouveau nom `--ob-t-tap`, alias de l'ancien |
| `--ob-t-fade` | 160 ms | gardé ; nouveau nom `--ob-t-court` en alias (fondus, pastilles) |
| `--ob-t-tab` | 280 ms | gardé (onglets) |
| — | absent | **nouveau** `--ob-t-moyen` 260 ms (sélection, ressort) |
| `--ob-t-release` | 320 ms | gardé (relâchement) |
| `--ob-t-page` | 340 ms | gardé (changement d'écran) |
| `--ob-t-sheet`, `--ob-t-pop` | 360 ms | gardés (feuilles, tampon) |
| `--ob-t-zoom` | 380 ms | gardé ; nouveau nom `--ob-t-long` en alias (maximum de l'app) |
| `--ob-t-exit` | 200 ms | gardé (sorties) |
| `--ob-ease-out` | `cubic-bezier(.22,.8,.3,1)` | **gardé tel quel** (la version 1 citait une autre courbe) |
| `--ob-ease-in` | `cubic-bezier(.5,0,.8,.4)` | gardé |
| `--ob-snap`, `--ob-pop` | Bézier, remplacées par des `linear()` sous `@supports` | gardés tels quels |
| `--ob-spring` | Bézier | gardé ; version `linear()` ajoutée sous le même `@supports` |

Uniquement `transform` et `opacity`. `will-change` posé le temps du geste seulement.

**À corriger dans `motion.css` au lot 0a** : les deux règles `animation: ob-fade-in … backwards` (vers la ligne 52, sur le contenu du héros de fiche et sur `.ob-zoom-landed`) contredisent le § 5.4. Elles deviennent des transitions d'opacité dont l'état de repos est visible : si l'animation ne joue pas, le titre est là.

**Le vol de la photo** n'est pas une fonction qu'on appelle : `motion.js` enveloppe `openSpot` (et le retour), pose un calque `.ob-zoom` qui part de la vignette touchée, bascule `html.ob-zoom-open` puis `html.ob-zoom-land`. `OceanMotion.zoom` est un simple booléen « un vol est en cours ». Pour qu'une carte du kit en profite, il suffit qu'elle appelle `OceanApp.openSpot(id)` depuis un élément qui contient son `<img>` : aucun autre branchement.

### 5.2 Ce qui bouge et pourquoi

| Mouvement | Raison | Où |
|---|---|---|
| Zoom lent de l'image | donner de la profondeur au lieu | héros, cartes image (une à la fois) |
| Cascade d'entrée (40 ms par élément, 8 éléments au plus) | lire l'écran dans l'ordre | toute rangée, à sa première entrée à l'écran |
| Photo qui s'agrandit en fiche (vol de photo de `motion.js`, autour d'`openSpot`) | on entre dans le lieu | liste, carte, accueil vers fiche |
| Feuille qui monte, écran qui recule | on sait d'où ça vient | toutes les feuilles |
| Médaillon d'onglet qui grossit | savoir où l'on est | barre d'onglets |
| Cœur : remplissage corail + nuage d'encre | confirmer l'enregistrement | partout |
| Tampon qui se pose | souvenir gagné | premier retour, pays visité, carnet |
| Chiffres du J-x qui basculent | le temps passe | billet, voyage |
| Poulpy qui réagit (§ 6) | présence | bouton Poulpy de la barre, états |

### 5.3 Mouvements liés à de vraies données (critère 5 : il en faut 3, on en livre 6)

| Animation | Donnée | Règle |
|---|---|---|
| **Houle** `.ob-houle` (fiche, carte du moment, story « Le lieu ») | période et hauteur de houle du relevé | durée d'un cycle = période en secondes (bornée 5 à 18 s) ; `scaleY` = 0,4 + hauteur en mètres x 0,4 (plafond 1,6) |
| **Marée** (page Conditions, bloc « Maintenant ») | hauteur d'eau courante entre basse et haute | niveau d'eau en `translateY` à la position réelle ; flèche montante ou descendante |
| **Vent** (rubans de 3 chevrons) | vitesse et direction | rotation = direction ; durée d'un passage = 2,4 s à 10 nœuds, 0,8 s à 30 nœuds |
| **Frise des mois** | saisons du spot (`data/seasons.json`) | les bons mois s'allument, le mois courant pulse une fois |
| **Carte du passeport** | pays réellement visités | les pays se colorent avec une onde |
| **Marée de téléchargement** (Voyages) | part réellement mise en cache | niveau = octets en cache sur octets attendus |

Chaque animation de donnée porte sa source et sa date juste dessous. Sans donnée ou avec une donnée de plus de 3 h : animation figée, valeur grisée, « Prévision du 12 déc., 8 h ».

### 5.4 Réduire les animations

Déclencheurs : `prefers-reduced-motion` ou `body.reduce-motion` (réglage existant). Effets : plus de zoom d'image, de parallaxe, de cascade, de rebond, de houle animée (dessin fixe à la bonne hauteur), d'avance automatique de story ni de carrousel (un chevron « Touche pour continuer » apparaît à chaque écran) ; les changements d'état se font par fondu de 120 à 160 ms ; les clips et réactions de Poulpy sont remplacés par leur image fixe. **Aucun contenu ne dépend d'une animation pour être visible** : l'état initial d'un élément est visible, c'est l'animation qui part d'un état caché (`animation-fill-mode: backwards` et `fill:'backwards'` interdits sur du contenu ; l'audit a trouvé le Profil vide quand l'animation ne joue pas ; test `contenu-visible-sans-animation.test.js` sur les fichiers de la liste blanche).

### 5.5 Budget

Trois calques animés en continu au maximum à l'écran. Toute boucle s'arrête quand l'élément quitte l'écran (`IntersectionObserver`), quand `document.hidden`, et pendant un défilement rapide de liste. Aucun `setInterval` d'interface. Sur un Android modeste (`deviceMemory <= 4`) : un seul calque en boucle.

### 5.6 Boucles d'ambiance : la liste fermée

La version 1 disait « aucune boucle décorative » tout en gardant six boucles : elle se contredisait, et appliquée à la lettre elle aurait figé l'accueil au bout de 7 s, à l'opposé de « des photos qui bougent ». Règle corrigée : **une boucle est permise si elle est dans cette liste**, attachée à un écran, à l'écran, dans le budget de 3 calques, et coupée par « réduire les animations ». Toute autre boucle est refusée en revue.

| Boucle | Où | Limite |
|---|---|---|
| Ken Burns de l'image active d'un héros | accueil, fiche, story, leçon à la une | 1 image à la fois ; 14 s aller-retour |
| Ken Burns d'une carte | la carte la plus centrée d'une rangée | 1 carte par écran |
| Bande de houle | héros d'accueil, fiche, voyage, carte « Bon en ce moment » | donnée réelle ; immobile sans donnée |
| Marée, vent | Les détails › Conditions | donnée réelle |
| Médaillons qui flottent (4 px, 5 s) | Nature de la fiche, « Dans l'eau » de la story | 3 médaillons visibles au plus = 1 calque (ils bougent ensemble) |
| Fondu croisé de 3 images | « Pars en immersion » de l'accueil | 1 calque ; 5 s par image |
| Respiration de Poulpy (`scale` 1 vers 1,02, 4 s) | bouton Poulpy de la barre, bulle de l'accueil, états | 1 seul Poulpy à l'écran |
| Reflet des squelettes | pendant un chargement | s'arrête au contenu |
| Défilement automatique du héros d'accueil | accueil | **un seul tour** de 5 photos (7 s chacune), puis arrêt sur la première ; arrêt définitif au premier geste (question 2 du § 13) |

Retirés : `#actAmb`, la Terre NASA en boucle du « tour du monde » (le bloc quitte l'accueil, § 7.1), la pastille verte de Poulpy.

---

## 6. Poulpy

**Intact.** Aucun redessin. Les seules images autorisées sont `assets/poulpy/adulte/*.webp` (7 personnages validés le 30 nov.) et les clips ci-dessous, tirés de ces dessins. Toute nouvelle pose passe par l'accord de Thomas.

### 6.1 Où il apparaît
- **Bouton Poulpy** (62 px) **dans la rangée de la barre d'onglets, à droite** (lot 0b, commit a2297df8 : la pilule de la barre se raccourcit de 70 px pour lui laisser sa place, même hauteur, même ligne ; il ne flotte plus au-dessus d'elle et ne recouvre donc plus rien) sur Accueil, Explorer, Tribu, Voyages, Profil. Il ouvre le chat (§ 7.14). La pastille verte permanente est **supprimée** (faux signe de présence). Il s'efface sur la fiche (barre basse), la story, la recherche, l'onboarding, la feuille « Raconter ».
- **Bulle de l'accueil** (§ 7.1, bloc 3) : Poulpy voyageur 72 px à côté de sa phrase. **Jamais deux Poulpy à l'écran** : tant que la bulle est visible (`IntersectionObserver`, seuil 0,4), le bouton Poulpy de la barre est masqué par `opacity` et `transform` (pas de changement de mise en page) ; il revient quand la bulle sort de l'écran. La même règle vaut pour tout état vide qui montre Poulpy.
- **États vides, erreurs, hors ligne** : posé par-dessus la scène (§ 4.11).
- **Fin de story et fin de leçon** : une seule apparition, réaction `content` ou `salut`.
- **Onboarding** : dans la scène d'ouverture, puis petit en bas des écrans 2 à 4.
- **Profil** : sur le passeport. **Voyages** : conseil de Poulpy. **Toasts** : en médaillon, quand ils portent une réaction (§ 6.4).
- Nulle part ailleurs : pas dans les cartes de spot, pas dans les titres.

### 6.2 États

| État | Quand | Rendu |
|---|---|---|
| **content** | favori enregistré, tampon posé, leçon finie, voyage créé, retour publié | clip `content` (0,9 s), une fois |
| **prudent** | fiche d'un spot à danger 3 ou 4, erreur, donnée périmée | clip `inquiet` ; pastille soleil au coin du bouton |
| **endormi** | hors ligne | image fixe du voyageur, yeux non modifiés, « z z z » peints qui montent en fondu, respiration lente (`scale` 1 vers 1,02, 4 s). Un clip `endormi` est à commander, avec accord |
| curieux (plus tard) | nouvelle rangée | clip `reflechit` |
| surpris (plus tard) | nouveau retour reçu | clip `salut` |

### 6.3 Clips : `assets/poulpy/anim/<nom>.webm`, `.mov`, `.webp`

`attente` (respiration, boucle de 4 s), `salut`, `pointe`, `reflechit`, `content`, `inquiet`, `nage`, `carte`. Chaque clip : fond transparent, 512 x 512, 24 images par seconde, 0,8 à 1,6 s, muet. `.webm` VP9 avec alpha (Chrome, Android), `.mov` HEVC avec alpha (iOS, Safari), `.webp` image fixe de repli et d'affiche. Composant `.ob-poulpy` : `<video muted playsinline preload="none">` avec les deux sources et l'affiche ; `OBKit.poulpy(el, 'content')`. Pas de son, jamais.

**État réel : le dossier `assets/poulpy/anim/` n'existe pas encore, aucun clip n'est fait**, et chaque pose animée demande l'accord de Thomas. Le critère 4 ne doit donc pas dépendre des clips : voir les réactions de repli ci-dessous. Quand les clips existent, `content` et `inquiet` sont préchargés après `ocean:home-ready` (au repos, `requestIdleCallback`), sinon le premier appui attendrait plus d'une seconde avec `preload="none"`. Les autres se chargent à la première demande.

### 6.4 Réactions : `OceanPoulpy.react(nom, {ancre})`

Ajouté à `poulpy.js` (lot 0b). Une réaction à la fois, pas de file, pas plus d'une toutes les 4 s, rien avec « réduire les animations » (le toast seul suffit).

**Trois points d'ancrage**, choisis dans cet ordre (la version 1 n'avait que le bouton Poulpy de la barre, absent de la fiche, de la story et de la recherche : les gestes les plus fréquents ne déclenchaient rien) :
1. **le bouton Poulpy de la barre**, s'il est visible ;
2. **sur la fiche** : un mini-Poulpy de 40 px surgit du cœur de la barre basse (`translateY(8px) scale(.6)` vers repos en `--ob-pop`), reste 1,2 s, puis rentre ; pour une fiche à danger 3 ou 4, il surgit à côté de la jauge du héros ;
3. **partout ailleurs** (story, recherche, lecteur de leçon, feuille « Raconter ») : un toast dont le médaillon est Poulpy (`OBKit.toast({poulpy:nom, texte})`).

**Réactions de repli, sans aucun clip.** Sur les 7 images validées de `assets/poulpy/adulte/`, en `transform` seulement, sans toucher au dessin :

| Réaction | Mouvement CSS | Durée |
|---|---|---|
| content | petit saut : `translateY(0 → -10px → 0)` avec `scale(1 → 1.08 → 1)`, `--ob-pop` | 600 ms |
| inquiet | penche et recule : `rotate(0 → -8deg → 0)` avec `translateX(-3px)` | 500 ms |
| salut | double bascule : `rotate(-6deg → 6deg → 0)` | 700 ms |
| reflechit | lente inclinaison : `rotate(0 → 10deg)` tenue 600 ms, puis retour | 1,1 s |
| endormi | respiration lente + « z z z » peints qui montent en fondu | boucle de la liste § 5.6 |

Quand un clip existe (liste dans `ob-pictos.json`, écrite à la fabrication), il remplace le mouvement CSS ; sinon le repli joue. Les cinq gestes du critère 4 sont donc atteints **dès le lot 0b, sans clip**.

Branchements (critère 4 : au moins 5) :

| Geste | Événement | Réaction | Ancrage habituel |
|---|---|---|---|
| spot enregistré | `ocean:fav` (ajout) | content | cœur de la barre basse, ou bouton Poulpy de la barre |
| tampon posé (pays, premier récit) | `ocean:tampon` | content | toast Poulpy |
| leçon terminée | `ocean:lecon-finie` | content | écran de fin du lecteur |
| voyage créé ou étape ajoutée | `ocean:voyage` | content | barre basse ou bouton Poulpy de la barre |
| récit gardé ou envoyé | `ocean:retour-envoye` | salut | toast Poulpy |
| ouverture d'une fiche à danger 3 ou 4 | `ocean:fiche` | inquiet, une fois par fiche | à côté de la jauge |
| passage hors ligne ou en ligne | `offline`, `online` | endormi ; salut au retour | pilule hors ligne |
| recherche sans résultat | `ocean:recherche-vide` | reflechit | état vide de la recherche |

### 6.5 Interdits
Pas de fenêtre qui s'impose, pas de bulle de plus d'une ligne, pas de reproche, pas de série perdue, pas de Poulpy dessiné dans une scène peinte (il est posé par-dessus), pas de signe « en ligne » inventé.

---

## 7. Écran par écran

Pour chaque écran : maquette de haut en bas, quatre états, micro-interactions, critères. Largeur de référence 390 px.

### 7.1 Accueil (§ 3.1) : propriétaire unique `home-feed.js`

Contenu réaligné sur `VIS-LE-AVANT.md` § 2 : le Carnet du mois et son graphe NASA **quittent l'accueil**, le mot du jour et le jeu passent dans une seule carte en bas, « Pépites près de chez toi » a sa place. Chaque bloc est une fonction de section pure (`home-sections.js`) qui renvoie `''` si elle n'a rien de vrai à montrer.

**Ordre des blocs** (11 au plus à l'écran ; un nouveau venu en voit 9) :

1. **Héros** `.ob-hero--plein` : photo du spot du jour (5 photos, glisser). Choix de densité, comme la maquette : **le titre éditorial et les envies, pas la fiche du spot**.
   - Haut (sur verre 66 %) : pastille logo (Poulpy 28 px + « Ocean Buddy »), pastille du mois (médaillon soleil + « Décembre », ouvre « Quand ? »), loupe ronde.
   - Bas (dans les 40 % bas) : 5 segments de progression de 3 px, kicker « PRÊT À PARTIR ? », titre « Où l'océan *t'emmène*-t-il ? » sur 2 lignes, puis **une seule pastille sur photo** : « Raja Ampat · Eau 29 °C · normale › » (cible 44 px, ouvre la fiche avec le vol de photo). Le cœur, les médaillons de sport et le nom en grand de la version 1 sont retirés du héros : ils sont sur la fiche.
   - À vérifier par capture à 390 x 844 : 45 % du héros sans texte ni contrôle (§ 4.1).
2. **Bande de houle**, puis **rangée d'envies** : 6 médaillons `--l` (64 px) avec libellé. Elle chevauche le bas du héros de 32 px (comme la maquette), pour être visible sans défiler. Toucher une envie change la photo du héros (fondu) et trie le bloc 6. **Chaque envie a une règle calculable** (aucune n'est laissée à l'invention, P8) :

   | Envie | Règle sur le catalogue |
   |---|---|
   | Vagues | `sports` contient `surf` ou `bodyboard`, niveau compatible (`SpotFitModel.fit`), mois courant en saison (`seasons.json`) |
   | Eau turquoise | `sports` contient `snorkeling` ou `baignade`, eau normale du mois (`climate.json`) d'au moins 25 °C |
   | Sous l'eau | `sports` contient `plongee` ou `snorkeling`, mois courant en saison |
   | En famille | `sports` contient `baignade`, `level` = `debutant`, `danger` de 0 ou 1 |
   | Du vent | `sports` contient `kitesurf` ou `windsurf`, mois courant en saison |
   | Culture | le spot a une zone dans `culture-zones.json` avec au moins une illustration |

   « Au calme » ne revient que si la houle normale du mois (WaveWatch III, déjà citée dans `climate.json`) est exploitable par spot : à vérifier par le lot A, sinon absente. **« Loin de tout » est retirée** : aucune donnée de fréquentation n'existe, et on ne déduit pas la foule. Les règles vivent dans `home-layout-model.js` et sont testées (chaque envie renvoie au moins 6 spots chaque mois, sinon elle n'est pas affichée ce mois-là).
3. **La phrase de Poulpy** : bulle sable d'une phrase tirée des saisons (« En *décembre*, la houle d'hiver arrive à Hawaï et l'eau est claire aux Maldives. »), Poulpy voyageur 72 px à droite, hors bulle. Toucher ouvre le chat avec la question du mois. Le bouton Poulpy de la barre se masque tant qu'elle est visible (§ 6.1).
4. **Ton prochain départ** (seulement si un voyage est daté) : `.ob-billet` pleine largeur, photo 16:9 de la première étape, J-x en Fraunces 64 px, nom, dates, ligne du moment (`AttenteModel.ligneDuMoment`), bouton texte « Vis-le avant ».
5. **Mes spots** (si au moins 1 favori) : rangée de cartes `--mini` avec verdict du jour ; un `.ob-source` sous l'en-tête (« Open-Meteo · 8 h 40 »). Verdict lu en cache seulement au démarrage.
6. **Bons en décembre** : rangée de cartes `--portrait` 200 x 280 (photo, pastille « Eau 24 °C · normale », pays en kicker, nom, une raison). Carte de fin planète.
7. **Envies par niveau** : 3 grandes scènes peintes `--portrait` (« Premier masque », « En famille », « Belles vagues »), titre sur l'image, mention « Scène illustrée ». Ouvre Explorer filtré. Emplacement prévu, plus tard, pour les itinéraires d'aventure (VIS-LE-AVANT, ajout A).
8. **Cette semaine sur les spots** (seulement avec 3 photos de membres publiques de moins de 14 jours ; sinon absente) : cartes 4:5, prénom et date.
9. **Pars en immersion** : carte `--cine` pleine largeur, fondu croisé de 3 images d'un spot qui a une story, bouton lecture soleil, compteur calculé (« 568 spots à explorer en 360° », jamais écrit en dur). Ouvre `OceanVisLeAvant.open(spot)`.
10. **La vie là-bas** : rangée de scènes de culture peintes (`assets/fiche/faits/…`, ex. « La teranga · Dakar »), carte `--paysage`, mention. Ouvre le pays (§ 7.13). Carte de fin « Tous les pays » : la rangée « Les pays à découvrir » de la version 1 est fusionnée ici.
11. **Pépites près de chez toi** (seulement si le service renvoie des pépites publiques ; aujourd'hui absente) : vignettes 120 px à médaillon de catégorie, **aucun point sur une carte**.
12. **Apprendre** : carte pleine largeur 112 px, illustration de la leçon à gauche, « Ta leçon : lire une vague · 3 min », anneau de progression. Leçon en cours, sinon la première.
13. **Le jeu du jour** (seulement si un jeu existe ce jour-là) : une seule carte pour le mot du jour et le jeu. La page se termine par la bande peinte de bas de page, jamais par du vide.

Si plus de 11 blocs ont quelque chose à montrer, on retire d'abord le 13, puis le 7. Garde-fou inverse : s'il reste moins de 4 blocs sous le héros (sport rare, hors ligne), ajouter la rangée de repli « Les spots que tout le monde aime » (liste fixe du catalogue, images embarquées).

**Budget de démarrage (critère 7★ : moins de 2 s).** Tout est rendu par `renderV2()` avant `OceanBoot.ready()`, mais **pas tout chargé** :
- une seule image en `eager` avec `fetchpriority="high"` : la photo 1 du héros. Les 4 autres et toutes les rangées sont en `loading="lazy" decoding="async"` ;
- les blocs 4 à 13 sont en `content-visibility:auto` avec `contain-intrinsic-size` égal à leur hauteur réservée : le navigateur ne les dessine pas avant qu'on approche, et la barre de défilement ne saute pas ;
- **12 photos de héros embarquées dans le paquet** (une par mois, `assets/accueil/mois-01.webp` à `-12.webp`, choisies parmi les photos libres déjà au catalogue) : le premier lancement, même hors ligne, a une vraie photo ;
- polices : 2 préchargements, pas d'italique (§ 3) ; aucun appel réseau de verdict, de retours ou de pépites avant le rideau : ces blocs lisent le cache, sinon ils sont absents jusqu'à la prochaine ouverture ;
- mesure obligatoire : `npm run check:boot` avec le chargeur natif et un processeur ralenti 4 fois.

**Ce qui est décidé avant le rideau, et ce qui ne change plus après (AGENTS.md).**
- La liste des blocs est décidée **de façon synchrone** dans `renderV2()`. Pour savoir si les images d'une rangée sont disponibles hors ligne, on ne peut pas attendre `caches.match` (asynchrone : il retarderait le rideau ou obligerait à retirer une rangée après). On lit un **manifeste local** : `localStorage ob_images_cache_v1`, la liste des URL d'images déjà en cache. Il est tenu **par la page**, pas par le service worker (un service worker n'a pas accès à `localStorage`) : `sw.js` envoie `postMessage({type:'ob-cache', urls})` après chaque mise en cache, `OBKit.reseau` l'écrit (plafond 600 entrées, les plus anciennes sortent).
- **Après le rideau, on ne retire jamais un bloc et on ne change jamais une hauteur.** Une image qui échoue est remplacée, dans la même boîte, par l'image peinte embarquée de sa chaîne de repli. Une rangée dont la donnée échoue garde ses cartes avec la donnée grisée et datée.
- **Tirer pour rafraîchir** (Poulpy `nage` dans l'indicateur) recharge les données et met à jour le contenu des cartes **en place** : il ne réordonne rien, n'ajoute ni ne retire aucun bloc, garde toutes les hauteurs. Les nouveaux blocs possibles apparaissent à la prochaine ouverture.
- `home-semaine.js` ne fait que lire et renvoyer des données (cache, puis réseau au repos pour la prochaine fois) : **aucun accès au DOM**.

- **Gestes** : glisser le héros ; rangées aimantées ; tirer pour rafraîchir ; appui long de 400 ms sur une carte de spot = favori + vibration + cœur + Poulpy content (le cœur reste l'alternative visible).
- **Chargement** : la photo du héros vient du paquet ou du cache ; chaque rangée a son squelette au gabarit exact dès le premier rendu. **Vide** : impossible (garde-fou ci-dessus). **Hors ligne** : pilule (hauteur réservée seulement si le démarrage est hors ligne, § 4.10) ; les rangées absentes du manifeste ne sont pas rendues ; restent héros, envies, phrase de Poulpy, mes spots, départ, leçons, repli. **Erreur** : remplacement en place, rien d'écrit, rien de retiré.
- **Micro-interactions** : envie sélectionnée (ressort + fondu de la photo du héros), J-x qui bascule, segments de progression, cœur à encre.
- **Critères** : 1, 2, 4, 5, 6★, 7★, 11★, 12, 13★, 15, 16★, 27, 28.

### 7.2 Explorer, carte et pays (§ 3.2)

**En-tête** (zone d'immersion, 168 px) : bande-scène peinte panoramique derrière le titre « Explorer » en Fraunces ; elle change avec la vue (mers chaudes pour Carte, quai de port pour Spots, carte marine pour Pays) et dérive de 12 px au défilement. Dessous : champ de recherche 48 px (glyphe loupe ; le toucher ouvre l'écran Recherche, § 7.3), sélecteur à segments **Carte · Spots · Pays**, puis rangée de pastilles filtres à médaillons : Tout, sports, **Bon maintenant**, En saison, Niveau, Quand ?. Les filtres actifs deviennent des pastilles retirables. « Avec retours récents » n'existe que si le serveur tribu renvoie une vraie donnée.

**« Bon maintenant » : d'où vient le verdict.** Le cahier (§ 3.2) veut un verdict calculé côté serveur, par lots et en cache. Aujourd'hui `spot-verdict.js` appelle Open-Meteo depuis le téléphone : colorer 774 épingles coûterait des centaines de demandes par ouverture. Décision :
- **Demande au moteur** (§ 9.3) : une route du Worker qui calcule le verdict de tous les spots une fois par heure et le sert en un seul fichier en cache (`{id, verdict, heure, source}`). Elle demande l'accord de Thomas (déploiement).
- **Tant qu'elle n'existe pas** : le verdict n'est calculé que pour les favoris, les spots d'un voyage et **au plus 24 spots visibles** (liste à l'écran, ou carte à partir du zoom régional), par lots de 8, avec un cache de 60 min. Aux zooms larges, les épingles n'ont **pas d'anneau de verdict** et la pastille « Bon maintenant » porte la précision « dans cette zone ». On n'affiche jamais un verdict qu'on n'a pas calculé.

**Vue Carte.** La planète 3D puis la carte MapLibre (existant).
- Épingles : médaillon peint du sport (couche `symbol`, images `map.addImage`), anneau de verdict vert, soleil ou gris quand il est calculé. Grappes : médaillon du sport majoritaire + compteur. Épingle choisie : 1 vers 1,35 avec rebond.
- Légende repliable (feuille de 4 lignes) : médaillons, anneaux, **« Open-Meteo · conditions de 8 h 40 »** (source et heure), et l'**attribution du fond de carte** (« © OpenStreetMap, © MapTiler » selon le fournisseur réel des tuiles). Un (i) de 44 px en bas à gauche de la carte ouvre la même feuille : l'attribution reste accessible en permanence.
- Aperçu en bas `.omap-card` refait en carte image de 220 px (zone d'immersion) : photo, nom Fraunces, 3 chiffres à médaillon **avec leur `.ob-source`**, verdict, bouton `--clair` « Vis-le avant ». Glisser vers le haut ouvre la fiche (photo partagée), vers le bas ferme. Grappe au même point : carrousel aimanté de cartes.
- **Carte et liste liées** : en déplaçant la carte, le compteur « 37 spots dans cette zone » se met à jour (250 ms après la fin du geste) ; le toucher ouvre la vue Spots **filtrée sur la zone visible**, avec une pastille retirable « Zone de la carte ». En revenant sur Carte, le cadrage est gardé.
- Boutons ronds 44 px : me localiser, planète, légende.
- **Chargement** : fond de côtes simplifié livré avec l'app (`assets/map/cotes.json`) peint tout de suite, épingles en fondu, puis fondu vers les tuiles ; jamais d'aplat bleu. **Vide** : « Aucun spot avec ces filtres » + une pastille par filtre à retirer. **Hors ligne** : fond simplifié + épingles des spots enregistrés, pilule « Hors ligne · carte simplifiée ». **Erreur** : dernière image de carte connue avec sa date (« Carte du 8 déc., 10 h 12 »), scène peinte `erreur-carte` si aucune, bouton « Voir la liste ».

**Vue Spots.**
- En tête : carrousel « Bon en ce moment » de 3 cartes `--paysage` (300 x 190, verdict, houle animée à la vraie période sur la carte centrée), avec **un `.ob-source` sous le titre du carrousel** (« Open-Meteo · 8 h 40 »). Sans verdict calculé : le carrousel devient « En saison en décembre » (source « normale du mois »), sans houle animée.
- Puis la liste virtualisée existante, lignes de 132 px gardées : photo 120 x 120 avec médaillon de sport en coin, nom Fraunces 20 px, pays, 3 chiffres, verdict, et une ligne source « Open-Meteo · 8 h 40 » (critère 16★). Toutes les 12 lignes, une carte-scène « Pays à découvrir en décembre ».
- **Chargement** : 6 squelettes `--ligne-spot` de 132 px dès la première image, le carrousel en 3 squelettes `--carte-img-paysage` ; les verdicts arrivent dans une place réservée (pastille fantôme). **Vide** : scène `rien-trouve`, les 3 spots les plus proches, retirer un filtre. **Hors ligne** : liste complète (catalogue embarqué), verdicts grisés avec leur date. **Erreur de verdict** : la pastille disparaît, la ligne reste, la source dit « Conditions indisponibles ».

**Vue Pays.** Une seule implémentation : les cartes `.pays-card` de `renderPays` (la vue `.cty-row` est retirée). En tête, carrousel « Pays de décembre » (5 pays les plus en saison, carte `--paysage`). Puis par continent : tête illustrée peinte de 120 px, cartes en 2 colonnes (photo, nom Fraunces, bonjour local, médaillons de sport, soleil si en saison, tampon doré si visité). Toucher un pays ouvre la page pays (§ 7.13).
- **Chargement** : 6 squelettes de carte. **Vide** : « Aucun pays pour "…" » + 3 pays proches. **Hors ligne** : tout est local ; photo absente = scène peinte du sport. **Erreur** (données de pays illisibles ou module `cultures` non chargé) : carte d'erreur à la place de la grille, « On n'a pas pu ouvrir les pays. », « Réessayer » et « Voir les spots » ; l'en-tête et les filtres restent.

- **Micro-interactions** : curseur du sélecteur, ressort des pastilles, épingle qui rebondit, tampon doré sur une épingle visitée, compteur de spots (corriger la valeur négative : `Math.max(0, …)` dans `paintCount`).
- **Critères** : 1, 5, 11★, 12, 13★, 15, 16★, 27, 28, 30, 34.

### 7.3 Recherche (§ 3.10) : écran plein cadre `#search`, nouveau

Ouvert par la loupe de l'accueil et par le champ d'Explorer (un seul composant, `OceanSearch.open(q)` ; la barre flottante `.ex-search` l'appelle). Zone d'immersion.

- **Haut** : champ 52 px avec focus immédiat, bouton « Annuler ». Les intentions reconnues deviennent des pastilles retirables dans le champ (« Surf », « Débutant », « Mars »).
- **Avant de taper** (l'image d'abord, P1) : en premier, **« Envies »** : 6 grandes cartes peintes en 2 colonnes (Eau chaude en janvier, Premier masque, Belles vagues, En famille, Vent de kite, Culture ; les mêmes règles que le § 7.1). Puis « Mes spots » (favoris et spots d'un voyage daté, cartes `--mini`). Les recherches récentes ne sont plus une liste de texte : **une rangée de 8 pastilles retirables** sous le champ, absente s'il n'y en a aucune.
- **En tapant** : résultats groupés **Spots / Pays et régions / Leçons**, chaque groupe en rangée de vignettes (3 puis « Voir tous »). Résultat dans la même image que la frappe (pas d'attente de 180 ms).
- **Moteur** (`search-model.js`, pur, testé) : index construit une fois au repos (spots, pays, régions, leçons), mots normalisés en français, anglais et espagnol, alias (`data/search-aliases.json`), préfixe par mot, puis tolérance d'une faute (4 à 6 lettres) ou deux (au-delà). Intentions : mois, niveau, sport, « chaud ». Cible : moins de 100 ms par lettre, mesurée par `performance.mark`.
- **Chargement** : 3 squelettes de vignette pendant la construction de l'index. **Vide** : scène `rien-trouve`, Poulpy `reflechit` (dans la scène : le bouton Poulpy de la barre est masqué ici), « Aucun spot pour "…" », les 3 plus proches, bouton « Proposer ce spot ». **Hors ligne** : tout marche ; pastille « Catalogue embarqué ». **Erreur** : aucune (tout est local) ; une requête avant que l'index soit prêt attend sans planter.
- **Critères** : 11★, 12, 13★, 15, 27, 31.

### 7.4 Fiche spot (§ 3.3) : un parcours qui défile

Décision : la fiche en 6 pages devient **une page qui défile**, et son contenu suit `VIS-LE-AVANT.md` § 3 et § 5, qui prime. La version 1 gardait les 6 médaillons en sommaire collant : **ils sont retirés**, comme le demande VIS-LE-AVANT (ils prenaient aussi un quart de l'écran une fois collés au héros compact). Il reste une seule barre collante, fine, dans « Les détails ».

**La tête**

1. **Héros** `.ob-hero--fiche` : photo, barres fines du carrousel de photos en haut, retour, partage et cœur ronds sur verre, (i) crédit ou « Scène illustrée ». En bas : kicker **« BUKIT · BALI · INDONÉSIE » en soleil, cliquable (cible 44 px), qui ouvre la page pays** (§ 7.13), nom en Fraunces `--ob-fs-hero`, une phrase (« La gauche mythique, sous le temple de la falaise. »), 3 chiffres à médaillon (Houle 0,8 m, Eau 27 °C, Danger 3 sur 4 avec jauge), ligne source et heure. Bande de houle à la vraie période. Au défilement : il se réduit en `--compact` (120 px, nom 22 px, jauge), la photo seule reste en parallaxe.
2. **Bouton « Vis-le avant »** `.ob-btn--lecture` : 3 médaillons photo des premiers chapitres, sous-titre calculé (« 6 étapes · 3 vues sur place », ou « 5 étapes »).
3. **Pastilles de promesse**, discrètes, sous le bouton : « 360° », « 12 espèces », « 3 retours ». Un compteur à 0 n'est pas affiché ; sans aucune promesse, la ligne n'existe pas.
4. **Bande « Ils y étaient »** : avatars, et sous chacun la dernière photo, la date et un mot (« Eau claire »). Trois cas, sans exception : retours **ouverts avec récits** = la bande ; retours **ouverts sans récit** = une seule ligne « Sois le premier à raconter » ; retours **fermés** (c'est le cas aujourd'hui) = **la bande n'existe pas, aucune invitation**.

**La suite qui défile**

5. **À quoi t'attendre** : 5 pastilles à médaillon (niveau, danger principal, eau, accès, foule). Niveau en vert ou soleil avec « à ton niveau » ou non, selon `SpotFitModel`. La foule est **absente** sous 3 retours de moins de 90 jours. Si la fiche n'est pas relue (`editorialStatus` différent de vérifié, le modèle le calcule déjà) : une seule mention discrète « Fiche en cours de vérification ».
6. **Ils y étaient** (seulement retours ouverts) : synthèse en une ligne ; ligne **« Pour ton niveau »** (« 6 intermédiaires sur 8 : à leur niveau ») ; les 3 derniers récits en cartes (grande photo, « il y a 3 jours », moment, 2 étiquettes au plus, une ligne) ; sur chaque carte **« Ajouter ce conseil à mon voyage »** et « Merci, ça m'a aidé » ; bouton soleil « Raconter ma session » ; lien « Tous les retours ». Spot sans récit mais région active : « 4 retours dans les Landes ce mois », seulement s'ils sont réels.
7. **Le coin** : « Ici, on vit comme ça » : une photo différente de celle du haut (ou la scène de la zone), l'ambiance en une phrase, 3 scènes de culture peintes au plus (`assets/fiche/faits/<zone>--…`, kicker, titre, une phrase). **Un seul conseil** (le bon geste et le conseil de Poulpy fusionnés, une phrase). **« Le conseil d'un membre »** : une pépite publique Manger ou Culture, si elle existe. **Pépites et spots secrets** (si le service est ouvert) : vignettes à médaillon de catégorie ; un secret = vignette brumeuse + cadenas, niveau 1 « Un spot secret existe par ici », jamais de point ni de nom. **Autour** : lieux en vignettes avec image et distance en km. Bandeau **« Le pays en entier → »** vers la page pays. Les crédits passent derrière le (i).
8. **Prépare ton départ** : « Dans ton sac » en médaillons (selon sport et saison : épaisseur de combinaison calculée d'après l'eau, chaussons si récif) ; coût sur place avec sa jauge ; aéroports et heure locale ; **écoles et magasins** quand OpenStreetMap en a (sinon la recherche d'hébergement existante) ; leçon liée (« Avant Uluwatu : lire un récif ») ; **la note personnelle** (champ d'une ligne qui s'agrandit, gardé sur le téléphone). Au plus 3 blocs repliables ; « Sources et précisions » derrière un (i).
9. **Les détails** : rangée d'onglets **Conditions · Sécurité · Saisons · Nature** (`.ob-segments` avec médaillon 32 px et libellé). Elle devient collante tant qu'on est dans cette section : **56 px de haut au plus**, libellé de l'onglet actif seulement quand elle est collée, rangée défilable si le texte est agrandi.
   - *Conditions* (ouvert par défaut) : en tête, **« Sur place ces dernières 24 h »** (retours ouverts et récents seulement) et l'avant-départ (`OceanBefore`) ; puis la scène peinte de plage avec houle animée (période et hauteur réelles), marée au niveau réel, soleil à l'heure ; créneau du jour, 3 jours, « indicatif » dès J+3, **source et heure sous chaque groupe de chiffres**.
   - *Sécurité* : alerte des membres en tête (si elle existe), carte danger, schéma « Si tu es emporté » en 4 vignettes peintes, bouton d'urgence `--danger`.
   - *Saisons* : frise des mois animée + 6 tuiles. *Nature* : rangée de médaillons photo `--xl` qui flottent doucement (Tortues « Sur le récif », Raies, Dauphins), crédits derrière (i).
10. **Barre basse de fiche** (§ 4.14).

**« J'y étais » (barre basse), selon l'état du service.** Retours ouverts : ouvre « Raconter en 3 gestes » (§ 7.6). **Retours fermés** : le geste n'est pas perdu, il reste sur le téléphone : le tampon du spot se pose dans le passeport (`ocean:tampon`), un toast Poulpy dit « Tampon ajouté à ton passeport », et la feuille propose « Garder un souvenir » (photo, étiquettes, un mot), enregistré en **« Moi seul »** dans le carnet. Aucune promesse de publication.

- **Gestes** : défiler ; toucher un onglet des détails ; glisser les photos du héros ; double toucher sur la photo = favori (le cœur reste l'alternative visible) ; partage (bouton rond du héros, § 7.12).
- **Chargement** : photo et nom tout de suite (repris de la carte d'origine, vol de photo), puis squelettes `--chiffres-3`, `--pastilles-5`, 2 cartes. Les couches (conditions, guide, retours) remplissent des zones de hauteur réservée. **Vide** : une section sans donnée disparaît entièrement, titre compris. **Hors ligne** : fiche en cache avec « Fiche du 12 déc., 8 h », conditions grisées et datées, bouton story selon le cache. **Erreur de conditions** : « Conditions indisponibles pour l'instant » + saison habituelle (« normale de décembre »).
- **Micro-interactions** : chiffres qui comptent, jauge qui s'allume, cœur à encre + mini-Poulpy content qui surgit du cœur, houle vivante, héros qui se compacte.
- **Critères** : 1, 2, 4, 5, 6★, 8, 11★, 12, 13★, 15, 16★, 17, 18★, 19, 27, 28.

### 7.5 Story « Vis-le avant » (§ 3.4)

Plein écran, zone d'immersion. Chaque chapitre a **toujours** une image plein cadre : photo, sinon scène peinte de la zone, sinon scène peinte générique du chapitre (§ 10), sinon dégradé nuit et lagon avec houle. La classe `.is-light` (demi-écran vide) disparaît.

- **Haut** : barres de progression 3 px ; dessous, sur verre 66 % : nom du chapitre en pastille, bouton son (médaillon vague, **coupé par défaut**, présent seulement si `ocean-sound.js` a un son pour ce chapitre), pause et fermer en boutons ronds 44 px (glyphes de la liste fermée, § 4.16), mention « Scène illustrée ».
- **Bas** (panneau sur le plateau du voile) : kicker, titre Fraunces, **une phrase**, **un fait à la fois** en grand avec son médaillon 44 px (`assets/pictos/faits/`) et sa source quand c'est une donnée de mer. « Glisse vers le haut » ouvre un tiroir avec la phrase complète et la source.
- **Chapitres** : ordre et identifiants de `vis-le-avant-model.js` (VIS-LE-AVANT, ajout C) : `lieu` (houle vivante, avec « Open-Meteo · 8 h 40 » ; immobile sans relevé), `arrivee` (2 à 4 vues qu'on fait glisser), `eau` (médaillons d'espèces qui flottent, eau du mois « normale de décembre »), `culture` (3 scènes en éventail), `moment` (frise des mois sur scène de saison), `surprises` (à quoi s'attendre : jauge de danger en tête + 5 médaillons, lien vers Sécurité), `ils-y-etaient` (photos de membres en polaroïds ; **sauté** si les retours sont fermés). Un chapitre sans donnée est sauté, jamais affiché vide.
- **Écran de fin « Et toi ? »** (des actions, pas un chapitre), aligné sur VIS-LE-AVANT et `PICTOS.md` § 8 : Poulpy `salut`, le **J-x** si un voyage daté contient ce spot, puis 4 gros médaillons d'action : **Ajouter à un voyage**, **Partager à ma tribu** (tribu fermée : « Partager », qui ouvre la feuille du § 7.12), **Voir les pépites du coin** (absent sans pépite), **Explorer en 360°** (absent sans vue 360°). « Enregistrer » reste le double toucher et le cœur ; « Raconter » n'est pas proposé ici (on ne raconte pas un lieu avant d'y être allé). Lien texte « Revoir ».
- **Rythme** : **5 s par écran** (6 s si le fait dépasse 60 caractères) ; l'avance s'arrête pendant un appui, un tiroir ouvert, et **sur une vue 360°** : la story se met en pause, on tourne au doigt, un bouton « Continuer » reprend.
- **Gestes** : toucher à droite ou à gauche, appui long = pause, glisser bas = fermer, glisser haut = tiroir, double toucher = favori. Avant la première vue Google : carte unique « Voir l'arrivée en vrai · Autoriser / Pas maintenant » (choix gardé ; en cas de refus, repli sans blocage).
- **Ouverture : premier écran en moins de 500 ms.** La version 1 attendait jusqu'à 1,2 s : c'est retiré. `open()` affiche **tout de suite** le chapitre `lieu` avec la photo déjà décodée du héros de la fiche (ou de la carte d'origine) et le nom du spot ; les données et les images n+1 et n+2 se chargent pendant ces 5 premières secondes. Si le chapitre 2 n'est pas prêt à la fin du premier, la barre de progression attend sur place (trois points qui respirent), sans écran vide. **Données manquantes** : chapitre sauté. **Hors ligne** : bouton de la fiche « Disponible avec du réseau », sauf fiche en cache : story partielle avec les scènes embarquées. **Erreur d'image** : remplacement dans la même boîte par l'image suivante de la chaîne. **Erreur de données** : la story s'arrête sur l'écran « Et toi ? » réduit, toast « Pas de réseau pour l'instant ».
- **Mouvement** : Ken Burns, page qui glisse (`translateX` 8 % + fondu, 340 ms), ouverture depuis le bouton (le bouton s'agrandit en plein écran, 380 ms). Réduire les animations : pas d'avance automatique, chevron « Touche pour continuer ».
- **Lecteur d'écran** : la story est un `role="dialog"` ; ordre de lecture = nom du chapitre (« Chapitre 2 sur 6 : Tu arrives »), titre, phrase, fait, puis les boutons Précédent, Suivant, Pause, Fermer (présents dans le DOM même s'ils sont invisibles pour l'œil). L'avance automatique est coupée quand VoiceOver ou TalkBack est actif.
- **Critères** : 2, 4, 5, 6★, 12, 15, 16★, 27, 28, 29, 30.

### 7.6 Tribu (§ 3.5) : « Ceux qui y étaient »

Un fil vertical de blocs, plus de panneaux isolés. `tribu-screen.js` lit l'état des services (`fermé`, `ouvert`, `hors ligne`, `erreur`) et n'affiche que du vrai. Ancres collantes : **Tribu · Fil · Pépites · Apprendre** (Fil et Pépites seulement si le service est ouvert).

**Décision sur « Questions ».** `tribu-screen.js` a aujourd'hui une rubrique « Questions » ; `VIS-LE-AVANT.md` § 7 ne la prévoit pas et aucun modèle ne la sert. Elle est **retirée de l'écran** (son code et son picto restent), et ne reviendra que si le moteur livre un vrai service de questions.

Ordre quand les services sont **fermés** (aujourd'hui) : bandeau, passeport, tribu de voyage locale, invitation à garder un souvenir, leçons. Ordre quand ils sont **ouverts** : bandeau, tribu de voyage, fil, pépites et secrets, passeport, leçons.

1. **Bandeau** `.ob-hero--bandeau` 200 px : scène peinte d'un groupe au bord de l'eau, titre « Ceux qui *y étaient* », une ligne.
2. **Mon passeport** : carte 16:10, planisphère peint, spots visités en points lumineux, tampons, 3 chiffres. Vide : passeport vierge peint, « Ton premier tampon t'attend ».
3. **Ta tribu de voyage** : carte photo, nom Fraunces, anneau J-x, avatars-lettres, spots envisagés. **Version locale** (lot 2 de VIS-LE-AVANT, sans serveur) : la tribu est un voyage daté du téléphone, avec ses spots envisagés, son J-x, son sac commun et la carte culture à J-3 ; une ligne dit simplement « Cette tribu vit sur ton téléphone ». La version 1 écrivait « Partir à plusieurs · bientôt » : **retiré**, on ne promet pas une fonction non livrée. Le bouton « Inviter » n'apparaît que le jour où les invitations par lien signé existent. Sans voyage daté : état vide illustré, « Donne une date à un voyage pour lancer ta tribu ».
4. **Sur les spots** (service ouvert) : cartes de récit (prénom, niveau, date, 1 à 3 étiquettes en médaillons, « Merci, ça m'a aidé », menu trois points).
5. **Pépites du coin et spots secrets de ma tribu** (service ouvert) : 7 catégories en médaillons, vignettes 120 px ; secret = vignette brumeuse + cadenas, cercle flou, jamais de point.
6. **Apprendre** : rangée de grandes cartes de leçon (§ 7.7).
7. **Bouton permanent** au-dessus de la barre d'onglets (§ 4.17), médaillon `raconter` : « Raconter ma session » (service ouvert) ou « Garder un souvenir » (service fermé). C'est le bouton corail de l'écran.

**Raconter en 3 gestes** (feuille pleine, 3 cartes qui glissent) : 1 photo (ou « Sans photo ») ; 2 étiquettes : 8 gros médaillons, 1 à 3 choix ; 3 un mot facultatif (140 caractères) et 5 vagues de note. Puis « Qui verra ça ? » : Public / Ma tribu / Moi seul en 3 cartes illustrées, toujours montré (critère 26), verrouillé sur « Ma tribu » pour un secret. **Services fermés** : « Moi seul » est choisi ; « Public » et « Ma tribu » sont grisés avec leur raison écrite dessous (« Pas encore ouvert »), le récit va dans le carnet du téléphone. Fin : tampon du pays qui se pose, Poulpy `salut`.

**Signaler et masquer en 2 touches (critère 24).** Touche 1 : les trois points de la carte ouvrent **directement** une feuille qui montre les 6 motifs en pastilles et, dessous, « Masquer cet auteur ». Touche 2 : le motif. Confirmation « Merci, on regarde » avec « Annuler » pendant 6 s, la carte se replie. Lien « Règles de la communauté » en pied de feuille. (La version 1 passait par un choix « Signaler » intermédiaire : 3 touches.)

- **Chargement** : le premier rendu vient du local (passeport, tribu locale, leçons) ; les blocs réseau ont un squelette de carte de hauteur réservée. **Vide** : passeport + tribu locale + invitation + leçons, jamais un faux fil, jamais « 0 ». **Hors ligne** : pilule ; le récit se garde (« Garder ici »), carte « Mes récits » avec pastille « en attente d'envoi ». **Erreur de chargement du fil** : à la place des cartes de récit, une carte d'erreur de même hauteur (« On n'a pas pu charger les récits. » + « Réessayer ») ; passeport, tribu et leçons restent. **Erreur d'envoi** : « Brouillon gardé · Réessayer ».
- **Critères** : 1, 4, 6★, 11★, 12, 15, 18★, 23, 24, 26, 27 ; **14★ et 25★ ne se valident qu'après la fusion de la branche tribu** (§ 9.3).

### 7.7 Apprendre (§ 3.6)

Pas un onglet : on y entre par l'accueil (bloc 12), la fiche (Prépare ton départ), le profil (« Mes leçons ») et Tribu.

- **Liste** : une grande carte à la une (leçon en cours, Ken Burns), puis rangée aimantée de cartes 4:5 : illustration `assets/apprendre/<id>.webp`, pastille « 3 min · 6 étapes », titre Fraunces, anneau de progression, pastille peinte « Terminé ».
- **Lecture** : dans le lecteur de story. Une image par étape : le schéma animé prévu par `lecons-model.js` (`schema`), sinon l'illustration avec un cadrage différent par étape. Source sur chaque étape. Dernière étape : quiz facultatif d'une question à 3 choix. Fin : Poulpy `content` une fois, actions « Voir un spot concerné » et « Leçon suivante ».
- **Progression** : locale (`ob_lecons_v1`), sans série ni cœurs.
- **Chargement** : fond dominant puis fondu d'image. **Vide** : impossible (8 leçons embarquées). **Hors ligne** (critère 13★) : dès qu'on **ouvre** une leçon, toutes ses étapes et leurs images sont mises en cache d'un coup (`cache-spot.js`, § 9.2) : une leçon commencée depuis l'accueil se termine en mode avion. Les illustrations de couverture des 8 leçons sont dans le paquet. Pastille « Disponible hors ligne » quand c'est mesuré. **Erreur** : une image manquante = scène générique dans la même boîte, la leçon se lit.
- **Critères** : 1, 4, 5, 6★, 12, 13★, 30.

### 7.8 Voyages (§ 3.7) : rendu `voyages-ecran.js` (lot G), données `trips.js` (moteur)

1. **Titre** « Voyages » en Fraunces sur un fond « papier de carnet » peint (une seule fois, pas de sous-titre).
2. **Ton prochain départ** (voyage daté) : `.ob-hero--bandeau` 16:10, photo de la première étape, J-x en Fraunces 64 px qui bascule, nom, dates, étapes en ronds reliés par une houle qui se trace, ligne du moment (saison à J-30, sac à J-7, salutation à J-3, météo à J-1) avec sa source au toucher. Dessous, la **marée de téléchargement** : « Téléchargé le 8 déc. » ou « Il manque 2 photos · Réessayer ».
3. **Mes vagues de rêve** (les envies, sans voyage) : rangée de cartes 180 x 250 des spots enregistrés, pastille « Pleine saison en mars ». Appui long : la carte se détache et se dépose sur un voyage ; sans mouvement ou avec un lecteur d'écran : bouton « Ajouter à… ».
4. **Mes voyages** : cartes pleine largeur (photo, nom Fraunces, dates, ronds d'étapes, J-x).
5. **Souvenirs** : voyages passés en couvertures de carnet peintes sur une étagère horizontale, avec 3 tampons.
6. **Idées** : 6 scènes peintes horizontales (Maroc, mer Rouge, Polynésie, Pays basque, Portugal, Bali).

**Voyage ouvert** : journal illustré, pas un formulaire. Bandeau, onglets Itinéraire · Sac · Carnet. Étapes en grandes cartes 4:3 reliées par une ligne qui se dessine ; date, notes et budget en feuilles ; poignée pour réordonner (les flèches restent en alternative accessible) ; sac en médaillons qui se « rangent ». Le doublon est refusé (« Déjà dans ce voyage »).

**Carnet** (voyage passé) : pages aimantées qui se feuillettent : carte du trajet, une page par étape (photo, notes, tampon), « Ce que j'ai gardé ». Bouton rond Partager (§ 7.12).

**Conflit de synchronisation** (§ 3.12 du cahier) : un voyage modifié hors ligne sur deux appareils ne perd rien. **La dernière modification gagne**, l'autre version va dans « Historique du voyage » (feuille, 5 versions gardées, « Reprendre cette version »). Au retour du réseau : toast « Voyage mis à jour depuis ton autre appareil · Voir ». La règle elle-même est dans `trip-model.js` : c'est une demande au moteur (§ 9.3) ; le lot G n'affiche que le toast et la feuille.

- **Écran Voyages. Chargement** : squelettes de carte. **Vide** : scène `vide-voyages` plein cadre, « Où veux-tu aller *un jour* ? », « Enregistre un spot avec le cœur pour commencer », 3 spots proposés, « Nouveau voyage » en bouton secondaire. **Hors ligne** : « Mode avion · tout ton voyage est là », Poulpy endormi. **Erreur** : Poulpy prudent, « Ton carnet n'a pas pu s'ouvrir. Rien n'est perdu. », « Réessayer » et « Récupérer une copie ».
- **Voyage ouvert. Chargement** : bandeau tout de suite (photo de la carte d'origine), 3 squelettes d'étape 4:3. **Vide** (aucune étape) : scène peinte, « Ajoute ta première étape », 3 spots enregistrés proposés. **Hors ligne** : tout se modifie, pastille « Modifs gardées ici · envoi au retour du réseau ». **Erreur d'enregistrement** : l'étape reste à l'écran avec « Pas enregistré · Réessayer », rien n'est effacé.
- **Carnet. Chargement** : couverture puis pages en fondu. **Vide** (voyage passé sans note ni photo) : page unique « Ce voyage n'a pas encore de souvenirs » + « Ajouter une photo ». **Hors ligne** : lisible en entier s'il a été téléchargé, sinon les pages sans photo affichent la scène peinte de l'étape. **Erreur** : la page fautive est sautée, les autres se feuillettent.
- **Critères** : 1, 4, 5, 6★, 11★, 12, 13★, 15, 27, 32★.

### 7.9 Profil et réglages (§ 3.8)

1. **Héros passeport, « Mon profil public »** (46 svh, zone d'immersion) : passeport peint ouvert, Poulpy (personnage choisi) posé à côté, prénom en Fraunces, médaillon de sport et niveau (touchable), 3 pastilles pays · spots · sports. Sous le prénom, **seulement s'ils sont réels** : badge « Membre fondateur » (`OBUI.founderBadge`), titre « Gardien du spot · Uluwatu ». Lien « Voir comme les autres me voient ».
2. **Tampons** : bande horizontale ; un tampon = un spot, le toucher ouvre le spot. Vide : emplacements fantômes peints, « Ton premier tampon t'attend » + 3 spots.
3. **Mes récits et mes « Merci »** : rangée de mes récits (y compris ceux gardés en « Moi seul », avec un cadenas) et, si le service est ouvert, pastille « 12 Merci reçus ». Jamais « 0 Merci » : sans Merci, la pastille n'existe pas.
4. **Mes spots** : rangée de cartes `--portrait`, onglets Favoris / Visités.
5. **Mes leçons** : rangée des leçons commencées.
6. **Jouer** : les 3 tuiles peintes actuelles, gardées.
7. **Carte du monde** en terres peintes, pays visités colorés.
8. **Réglages, Hors ligne, Aide** : 3 lignes à médaillon 36 px (plus d'icônes au trait).

**Réglages** : page pleine rattachée au Profil (plus une modale). Cartes à médaillon : Mon profil, Langue (3 grandes tuiles), Unités (interrupteurs avec exemple « 1,5 m / 5 ft »), Apparence (Jour / Auto / Nuit), Réduire les animations, **Confidentialité** (« Qui voit mes récits par défaut » : Public / Ma tribu / Moi seul, valeur de départ « Moi seul » tant que les services sont fermés ; le choix reste montré à chaque récit, critère 26), Hors ligne, **Mon compte**, Aide (dans l'app, « Réponse sous 48 h »), Règles, Auteurs masqués. En bas, zone repliée « Zone sensible » : Réinitialiser, Supprimer mon compte, double confirmation. Plus d'emoji.

**Mon compte** : connexion par code e-mail (existant) ; **« Exporter mes données »** : un fichier JSON de tout ce que l'app garde (profil, favoris, voyages, récits, leçons), fabriqué sur le téléphone et remis par la feuille de partage, disponible même sans compte ; se déconnecter. **« Continuer avec Apple »** : prévu, mais il demande un plugin natif, donc **une version App Store** (AGENTS.md : jamais par mise à jour directe) ; le bouton n'est pas affiché avant.

- **Profil. Chargement** : squelette du héros dès la première image ; le contenu n'est jamais en opacité 0 en attente d'animation. **Vide** : passeport vierge. **Hors ligne** : « Profil sur ton téléphone ». **Erreur de compte** : dernier rendu gardé + pastille « Pas de réseau, ça repart au retour ».
- **Réglages. Chargement** : aucun (tout est local, premier rendu complet). **Vide** : sans objet. **Hors ligne** : tout marche sauf Mon compte et Aide, grisés avec « Disponible avec du réseau ». **Erreur** (code e-mail refusé, export impossible) : phrase sous le champ concerné, jamais une fenêtre, le reste de la page reste utilisable.
- **Critères** : 1, 4, 5, 11★, 12, 15, 21, 26, 27, 30.

### 7.10 Onboarding (§ 3.9) : 4 écrans, tous passables, moins de 60 s

« Passer » visible en haut à droite de chaque écran : pastille sur verre 66 % (sable, 5,5:1), cible 44 px. Glisser pour avancer. Zone d'immersion, texte dans le plateau du voile.

1. **Bienvenue** : scène peinte plein cadre en 3 calques (ciel, mer, vague proche) qui bougent en parallaxe, Poulpy `salut` posé dessus. « L'océan *t'appelle*. » en Fraunces. Bouton principal « Commencer ».
2. **Tes sports** : 9 médaillons `--xl`, choix multiple, compteur « 3 choisis ». Aucun choix = tous.
3. **Ton niveau** : une rangée par sport choisi, 3 crans à médaillon (3 cartes si un seul sport). Aucun choix = intermédiaire.
4. **Trois spots pour toi** : 3 cartes `--portrait` selon sport et niveau, cœur pour enregistrer, pastille « Près de moi » avec « Pour te montrer les vagues à côté » avant la demande du système. Bouton « Voir mon accueil ».

Pas de compte, pas de prix, pas d'emoji, plus de toast bloquant. Membres existants : rien (`isOnboarded()`), un seul écran « Quoi de neuf » passable.

- **Chargement** : dominante de la scène puis fondu. **Vide** : l'écran 4 a toujours 3 spots (repli sur la liste fixe). **Hors ligne** : tout est embarqué ; « Près de moi » masqué. **Erreur de localisation** : la pastille se désactive avec une phrase, on continue.
- **Critères** : 1, 4, 20★, 27, 28, 33.

### 7.11 Hors ligne (§ 3.12) : Réglages > Hors ligne

- **Tête** : sac étanche peint qui se remplit (`scaleY` selon la place réellement prise, « environ 84 Mo »).
- **Voyages** puis **Favoris** puis **Leçons** : lignes à vignette avec taille et date (« Fiche du 12 déc., 8 h »), « Retirer ». En bas : « Tout retirer » (confirmation).
- **Ce qui est téléchargé d'office** (critère 13★, P7), par `cache-spot.js` (lot 0b, avec `sw.js`) : au **cœur** (`ocean:fav`), la fiche, ses photos en pleine qualité et la story partielle ; à l'**ajout dans un voyage daté** (`ocean:voyage`), la même chose pour chaque étape (`cache-trip.js`, lot G, s'appuie dessus) ; à l'**ouverture d'une leçon**, toutes ses étapes. En Wi-Fi tout de suite ; en données mobiles, au repos, avec un plafond réglable (« environ 150 Mo », qualité jamais réduite : on limite le nombre de spots, pas les images). Test `mode-avion.test.mjs` : un favori, un voyage daté et une leçon commencée s'ouvrent en entier, réseau coupé.
- **Envois en attente** : la file locale (§ 9.3) avec « Réessayer » et « Retirer ».
- N'affiche que ce qui est mesuré. **Chargement** : squelettes de ligne. **Vide** : « Rien n'est encore gardé · enregistre un spot avec le cœur ». **Hors ligne** : l'écran marche en entier, « Retirer » compris. **Erreur de mesure** : la jauge disparaît, la liste reste.
- **Critères** : 13★, 14★ (après fusion de la branche tribu), 15.

### 7.12 Partage (§ 3.11)

Module unique **nouveau** `share-card.js` (il n'existe pas aujourd'hui : le partage est éparpillé dans `polish.js`, `badges.js` et `cultures.js`, que le lot I vide de leur code de partage en accord avec leurs propriétaires) : `OceanShare.spot()`, `.story()`, `.carnet()`, `.passeport()`, `.pays()`, `.invitation()`. Feuille du bas à 3 vignettes peintes : **Envoyer le lien**, **Image pour ta story**, **Copier**.

- **Texte** : nom, une phrase, lien `https://oceanbuddy.app/spot/<id>/`. Prénom seul, jamais de coordonnées.
- **Image** 1080 x 1920 (canvas, images embarquées seulement) : visuel plein cadre, nom Fraunces, une phrase, Poulpy petit en coin, « Scène illustrée » si besoin.
- **Page publique** (`scripts/build-seo.cjs`) : même direction (Fraunces, sable, médaillons), image d'aperçu 1200 x 630 par spot, bloc « Ouvrir dans l'app ».
- **Ouverture directe dans l'app** (liens universels iOS, App Links Android) : elle demande des fichiers `.well-known` sur le site **et un réglage natif** (domaines associés, filtres d'intention), absents du dépôt. C'est donc **une version App Store et Google Play**, jamais une mise à jour directe. En attendant, le lien ouvre la page publique, qui propose « Ouvrir dans l'app ».
- **Spot secret** : pas de lien public, seulement « Partager à ma tribu ».
- **Chargement** : la feuille s'ouvre tout de suite, la vignette d'image a son squelette. **Vide** : sans objet. **Hors ligne** : lien et copie marchent, image aussi. **Erreur** (partage de fichier indisponible) : téléchargement de l'image. Le carnet public dépend du serveur : tant qu'il n'existe pas, le bouton « Lien » du carnet n'est pas montré.
- **Critères** : 6★, 32★ ; 25★ après fusion de la branche tribu.

### 7.13 Page pays plein écran (`cultures.js`)

On y arrive depuis la vue Pays, le lieu cliquable de la fiche, « Le coin », « La vie là-bas » de l'accueil et le bandeau « Le pays en entier ». VIS-LE-AVANT ne change pas son contenu ; **elle est rhabillée** pour ne pas rester le seul écran dans l'ancien style (lot B).

1. **Héros** `.ob-hero--fiche` (52 svh) : photo du pays ou scène peinte de sa zone, retour et partage ronds, kicker continent, nom du pays en Fraunces, le **bonjour local** en grand italique doré (« *Selamat pagi* »), 3 pastilles sur photo : spots, sports, meilleure saison (« normale »).
2. **La vie là-bas** : rangée de scènes de culture peintes (bonjour et merci, plat, bon geste, fête avec son mois), mention « Scène illustrée ».
3. **Les spots du pays** : rangée de cartes `--portrait`, puis « Tout voir » (Explorer filtré).
4. **Quand partir** : frise des 12 mois par sport pratiqué dans le pays.
5. **Pratique** : pastilles à médaillon (monnaie, langue, prise, décalage horaire, coût), sources derrière (i).
6. **Tampon** : « Tu y es allé ? » pose le tampon du pays (ou le montre, doré, s'il est acquis).

- **Chargement** : héros en couleur dominante puis fondu, squelettes de rangée. **Vide** (pays sans scène de culture) : le grand mot local en Fraunces sur fond `--ob-carte-2`, jamais l'épingle grise ; une section sans donnée disparaît. **Hors ligne** : textes embarqués ; images en cache, sinon scène peinte du sport ; pilule. **Erreur** (pays introuvable, lien cassé) : état d'erreur avec « Voir tous les pays ».
- **Critères** : 1, 6★, 12, 13★, 15, 27, 28.

### 7.14 Chat de Poulpy (`poulpy.js`, lot 0b)

Ouvert par le bouton Poulpy de la barre sur 5 onglets et par la phrase de l'accueil. Il devient une **feuille pleine** `.ob-feuille` (plus une fenêtre à part), dans la même direction.

- **Tête** : Poulpy 56 px (personnage choisi), « Poulpy » en Fraunces, une ligne honnête (« Je réponds avec ce que l'app sait »), fermer. Pas de pastille « en ligne ».
- **Corps** : bulles sable (Poulpy) et `--ob-carte-2` (moi), 17 px. Une réponse peut porter **une carte de spot `--mini` ou une carte de leçon** touchable, et sa source quand elle cite des conditions. Avant le premier message : 4 questions en pastilles à médaillon, liées à l'écran d'où l'on vient (« Où partir en décembre ? », « C'est quoi une gauche ? »).
- **Pied** : champ 48 px, envoyer en bouton rond. Le clavier pousse la feuille, pas la page.
- **Chargement** : trois points qui respirent dans une bulle, Poulpy `reflechit`. **Vide** : les 4 questions. **Hors ligne** : il répond avec le savoir embarqué (`poulpy-knowledge.js`), bandeau interne « Hors ligne · réponses de base » ; ce qui demande le réseau le dit. **Erreur** : bulle « Je n'ai pas réussi à répondre. » + « Réessayer », le message tapé n'est pas perdu.
- Poulpy IA payant reste mis de côté (décision du 6 déc.) : rien ici ne l'annonce.
- **Critères** : 4, 12, 13★, 15, 27.

---

## 8. Barre d'onglets iOS : décision

**Barre web peinte, sur toutes les plateformes.** La barre native en verre (`OceanGlass`) est désactivée par défaut et gardée en repli.

Pourquoi :
1. **Identité.** La barre native affiche des SF Symbols au trait, exactement ce que Thomas refuse, et le verre d'iOS 26 est le même dans toutes les apps. Nos 5 médaillons peints sont notre signature.
2. **Une seule barre à soigner.** Android et le site n'ont que la barre web ; deux barres, ce sont deux fois les tests.
3. **Mises à jour directes.** Mettre des médaillons peints dans la barre native demande du Swift, donc une version App Store. La barre web se met à jour sans passer par la revue.
4. **Batterie et stabilité.** `native-glass.js` interroge la page toutes les 500 ms et recopie la position de la barre web.
5. **Pas de risque App Store** dans un sens comme dans l'autre.

Ce qu'on perd, dit honnêtement : la réfraction réelle du verre et le rendu hors du fil JavaScript. On garde l'option `?glass=on` et `OceanGlass.swift` n'est pas retiré.

**Dessin de la barre** (`.ob-onglets`, fichier `ui-tabbar.css`) : pilule flottante `--ob-nuit-2` à 94 % d'opacité (pas de flou ; opaque avec « réduire la transparence »), classe `.ob-immersion`, rayon plein, hauteur 64 px, marges 12 px, à `12px + env(safe-area-inset-bottom)` du bas. 5 colonnes : médaillon **28 px** + libellé 12 px sable à 70 % (6,2:1 sur nuit-2, calculé). Onglet actif : médaillon **44 px** qui dépasse de 8 px vers le haut, anneau `--ob-corail` (3,6:1), libellé sable plein en gras (déplacement en `--ob-pop`, 260 ms). `PICTOS.md` annonce 28 et 34 px : la taille active passe à 44 px (table du § 10.2, question 8 du § 13). Cible : toute la colonne, 64 px de haut. Sous la barre, le fond de page est plein jusqu'au haut de la barre puis s'estompe sur 24 px (lot Ambiance : les cartes du rail et leurs pastilles ne paraissent jamais coupées entre la barre et Poulpy). Poulpy est dans la rangée de la barre, à droite (§ 6.1). Elle se rentre au défilement vers le bas (existant) et disparaît sur la fiche, la story, la recherche et l'onboarding.

**Rien ne change dans la barre après la levée du rideau** (AGENTS.md) : les 10 chemins d'image (5 onglets, repos et actif) sont écrits en dur dans `index.html` par `scripts/build-pictos.mjs`, vers le fichier commandé s'il existe, sinon vers l'image provisoire de la maquette (cabane, globe, table, sac, casquette). Pas de `onerror`, pas de résolution à l'exécution, images préchargées, hauteur fixe.

---

## 9. Plan de réalisation en lots

### 9.1 Règles de travail en parallèle

**Fichiers partagés, et comment ne pas s'y croiser :**

| Fichier | Règle |
|---|---|
| `index.html` | Le lot 0a pose toutes les balises `<link>` et `<script>` des nouveaux fichiers (y compris ceux, vides, des lots suivants) et encadre chaque écran par `<!-- lot:X début -->` … `<!-- lot:X fin -->`. Ensuite, un lot ne modifie que l'intérieur de son bloc. Le `<head>` et la liste des scripts appartiennent à l'intégrateur. |
| `app.js` | **Personne ne le modifie en vague 1.** Avant la vague 1, le lot 0a en sort, sans changer leur comportement, les fonctions de fiche vers `fiche-app.js` (`detailShowPage`, `showDetailCat`, rendu de `#detail` ; propriétaire ensuite : lot D) et les fonctions d'onboarding et de réglages vers `onboarding.js` (`onbNext`, `showStep`, `pickSport`, `pickLevel`, `finishOnb` ; propriétaire ensuite : lot H). Il y ajoute les événements `ocean:fav`, `ocean:fiche`, `ocean:voyage`, `ocean:tampon` et expose `OceanApp.favs()`, `OceanApp.toggleFav(id)`, `OceanApp.openSpot(id)`. Les lots écoutent ces événements. (La version 1 laissait D et H écrire tous deux dans `app.js` : contraire à la règle « une seule session par fichier ».) |
| `activity-theme.css`, `ob-kit.css`, `ob-kit.js`, `ob-type.css`, `poulpy.js` | Lots 0a et 0b seulement. Un besoin de jeton ou de composant = une demande à l'intégrateur, pas une copie locale. |
| `sw.js`, `scripts/version-assets.py`, `scripts/build-pictos.mjs` | Intégrateur. Chaque lot livre la liste de ses fichiers à mettre en cache. |
| Langues | Les fichiers `locales/en.js` et `locales/es.js` sont **générés** par `scripts/i18n-build.cjs` : on ne les modifie jamais à la main. Chaque lot livre ses chaînes dans un fichier à son nom, au format des sources de ce script (`locales/source/lot-<X>.json` et ses traductions anglaise et espagnole dans `locales/translations/`, à caler sur le format réel par le lot 0a). L'intégrateur lance le script, qui fusionne ; le lot 0a lui ajoute un contrôle : toute chaîne française d'un lot a ses deux traductions, tout titre balisé `*…*` garde un seul groupe. |
| `ui-nav.css`, `ui-listes.css` | Découpés au lot 0a : `ui-tabbar.css` (barre, lot 0b), `ui-profil.css` (lot H), `ui-voyages.css` (lot G), le reste de `ui-listes.css` (lot B). |
| `polish.js` | Lot 0b en retire le hors ligne (vers `OBKit.reseau`) ; le lot I en retire le partage. |
| Fichiers du moteur (§ 9.2) et branche tribu (`/Users/brebionthomas/Projects/Ocean-Buddy-tribu`) | Lecture seule pour tous les lots. |

**Règles de démarrage (AGENTS.md), valables pour tous les lots :** l'accueil n'a qu'un propriétaire (`home-feed.js`) ; aucun module ne s'insère dans `#home` ni dans la barre d'onglets après la levée du rideau, ni ne les réordonne, ni ne change une hauteur ; toute nouvelle étape de démarrage passe par `OceanBoot.ready()` ; toute zone remplie plus tard a sa hauteur réservée ; aucun lot ne charge de code ou de réseau au démarrage pour un écran qui n'est pas l'accueil ; `npm run check:boot` avec le chargeur natif et un processeur ralenti avant toute publication. `python3 scripts/version-assets.py` après la dernière modification. Aucun commit, push ni publication sans l'accord de Thomas ; rien qui demande un plugin ou un réglage natif ne part en mise à jour directe.

**Vérification à l'écran, pour chaque lot :** captures 390 et 430 px par le banc `docs/maquettes/_h.html`, en normal, `rm=1`, `new=1`, hors ligne, texte agrandi, et une largeur de 820 px (§ 11) ; puis un vrai Chrome (les transitions n'avancent pas en mode sans écran) ; puis un iPhone et un Android avant publication. Un agent de contrôle regarde les captures avant qu'on les montre à Thomas.

### 9.2 Qui possède quoi : INTERFACE et MOTEUR

`VIS-LE-AVANT.md` § 10 prime : **une seule session écrit dans un fichier donné**. La version 1 donnait aux lots E, F et G des fichiers du moteur : c'est corrigé.

- **Au moteur (lecture seule pour ce chantier)** : `trips.js`, `trip-model.js`, `trip-sharing.js`, `vis-le-avant-model.js`, `attente-model.js`, `private-spots.js`, `spot-data-model.js`, `spot-guide-model.js`, `spot-retours*`, `session-retour*`, `community*` (donc `community.css`), `pepites-model.js`, `tribu-voyage-model.js`, `server/ob-api/**`.
- **À l'interface** : tout le rendu. Quand un écran vit aujourd'hui dans un fichier du moteur (Voyages dans `trips.js`), le lot écrit son rendu dans **un nouveau fichier** qui n'appelle que des fonctions publiques.
- **Modèles nés de ce chantier, sans logique de serveur** : `search-model.js`, `wish-model.js`, `home-layout-model.js`, `ocean-map-model.js`, `lecons-model.js`. Ils restent à l'interface, à condition que Thomas l'acte (question 1 du § 13) ; sinon ils passent au moteur avec le même contrat.

### 9.3 Contrat avec le moteur, bouchon local et file d'envoi

Le lot 0a écrit ce contrat dans `docs/interface/CONTRAT-MOTEUR.md` (signatures, exemples, cas d'erreur) ; la session moteur le valide avant la vague 1. Demandes :

| # | Demande au moteur | Pour le lot | En attendant |
|---|---|---|---|
| M1 | `VisLeAvantModel.chapitres(spot)`, `.apercu(spot)` (3 images, nombre d'étapes, vues sur place), `.promesses(spot)` ; `AttenteModel.pastilles(spot)`, `.ligneDuMoment(voyage)` | D, E, A | fonctions déjà présentes : lecture seule |
| M2 | Voyages : `OceanTrips.list()`, `.get(id)`, `.create()`, `.addStep()`, `.reorder()`, `.setDates()`, `.addNote()` (« Ajouter ce conseil à mon voyage »), événement `ocean:voyage` ; retrait de l'injection `.home-trip-link` ; modèle version 2 avec lecture tolérante de la version 1 ; règle de conflit « la dernière modification gagne, l'autre va dans l'historique » | G, A, D | `voyages-ecran.js` n'utilise que ce qui existe ; l'historique est masqué |
| M3 | Récits : `OceanRecits.etat()` (`ferme`, `ouvert`), `.garder(recit)` (local, « Moi seul »), `.envoyer(recit)`, `.liste(spot)`, `.signaler(id, motif)`, `.masquer(auteur)` | F, D, H | **bouchon local** `raconter-local.js` (lot F) : `etat()` renvoie `ferme`, `garder()` écrit dans `localStorage ob_recits_v1`, le reste ne fait rien et le dit |
| M4 | Route du Worker : verdicts de tous les spots, recalculés chaque heure, servis en cache | B, C, A | règle des 24 spots visibles (§ 7.2) |
| M5 | Pépites publiques près d'un point (sans coordonnées de secret), « Merci » reçus, Gardien du spot, membre fondateur | A, D, F, H | blocs absents |
| M6 | Habillage de `community.css`, `spot-retours.css`, `session-retour.css` avec les jetons `--ob-*` | F | l'interface fournit les jetons ; le moteur applique |

**File d'envoi locale** `OBKit.envois` (lot 0b) : `ajouter({type, corps})` écrit dans `localStorage ob_envois_v1` ; au retour du réseau (`online`) elle rappelle le traitement enregistré par `OBKit.envois.traiter(type, fn)`, avec reprise espacée et bouton « Réessayer » (§ 7.11). Sur la branche interface, **aucun traitement n'est enregistré** pour les récits : ils restent en « Moi seul ». C'est le moteur qui branchera `traiter('recit', …)`.

**Conséquence dite clairement** : les critères **14★** (envoi d'un récit écrit hors ligne), **23**, **24** et **25★** ne peuvent pas être validés sur la branche interface seule. Ils se valident **après la fusion de la branche tribu** et l'ouverture des retours par Thomas. D'ici là, l'interface prouve seulement que rien n'est perdu (récit gardé, file visible) et que rien de faux n'est montré.

### 9.4 Les lots

**Lot V : commande des visuels** (en parallèle de tout). Ordre par écran et minimum livrable par lot au § 10.3. Un lot ne sort pas tant que son minimum n'est pas livré : sinon l'écran part avec des replis et Thomas jugera que ce n'est « pas mieux ».

**Lot 0a : fondations statiques** (un développeur, avant tout le reste, 2 à 3 jours).
- Contenu : jetons `--ob-*` jour et nuit, classe `.ob-immersion`, alias `--t-*`, fin du voile par sport, `--ob-sport-nuit` ; polices locales, six feuilles Barlow ; `ob-type.css` (`--ob-u`, plafonds) ; composants **statiques** du kit : héros, voile, houle, médaillon, carte image, rangée, pastille, bouton, squelette, état vide, état d'erreur, jauge, chiffre et source, mention, glyphes ; versions minimales de `OBKit.feuille` et `OBKit.toast` (sans geste), pour que la vague 1 puisse les appeler ; `OBKit.titre` ; `scripts/build-pictos.mjs` et `ob-pictos.json` ; marqueurs et balises d'`index.html` ; événements d'`app.js` et sortie de `fiche-app.js` et `onboarding.js` ; retrait des `backwards` de `motion.css`, de `#actAmb` dans `activity-theme.js` ; découpe de `ui-nav.css` et `ui-listes.css` ; `CONTRAT-MOTEUR.md`.
- Fichiers possédés : `activity-theme.css`, `activity-theme.js`, `design.css`, `ob-type.css`, `ob-kit.css`, `ob-kit.js`, `ob-pictos.json`, `motion.css`, `motion.js`, `app.js`, `assets/fonts/`, `index.html` (tête et marqueurs), et, pour Barlow seulement : `adventure.css`, `app-shell.css`, `badges.css`, `i18n.css`, `ocean-hub.css`, `app-update.css`.
- Tests : adapter `cream-tokens.test.js` (préfixe `--ob-`, bloc sombre), `activity-palette.test.mjs`, `activity-theme-reduce.test.js`, `boot-polices-web.test.js`, `lisibilite-petits-textes.test.js`, `motion-v2.test.js`. Nouveaux : `ob-palette.test.mjs` (jour, nuit, immersion), `photo-contraste.test.mjs` (boîte réelle du texte), `typo-rem.test.js` (liste blanche), `ob-kit.test.js` (les 4 états sans « undefined », « NaN », « [object »), `cibles-44.test.js`, `source-partout.test.js`, `ob-pictos.test.js`, `glyphes-fermes.test.js`, `titres-trois-langues.test.js`, `contenu-visible-sans-animation.test.js`.
- Risques de démarrage : les polices touchent le premier affichage (2 préchargements au plus) ; la sortie de fonctions d'`app.js` ne change aucun ordre d'appel ; `check:boot` obligatoire.
- Critères : 3, 16★ (socle), 27, 28, 29, 30 (socle).
- À l'écran : les 5 onglets inchangés dans leur contenu mais avec les nouvelles polices et le fond sable chaud ; la page `docs/maquettes/kit.html` montre chaque composant en jour, en nuit, en immersion et en texte agrandi.

**Lot 0b : fondations vivantes** (un second développeur, **en parallèle de la vague 1**).
- Contenu : calque `#obCouches` et empilement ; barre d'onglets peinte, verre natif coupé par défaut ; feuille à geste, piège de focus, recul ; toasts complets ; `OBKit.reseau` (pilule hors ligne, manifeste d'images) ; `OBKit.envois` ; `cache-spot.js` et `sw.js` ; `OceanPoulpy.react` avec ses replis CSS, chat de Poulpy (§ 7.14), retrait de la pastille verte.
- Fichiers possédés : `ui-tabbar.css`, `app-shell.js`, `app-shell.css` (hors Barlow), `native-glass.js`, `poulpy.js`, `poulpy-adulte.css`, `poulpy-assistant.js` (habillage), `polish.js` (hors ligne), `sw.js`, nouveau `cache-spot.js`.
- Tests : `native-glass-model.test.js`, `interface-v2-nav-profil.test.js`, `sw-cache.test.mjs`, `back-overlays.test.js`. Nouveaux : `mode-avion.test.mjs`, `poulpy-react.test.js` (5 gestes réagissent sans aucun clip ; aucun double Poulpy), `envois.test.js`.
- Risques de démarrage : la barre d'onglets est écrite en dur et ne change pas de hauteur ; `cache-spot.js` ne fait rien avant `ocean:home-ready` ; `check:boot` obligatoire.
- Critères : 4, 13★, 15, 27.

**Vague 1 (en parallèle, après le lot 0a)**

**Lot A : Accueil.**
- Fichiers : `home-feed.js`, `home-feed.css`, `ui-accueil.css`, `home-layout-model.js` (règles des envies), `ocean-home.js`, nouveaux `home-sections.js` (fonctions de section pures) et `home-semaine.js` (données seulement, aucun accès au DOM). Retirer le code mort de l'ancien fil, le Carnet du mois et le tour du monde de l'accueil.
- Tests : `accueil-v2.test.js`, `home-hero-sport.test.js`, `home-ambient-lcp.test.js`, `accueil-pastille-saison.test.js`, `accueil-raccourcis-texte.test.js`, `illustration-sans-ia.test.js` (les scènes peintes entrent par un champ explicite `kind:'scene'` avec mention obligatoire), `favori-immediat.test.js`, `mot-du-jour-*.test.js`. Nouveaux : `home-sections.test.js` (seuil 3 photos de 14 jours, minimum de 4 blocs, plafond de 11, règles des envies sur les 12 mois), `accueil-stable.test.js` (après `ocean:home-ready`, aucune hauteur de bloc ne change et aucun bloc n'est retiré, y compris après un rafraîchissement, une image en échec et un passage hors ligne).
- Règles écrites pour ce lot : décision synchrone par le manifeste `ob_images_cache_v1` ; jamais de retrait après le rideau ; budget de chargement du § 7.1 ; l'injection `.home-trip-link` est retirée par le moteur (M2).
- Critères : 1, 2, 4, 5, 6★, 7★, 11★, 12, 16★.
- À l'écran : accueil entier en fenêtre haute, existant, nouveau, hors ligne au démarrage, hors ligne en cours de session, sport rare, voyage daté ; mesure des 45 % de photo libre ; `check:boot` vert à processeur ralenti 4 fois.

**Lot B : Explorer (Spots, Pays), page pays et Recherche.**
- Fichiers : `explore-list.js`, `ocean-explore.css`, `ui-listes.css`, `cultures.js`, `cultures.css`, `cultures-boot.js`, `navigation.js`, nouveaux `search.js`, `search.css`, `search-model.js`, `data/search-aliases.json`.
- Tests : `explore-list.test.js`, `explore.test.js`, `explore-selection.test.js`, `search-country.test.js`, `onglet-pays.test.js`, `cultures-*.test.js`, `navigation-filter.test.js`. Nouveau : `search-model.test.js` (10 requêtes du critère 31 en 3 langues, mode avion).
- Risques : `chooseSport()` et `resetAll()` appellent `renderHome` : garder ce passage ; index construit au repos, jamais au démarrage ; verdicts limités à 24 spots tant que M4 n'existe pas.
- Critères : 1, 11★, 12, 13★, 16★, 31.
- À l'écran : vues Spots (chargement compris) et Pays (erreur comprise), page pays d'Indonésie et d'un pays sans scène, recherche avant frappe, avec faute, sans résultat, hors ligne.

**Lot D : Fiche spot.**
- Fichiers : `fiche.css`, `fiches-organisation.css`, `fiche-app.js` (sorti d'`app.js` par le lot 0a), `spot-*.js` et `spot-*.css` **sauf ceux du moteur** (`spot-retours*`, `spot-data-model.js`, `spot-guide-model.js`), `replis.js`, `replis.css` (retrait), `field-guide.js`, nouveau `fiche-parcours.js` (héros compact, onglets des détails, barre basse), bloc `#detail` d'`index.html`.
- Tests : `fiche-v2*.test.js`, `fiche-doublons.test.js`, `fiche-moins-de-texte.test.js`, `fiche-scene-conditions.test.js`, `fiche-ordinateur.test.js`, `conditions-*.test.js`, `danger-gauge.test.js`, `danger-icons.test.js`, `replis.test.js`, `spot-*.test.js`, `meteo-*.test.js`, `securite-appel-*.test.js`. Nouveau : `fiche-etats-service.test.js` (retours fermés : aucune bande, aucune invitation, aucun « 0 »).
- Risques : 30 modules visent les conteneurs des pages : première étape, toutes les sections visibles avec les anciens identifiants conservés ; suppression de `showDetailCat` seulement quand les tests passent. La fiche ne touche jamais `#home`.
- Critères : 1, 2, 4, 5, 6★, 8, 12, 13★, 16★, 17, 19.
- À l'écran : Uluwatu (expert, danger 3), un spot de baignade débutant, un spot sans photo, une fiche non relue, hors ligne, conditions en erreur ; fenêtre haute pour le parcours entier.

**Lot E : Story.**
- Fichiers : `vis-le-avant.js`, `vis-le-avant.css`, rendu de `spot-voyage.js`. Les modèles `vis-le-avant-model.js` et `attente-model.js` sont **lus, pas modifiés** (M1).
- Tests : `vis-le-avant-model.test.js` et `attente-model.test.js` restent verts sans y toucher, `spot-voyage-pause.test.js`. Nouveau : `vis-le-avant-replis.test.js` (chaque chapitre a une image, chaîne de repli, aucun demi-écran vide, premier écran sans attente de données).
- Risques : données chargées à l'ouverture seulement. Le bouton de la fiche appartient au lot D, qui affiche ce que renvoie `VisLeAvantModel.apercu(spot)`.
- Critères : 2, 4, 6★, 16★, 28, 29, 30.
- À l'écran : chaque chapitre d'Uluwatu et d'un spot pauvre en données, écran de fin avec et sans 360°, pause sur une vue 360°, `rm=1`, réseau d'images coupé.

**Lot F : Tribu et Apprendre.**
- Fichiers : `tribu-screen.js`, `tribu-screen.css`, `ui-tribu.js`, `ui-tribu.css`, `lecons-model.js` (sous réserve de la question 1), rendu de `passport.js` (F possède le rendu, H l'appelle), nouveaux `lecons-progression.js`, `raconter.js` (les 3 gestes, affichage seulement) et `raconter-local.js` (bouchon M3). `community.css` est au moteur (M6).
- Tests : `ui-tribu.test.js`, `lecons-model.test.js`, `parle-nous.test.js`, `textes-regles.test.js`. Nouveaux : `tribu-etats.test.js` (services fermés : aucun faux contenu, aucun « 0 », aucune promesse « bientôt »), `signaler-2-touches.test.js`.
- Risques : les services sont fermés par défaut : l'écran doit être beau sans aucun membre. Aucune requête avant la première ouverture de l'onglet. Texte de membre toujours en `textContent`. Jamais de coordonnées exactes d'un secret.
- Critères : 1, 11★, 18★, 26 ; 14★, 23, 24, 25★ préparés, validés après fusion (§ 9.3).
- À l'écran : Tribu services fermés, tribu de voyage locale, leçon jouée de bout en bout puis rejouée en mode avion, feuille « Garder un souvenir » (3 gestes chronométrés), feuille de signalement (sur données de démonstration du banc), hors ligne, fil en erreur.

**Lot G : Voyages.**
- Fichiers : `trips.css`, `ui-voyages.css`, nouveaux `voyages-ecran.js` (tout le rendu de l'onglet, du voyage ouvert et de l'historique), `wish-model.js`, `cache-trip.js` (s'appuie sur `cache-spot.js`), `carnet.js`. `trips.js`, `trip-model.js` et `trip-sharing.js` sont au moteur (M2), sauf décision contraire de Thomas (question 1).
- Tests : `trip-model.test.js` reste vert sans y toucher, `voyages-v2.test.js`, `voyages-titre-retour.test.js`, `voyage-icone-niveau.test.js`. Nouveaux : `wish-model.test.js`, `voyages-etats.test.js` (4 états de l'écran, du voyage ouvert et du carnet).
- Risques : ne jamais perdre un voyage existant ; les envies vivent dans une nouvelle clé `oceanbuddy_wishlist_v1` qui référence les favoris sans changer leur forme ; rien au démarrage ; cache des photos limité en nombre de spots, jamais en qualité.
- Critères : 1, 5, 11★, 13★, 15.
- À l'écran : vide, un voyage à J-12, voyage ouvert (vide et rempli), voyage passé en carnet, hors ligne, erreur de chargement.

**Lot H : Profil, Réglages, Onboarding, écran Hors ligne.**
- Fichiers : `ui-nav.js`, `ui-profil.css`, `organisation.css`, `badges.js`, `badges.css` (hors Barlow), `privacy.js`, `nouveautes.js`, `account-sync.js` (habillage seulement), `onboarding.js` (sorti d'`app.js` par le lot 0a), nouveaux `reglages.js`, `hors-ligne.js`, `export-donnees.js`, `onboarding.css` ; blocs `#onb`, `#profile`, `#settingsModal` d'`index.html`.
- Tests : `organisation.test.js`, `interface-motion.test.js`, `motion-interactions.test.js`, `navigation-scroll.test.js`, `lot0-corrections.test.js`, `prenom-defaut-langue.test.js`, `app-onb-open.test.js`, `app-reset-progress.test.js`, `progression.test.js`, `sport-level-prefs.test.mjs`, `modale-zone-sure.test.js`, `account-sync-model.test.js`. Nouveaux : `onboarding-passable.test.js`, `export-donnees.test.js`.
- Risques : `ui-nav.js` se désactive si ses identifiants manquent : les garder. `finishOnb()` enregistre les favoris avant de rendre la main et n'écrit rien dans `#home` lui-même. Dédoublonner l'identifiant `setMineTitle`. Sport multiple et niveau par sport : migration des préférences testée. « Continuer avec Apple » : pas dans ce lot (version App Store).
- Critères : 1, 4, 11★, 20★, 21, 26, 27, 28, 33.
- À l'écran : profil vide et rempli (avec et sans `rm=1` : jamais vide), réglages (hors ligne compris), 4 écrans d'onboarding en `new=1`, « Passer » à chaque écran, membre existant après mise à jour.

**Vague 2 (après la vague 1)**

**Lot C : Carte.** Fichiers : `ocean-map.js`, `ocean-map.css`, `ocean-map-model.js`, `ocean-globe.js`, `assets/map/cotes.json`. Tests : `carte-*.test.js`, `explorer-planete.test.js`, `ocean-globe-*.test.js`, `globe-echec-liberation.test.js` ; nouveau `carte-liste.test.js` (zone visible vers liste filtrée, attribution présente, pas d'anneau sans verdict calculé). Risques : perte de contexte WebGL et clignotement, mémoire sur iPhone ; aucune boucle permanente ; à valider sur un vrai iPhone (le rendu ne se capture pas sans écran). Critères : 5, 11★, 12, 13★, 16★. À l'écran : épingles peintes, aperçu avec source, grappes, légende et attribution, compteur de zone, hors ligne, échec de tuiles.

**Lot I : Partage et pages publiques.** Fichiers : nouveau `share-card.js`, `deep-link.js`, `scripts/build-seo.cjs`, `scripts/check-seo.mjs`, `seo.css` ; retrait du code de partage dans `polish.js`, `badges.js` et `cultures.js`, fait par leurs propriétaires (0b, H, B) sur demande du lot I. Tests : `deep-link.test.js`, `seo-pages.test.js`, `seo-site.test.js`, `private-spots.test.js`. Risques : canvas sali par des images distantes (images embarquées seulement) ; spot secret jamais dans un lien. **Hors mise à jour directe** : les liens universels iOS et App Links Android (fichiers `.well-known` + réglages natifs) attendent une version App Store et Google Play, avec l'accord de Thomas. Critères : 6★, 32★ ; 25★ après fusion. À l'écran : feuille de partage, image 1080 x 1920, page publique, aperçu réel dans une messagerie.

**Lot Z : recette, mode Nuit, nettoyage** (intégrateur, à la fin). Active `Auto` (sombre selon le téléphone), retire `color-scheme: light only`, passe chaque écran en nuit, convertit en rem les feuilles restantes, supprime les couches d'alias mortes et les feuilles vides, régénère les langues, met à jour `sw.js`, aligne `PICTOS.md` sur la table du § 10.2, passe la grille des 34 critères avec captures. Tests : tous, plus `pages-legales-tokens.test.js`. Risques : `check:boot`, chargeur natif, iPhone de 3 ans, Android de milieu de gamme. **Sortie visée** : 31 critères sur 34 et aucun ★ en échec **parmi ceux que cette branche peut valider** ; 14★ et 25★ sont notés « en attente de fusion », pas « réussis ».

---

## 10. Visuels à commander (en plus de `PICTOS.md`)

Règles communes : même direction que `assets/fiche/faits/` (gouache chaude, lumière dorée, personnages adultes, exacts et respectueux, sources dans `culture-zones.json`), aucun texte dans l'image, aucune marque, pas de Poulpy dans les scènes (il est posé par-dessus), WebP sans baisse de qualité visible, source à 3 fois la plus grande taille d'affichage (256 px au minimum). Chaque scène est livrée avec sa couleur dominante et **sa description d'une phrase** (texte alternatif, § 11). Chaque lot d'images passe par un contrôle visuel avant intégration.

### 10.1 Où la mention « Scène illustrée » est obligatoire (critère 6★)

La version 1 l'imposait sur « toute image générée » : à la lettre, il en aurait fallu une sur chaque picto. Règle retenue, **à faire valider par Thomas** (question 3 du § 13) puis à inscrire dans la grille :

- **Mention obligatoire** sur toute image générée qui **montre un lieu, des gens ou une culture** et pourrait être prise pour une photo ou pour un fait : héros et cartes en scène peinte, chapitres de story, envies, idées de voyage, scènes de culture, onboarding, bandeaux de Tribu et d'Explorer, têtes de continent, images de partage.
- **Pas de mention** sur ce qui est visiblement un dessin d'interface : médaillons et pictos, tampons, cadres, papier, bande de bas de page, sac étanche, carte du monde peinte, scènes des états vides et d'erreur (une cabane fermée ne prétend pas être un lieu réel), Poulpy.
- Une photo réelle porte son crédit derrière le (i) ; une photo de membre porte « Photo de membre », son prénom et sa date. Le test `illustration-sans-ia.test.js` vérifie que toute image de `kind:'scene'` est rendue avec sa mention.

### 10.2 Tailles d'affichage des pictos : la table qui fait foi

`PICTOS.md` et la version 1 ne concordaient pas. Ce document ne peut pas modifier `PICTOS.md` : **la table ci-dessous fait foi**, et l'intégrateur aligne `PICTOS.md` dessus (lot Z, ou plus tôt). Aucune recommande n'est nécessaire : la source est à 3 fois la plus grande taille, 256 px au minimum, ce qui couvre tout jusqu'à 85 px.

| Famille | Taille d'affichage | `PICTOS.md` disait |
|---|---|---|
| Onglets | 28 px, **44 px actif** | 28 et 34 |
| Envies de l'accueil | 64 px | 64 (56 en ligne compacte) |
| Sports | 32 px en pastille, 72 px à l'onboarding | 32 et 56 |
| Niveaux | 32 px, 44 px au profil | 32 et 48 |
| Rubriques de la fiche | 32 px (onglets des détails) | 72 en grille, 40 en barre : la grille est retirée |
| Chiffres | 36 px | 36 |
| Faits | **44 px dans la story**, 28 px dans une fiche | 28 |
| Actions de fin de story | **64 px** | 32 |
| Tribu, étiquettes de récit | 44 px au choix, 24 px dans une carte | 44 et 24 |
| Pépites, voyages, sac | 44 px | 40 |
| Alertes | 24 px | 24 |
| Profil, réglages | 36 px | 36 |

Le contrôle de lisibilité des pictos se fait à ces tailles, sur fond sable et sur nuit.

### 10.3 Ordre de commande : le minimum livrable par lot

Le volume est grand : environ 230 visuels ci-dessous, plus environ 110 pictos dans `PICTOS.md`. On commande **par écran, dans l'ordre des lots**, et un lot ne sort qu'avec son minimum.

| Rang | Pour | Minimum livrable (sans lui, le lot ne sort pas) | Peut suivre |
|---|---|---|---|
| 1 | Lots 0a et 0b | 5 onglets (repos et actif), 9 sports, 6 chiffres, 3 scènes d'états (`rien-trouve`, `vide-voyages`, `erreur-serveur`), `bas-de-page`, `planete-fin`, `zzz` ; **après accord de Thomas** : clips `content`, `inquiet`, `salut` | autres clips de Poulpy |
| 2 | Lot A | 6 envies, 3 envies par niveau, 12 photos de héros du mois (photos réelles du catalogue), `immersion` | `encre` |
| 3 | Lot D | 5 pictos « À quoi t'attendre », 4 vignettes « Si tu es emporté », pictos du sac | scènes de culture manquantes, d'abord Uluwatu |
| 4 | Lot E | 7 pictos de faits, 4 actions de fin, les 7 replis de chapitre en famille `tropical` | les 3 autres familles de littoral (21 images), 6 fonds « spot secret » |
| 5 | Lot F | `bandeau` de Tribu, 2 passeports, 3 visibilités, 8 étiquettes de récit, 2 tampons (`premier-spot`, `tampon-pays`) | images d'étapes des leçons, autres tampons |
| 6 | Lot B | 3 bandes d'Explorer (un calque suffit d'abord), 6 têtes de continent, 6 envies de la recherche | calques 2 et 3 |
| 7 | Lot G | `papier`, 3 idées (Maroc, Portugal, Bali), 1 couverture de carnet | 3 autres idées, `bon-retour`, marée |
| 8 | Lot H | 3 calques de l'onboarding, 6 pictos de profil, 3 langues, 2 sacs étanches | `monde-peint`, « Quoi de neuf » |
| 9 | Lots C et I | `erreur-carte`, 3 vignettes de partage, `cadre-story` | aperçus de lien dédiés |

### 10.4 La liste

Format : nom de fichier · usage · ratio · consigne.

**Scènes de l'accueil et de la recherche**
- `assets/envies/premier-masque.webp` · accueil bloc 7, recherche · 5:7 · adulte et enfant, masque et tuba, lagon très clair, vus à mi-corps dans l'eau.
- `assets/envies/en-famille.webp` · idem · 5:7 · trois générations sur une plage, une tortue au loin dans l'eau.
- `assets/envies/belles-vagues.webp` · idem · 5:7 · surfeuse de dos, vague à la lumière rasante.
- `assets/envies/eau-chaude-janvier.webp`, `vent-de-kite.webp`, `culture.webp` · envies de la recherche · 4:5 · baigneurs dans une eau turquoise en hiver ; aile de kite au-dessus d'une lagune ; marché de bord de mer au petit matin. (« Loin de la foule » est retirée de la commande : aucune donnée ne permet de tenir cette promesse.)
- `assets/accueil/mois-<01..12>.webp` · héros embarqués, un par mois · 9:16 · **photos réelles** libres déjà au catalogue (pas de génération), recadrées, avec leur crédit. **LIVRÉES** (commit 72f57dc1) avec `assets/accueil/mois.json` (fichier, spotId, credit, licence, licenceUrl, source, largeur, hauteur, dom). Licences CC BY / BY-SA : **crédit obligatoire** (auteur + licence) via le bouton (i) du héros et la page « Crédits photos ». `dom` sert de couleur de chargement (`data-dom`).
- `assets/ui/immersion.webp` · repli de « Pars en immersion » · 16:10 · plongeur qui lève la tête vers la lumière.
- `assets/ui/planete-fin.webp` · carte de fin de rangée · 1:1 · petite planète océan peinte, deux îles, fond transparent.
- `assets/ui/bas-de-page.webp` · bande de fin d'écran · 390 x 160, raccord horizontal · dunes, herbes, écume, ton sable.

**Explorer**
- `assets/explorer/bande-carte.webp`, `bande-spots.webp`, `bande-pays.webp` · en-tête d'Explorer · 5:2, en 3 calques séparés (`-1`, `-2`, `-3`) · mer chaude vue du large avec un voilier ; quai de port avec pêcheurs et planches ; table avec carte marine, boussole, coquillages.
- `assets/explorer/continent-<europe|afrique|asie|oceanie|amerique-nord|amerique-sud>.webp` · têtes de continent · 13:4 · une scène de bord de mer typique et exacte par continent, sans monument reconnaissable inventé.
- `assets/etats/erreur-carte.webp` · carte en échec · 4:3 · carte marine déroulée, coin corné, bouteille à la mer.

**Fiche et story**
- `assets/story/repli-<lieu|arrivee|eau|culture|moment|surprises|ils-y-etaient>-<tropical|atlantique|mediterranee|froid>.webp` · fond de chapitre sans photo · 9:16 · 7 chapitres fois 4 familles de littoral : côte vue de haut ; sentier vers la plage ; récif vu du dessus ; marché de village ; soleil bas et houle ; panneau de plage discret ; petits groupes sur le sable.
- `assets/secrets/fond-<recif|plage|crique|pointe|lagon|falaise>.webp` · vignette de spot secret · 1:1 · 6 milieux brumeux, sans lieu reconnaissable (VIS-LE-AVANT § 9).
- `assets/pictos/actions/<voyage|tribu|pepites|vue-360>.webp` · écran de fin de story · 1:1 médaillon, affiché à 64 px.
- `assets/fiche/securite/emporte-<1..4>.webp` · « Si tu es emporté » · 1:1 · 4 vignettes : rester calme, nager parallèle, faire signe, rejoindre par le côté.
- `assets/pictos/chiffres/acces.webp`, `niveau.webp` · « À quoi t'attendre » · 1:1 médaillon · sentier vers la mer ; marches de pierre.
- `assets/pictos/faits/` compléments · story · 1:1 médaillon · `oursin`, `meduse`, `requin`, `courant`, `vue-360`, `parler`, `respect`.
- `assets/ui/encre.webp` · nuage d'encre du cœur · 1:1, 8 images en bande · nuage corail qui s'ouvre et se dissipe, fond transparent.
- `assets/ui/polaroid.webp` · cadre des photos de membres · 4:5 · cadre papier avec ruban adhésif, centre transparent.

**Tribu et Apprendre**
- `assets/tribu/bandeau.webp` · tête de Tribu · 39:20 · cinq voyageurs adultes assis autour d'une table basse face à la mer, fin de journée.
- `assets/tribu/passeport-vierge.webp`, `passeport-ouvert.webp` · passeport, profil · 16:10 · passeport de toile bleue ouvert sur du sable, pages vides ; le même avec zones pour tampons.
- `assets/tribu/visibilite-<public|tribu|moi>.webp` · « Qui verra ça ? » · 4:3 · plage animée ; feu de camp à quelques-uns ; carnet fermé sur une serviette.
- `assets/tampons/<premier-spot|premier-pays|premier-retour|gardien|fondateur>.webp` + `tampon-pays.webp` (gabarit) · tampons · 1:1 · cachets à l'encre, légèrement irréguliers, fond transparent.
- `assets/pictos/retours/<parfait|eau-claire|eau-trouble|meduses|algues|du-monde|parking-plein|courant>.webp` · étiquettes du récit · 1:1 médaillon.
- `assets/apprendre/<id>-<2..6>.webp` · une image par étape de leçon · 4:3 · même scène que l'illustration de la leçon, autre moment.

**Voyages**
- `assets/voyages/idee-<maroc|mer-rouge|polynesie|pays-basque|portugal|bali>.webp` · idées · 16:10 · un lieu et des gens exacts par idée (surfeur et pêcheur à Anchor Point, plongeuse en mer Rouge, pirogue à balancier…).
- `assets/voyages/papier.webp` · fond du titre · tuile 512 x 512 raccord · grain de papier de carnet, coins de carte, sans couleur forte.
- `assets/voyages/carnet-<bleu|corail|sable>.webp` · couvertures · 3:4 · carnet de toile à ficelle, étiquette vide.
- `assets/voyages/bon-retour.webp` · dernière page du carnet · 4:5 · plage au crépuscule, valise et planche.
- `assets/voyages/maree-<1|2>.webp` · barre de téléchargement · 8:1 raccord · deux couches de vague pour le décalage.
- `assets/pictos/sac/<passeport|gourde|creme|assurance|transport|hebergement>.webp` · liste « Avant de partir » · 1:1 médaillon.
- `assets/etats/vide-voyages-riche.webp` · état vide · 16:9 et 4:5 · table de carte au bord de l'eau, trois voyageurs penchés dessus.

**Profil, réglages, onboarding, hors ligne**
- `assets/onboarding/aube-<ciel|mer|vague>.webp` · écran 1 · 1170 x 2532, 3 calques · crique à l'aube, silhouettes de voyageurs au loin, vague proche au premier plan, zone calme au tiers haut.
- `assets/profil/monde-peint.webp` + masques par pays · carte du monde · 2:1 · continents à l'aquarelle, teintes sable et lagon.
- `assets/pictos/profil/` compléments · 1:1 médaillon · `hors-ligne` (sac étanche), `compte` (clé), `aide` (bouée), `apparence` (soleil et lune), `auteurs-masques`, `regles`.
- `assets/pictos/langues/<fr|en|es>.webp` · choix de langue · 1:1 médaillon · un phare, une falaise, une palme : pas de drapeaux.
- `assets/hors-ligne/sac-<vide|plein>.webp` · jauge · 1:1 · sac étanche jaune, vide puis rempli.
- `assets/nouveautes/<passeport|hors-ligne|partage>.webp` · « Quoi de neuf » · 4:3 · dans le style des tuiles `jouer-*.webp`.
- `assets/etats/profil-sans-favori.webp`, `erreur-serveur.webp` · états · 4:3 · serviette et carnet sur une plage vide ; cabane de plage volets fermés, lanterne allumée.

**Partage**
- `assets/partage/cadre-story.webp` · image de story · 9:16 · cadre peint discret, zone de texte en bas, coin libre pour Poulpy.
- `assets/partage/<lien|image|copier>.webp` · feuille de partage · 1:1 médaillon · bouteille à la mer, cadre photo, deux coquillages.
- `assets/og/<id>.jpg` · aperçu de lien par spot · 1200 x 630 · d'abord un gabarit automatique (photo + cadre peint + nom), puis des scènes dédiées pour les 30 spots phares.

**Barre d'onglets**
- `assets/pictos/onglets-app/tab-<nom>-actif.webp` · onglet actif · 1:1 médaillon · même sujet que l'inactif, lumière plus chaude.

**Poulpy** (chaque nouvelle pose demande l'accord de Thomas)
- `assets/poulpy/anim/<attente|salut|pointe|reflechit|content|inquiet|nage|carte>.webm` + `.mov` + `.webp` · réactions et états · 1:1, 512 px, fond transparent · animés à partir des dessins validés, sans changer une proportion.
- `assets/poulpy/anim/endormi.*` · hors ligne · idem · à commander seulement après accord ; en attendant, image fixe + « z z z ».
- `assets/poulpy/zzz.webp` · hors ligne · 1:1 · trois « z » peints, fond transparent.

**Plus tard** : variantes nuit des scènes d'états et de la bande de bas de page ; scènes d'aperçu dédiées par pays.

---

## 11. Grands écrans, transparence, contraste, lecteur d'écran

**iPad, ordinateur, téléphone en paysage (critères 30 et 34).**
- Le contenu de lecture tient dans une **colonne centrée de 640 px au plus** ; autour, le fond `--ob-fond`. Les héros restent pleine largeur, **plafonnés à 560 px de haut** (`min(64svh, 560px)`), leur texte aligné sur la colonne.
- En paysage sur téléphone (hauteur sous 500 px) : héros à 100 svh moins la barre, texte et faits côte à côte, barre d'onglets en pilule verticale à gauche.
- À partir de 700 px de large : les cartes portrait passent en grille de 2 colonnes (3 à partir de 1 000 px) dans les écrans de liste ; les rangées aimantées montrent plus de cartes mais gardent une carte qui dépasse ; les feuilles deviennent des panneaux centrés de 520 px de large ; la story reste en 9:16 centrée, la photo floutée à 8 % d'opacité derrière.
- Chaque lot capture son écran à 820 px de large.

**« Réduire la transparence »** (`prefers-reduced-transparency: reduce`) : `--ob-verre` devient `--ob-nuit-2` opaque, la barre d'onglets est opaque, le voile de fond des feuilles passe à 70 %.

**« Contraste accru »** (`prefers-contrast: more`) : plateau du voile à 85 % (sable : 11:1), liserés et bords à 2 px en `--ob-encre`, `--ob-encre-2` remplacé par `--ob-encre`, anneaux actifs à 3 px, pastille « Pas aujourd'hui » avec bord plein.

**Texte alternatif.**
- Photo de spot : « Photo de <nom> ». Photo de membre : « Photo de <prénom>, <date> ».
- Scène de culture, envie, idée, chapitre peint : **décrite en une phrase** tenue dans les données et traduite (« Des pêcheurs remontent une pirogue sur la plage de Dakar »). Une scène sans description ne passe pas le contrôle du lot V.
- Médaillon dans un bouton : `alt=""`, et c'est le bouton qui porte le nom (`aria-label="Enregistrer Uluwatu"`). Médaillon seul porteur d'un sens (étiquette de récit, espèce) : `alt` avec le mot.
- Décor (bande de houle, papier, bas de page, voile) : `aria-hidden="true"`.

**Ordre de lecture VoiceOver et TalkBack.**
- Héros : titre, phrase, chiffres avec leur source (« Houle 0,8 mètre, Open-Meteo, 8 h 40 »), puis les actions du haut. La jauge se lit « Danger 3 sur 4 ».
- Fiche : la barre des détails est un `role="tablist"` ; elle n'est pas relue à chaque défilement quand elle devient collante (un seul élément dans le DOM, pas de copie).
- Story : § 7.5. Rangées aimantées : `role="list"`, chaque carte est un seul arrêt (« Uluwatu, Indonésie, eau 27 degrés, normale de décembre, bouton »).
- Toute feuille rend le focus à l'élément qui l'a ouverte. Tout geste (glisser, appui long, double toucher) a un bouton équivalent visible.

---

## 12. Arbitrages

Points de la critique que je n'ai pas repris tels quels, avec la raison en une ligne. Tout le reste a été appliqué (§ 14).

| Point de la critique | Ce que j'ai fait à la place | Pourquoi |
|---|---|---|
| Manifeste des images en cache « tenu par `sw.js` dans `localStorage` » | Manifeste tenu par la page, alimenté par `postMessage` du service worker | Un service worker n'a pas accès à `localStorage` ; l'objectif (décision synchrone) est gardé. |
| Plafonner les tailles avec `min(…, 3.5rem)` | Plafonds en px sur les titres seulement | Un plafond en rem grossit avec la base et ne plafonne rien. |
| Passer le voile du haut à 70 % sur 110 px | Pastilles de verre à 66 % sous chaque texte du haut | Le voile assombrit le ciel de toutes les photos ; la pastille garde l'image claire et donne 5,5:1. |
| Écrire le titre du bouton story en `--ob-sur-corail` | Fond corail foncé, titre blanc | Le bouton reste lumineux et lisible (5,2:1) sans texte sombre sur un bouton de lecture. |
| Passer le bouton story en nuit et soleil | La barre basse passe en bouton clair, la story garde le corail | La story est l'action qui fait la différence d'Ocean Buddy : c'est elle qui mérite le corail. |
| Sommaire collant réduit à 56 px | Sommaire retiré ; seule la barre « Les détails » colle (56 px) | VIS-LE-AVANT retire les 6 médaillons et prime sur le contenu. |
| Faire porter la phrase de l'accueil par le bouton Poulpy de la barre | Bulle gardée, bouton Poulpy de la barre masqué tant qu'elle est visible | Une bulle qui sort du coin bas cache la barre et le contenu ; la bulle dans la page est plus belle. |
| Unifier les tailles dans `PICTOS.md` | Table du § 10.2 qui fait foi, alignement de `PICTOS.md` confié à l'intégrateur | Seul ce fichier était modifiable ; j'ai gardé les grandes tailles (onglet actif 44 px, faits 44 px, actions 64 px) pour l'ambition visuelle. |
| Transférer d'office la propriété des fichiers, ou tout retirer des lots | Fichiers du moteur retirés des lots, contrat écrit ; le transfert éventuel est une question pour Thomas | Ce n'est pas au directeur artistique de trancher entre deux sessions. |
| `cache-spot.js` dans le lot G | Dans le lot 0b, avec `sw.js` | Il écrit dans le cache du service worker, qui appartient à l'intégrateur ; le lot G s'appuie dessus. |
| Retirer « Au calme » comme « Loin de tout » | « Loin de tout » retirée ; « Au calme » seulement si la houle normale du mois est exploitable | Une donnée de houle existe peut-être déjà (WaveWatch III) ; aucune n'existe pour la foule. |
| Rendre 14★ et 25★ validables | Reconnu impossible sur cette branche, noté « en attente de fusion » | Les modules de récits vivent sur la branche tribu et les retours sont fermés ; un bouchon ne prouve pas un envoi. |
| Bouton son de la story « absent ou coupé » | Coupé par défaut, bouton présent seulement si un son existe | C'est ce que dit VIS-LE-AVANT § 4. |
| Zoom unique de l'accueil ou Ken Burns au glisser | Proposition : un tour automatique de 5 photos puis arrêt | Elle revient sur la décision du 3 décembre : elle attend l'accord de Thomas (question 2). |

**Écarts du lot 0a relevés par les relectures (8 décembre) et tranchés ici :**

| Règle écrite | Ce que fait le lot 0a | Pourquoi |
|---|---|---|
| § 3 : « deux préchargements (Fraunces romain, Figtree romain) » | Préchargés : Figtree romain et **Barlow Condensed 800** ; Fraunces romain n'est plus préchargé (toujours déclaré et précaché) | Aucun élément de l'accueil ni de la barre n'emploie encore Fraunces au premier affichage : son fichier (67 Ko) concurrençait la photo du héros pour rien. Barlow 800 est la police qu'attend le rideau (`home-feed.js`) pour la rangée des cultures. Le préchargement de Fraunces revient dans la livraison du lot A, quand l'accueil aura un titre en Fraunces ; la règle « deux au plus » est tenue. |
| § 3 : `--as-condensed` devient Figtree 800 | `--as-condensed` reste Barlow Condensed (embarquée), **exception provisoire** | La rangée des cultures de l'accueil cale le corps de chaque mot sur les avances des lettres de Barlow (`cultures-boot.js`) : en Figtree, 65 mots sur 90 déborderaient. Le passage se fait avec le lot qui refait cette rangée (lot A). À confirmer par Thomas (question 9). |
| § 9.1 : le lot 0a pose les balises des fichiers, « y compris ceux, vides, des lots suivants » ; règle de démarrage : « aucun lot ne charge de code ou de réseau au démarrage pour un écran qui n'est pas l'accueil » | Les balises vides restent (17 scripts et 2 feuilles de quelques centaines d'octets, que des commentaires) | Elles évitent que deux lots écrivent dans le `<head>` en même temps. Elles n'exécutent aucun code ; leur coût est mesuré nul (`check:boot` 5/5, rideau levé dans le bruit d'avant le lot). La règle de démarrage vise le code qui s'exécute : chaque lot qui remplit un de ces fichiers doit la tenir (chargement différé si l'écran n'est pas l'accueil), et le lot Z retire les balises restées vides. |
| § 2.3 : « tout texte posé à nu tient dans les 40 % bas » | Dans le kit, le plateau du voile **suit la boîte du texte** (80 % sous le texte, fondu de 64 px au-dessus pour le héros, 56 px pour les cartes) | Même garantie de lecture, mesurée par `tests/photo-contraste.test.mjs` à 390 et 430 px, sur blanc et sur les images livrées (9,2:1 pour le sable, 6,4:1 pour le soleil) ; un titre de héros sur deux lignes ne tenait pas dans 40 %. La règle de densité du § 4.1 (45 % de photo libre) reste mesurée à part. La story n'a pas encore de gabarit dans le kit : elle entre dans ce test avec son lot. |

---

## 13. Questions pour Thomas

Aucune ne bloque le lot 0a. Ma recommandation est donnée à chaque fois.

1. **Qui écrit dans `trips.js` et dans les modèles nés de ce chantier ?** Recommandation : le moteur garde `trips.js`, `trip-model.js`, `trip-sharing.js` ; l'interface écrit le rendu dans `voyages-ecran.js` et garde `search-model.js`, `wish-model.js`, `home-layout-model.js`, `ocean-map-model.js`, `lecons-model.js`.
2. **Accueil : les photos défilent-elles seules ?** Le 3 décembre, la décision était « jamais en boucle sur l'accueil ». Pour « des photos qui bougent », je propose un seul tour de 5 photos (7 s chacune, zoom lent), puis arrêt, et arrêt définitif au premier geste. Sinon : zoom lent sur la photo affichée, changement au doigt seulement.
3. **Mention « Scène illustrée »** : d'accord pour la lire comme au § 10.1 (obligatoire sur les scènes de lieux, de gens et de culture, pas sur les pictos, tampons et décors) ?
4. **Poulpy animé** : accord pour tirer trois clips (`content`, `inquiet`, `salut`) des dessins validés, sans changer une proportion ? Sans accord, les réactions en mouvement simple du § 6.4 suffisent au critère 4.
5. **Verdicts calculés sur le serveur** (une route du Worker, une fois par heure) : accord pour la demander au moteur et la déployer ? Sans elle, « Bon maintenant » reste limité à la zone visible.
6. **Version App Store et Google Play** : « Continuer avec Apple » et l'ouverture directe des liens dans l'app demandent une nouvelle version native. À prévoir quand ?
7. **Rubrique « Questions » de Tribu** : je la retire de l'écran tant qu'aucun service ne la sert. D'accord ?
8. **Onglet actif à 34 px** (tranché au tour 4 du lot Ambiance, critique DA) : la vignette active passe de 28 à 34 px et monte de 4 px, sans dépasser de la pilule ; elle ne mord plus sur les cartes du rail ni sur la feuille d'Explorer.
9. **Rangée des cultures en Barlow Condensed jusqu'au lot A** (`--as-condensed`, § 12) : en Figtree, 65 mots sur 90 déborderaient tant que la rangée n'est pas refaite. Recommandation : garder Barlow jusqu'au lot A, puis la retirer.
10. **Réglé (lot Ambiance, tour 6) : écran de lancement natif en nuit.** L'écran de lancement natif est désormais nuit : fond `#10283f` (plancher de la Nuit du lieu ; `LaunchScreen.storyboard`, `capacitor.config.json`) et `Splash.imageset` = Poulpy sur sa tuile, posé sur la nuit. Le rideau HTML (`#obBoot`, `html.ob-booting`, `theme-color`) prend le même fond et la même image (`assets/app/splash-logo-poulpy.webp`, carré central de 900 px du splash de 2732 px, à 0,3294 du plus grand côté, comme le `scaleAspectFill` natif) : le passage du lancement natif au rideau est invisible. En Nuit du lieu, un seul fondu vers l'app ; en Plein soleil, le rideau reste nuit, l'image s'efface et le fond passe au papier avant le fondu. Reste à faire : l'écran de lancement Android (ressources `android/`) n'a pas été repeint, et le visuel natif n'arrive chez les utilisateurs qu'avec la prochaine version App Store ; d'ici là, le lancement natif crème des versions installées précède un rideau nuit.
11. **Dette : poids des vignettes « Plus vivant ».** Les vignettes livrées par le moteur (1daf9f1a) font 512 px et environ 120 Ko chacune (10 à 17 Ko avant) ; une quarantaine se chargent dès les premiers écrans (environ 2,2 Mo) pour un affichage de 52 px au plus. Règle « qualité avant poids » : on ne les recompresse pas sans accord. Proposition pour la vague 1 : une déclinaison à 192 px (3 fois la taille affichée, sans perte visible) servie par `srcset`, l'original gardé pour les grands formats.
12. **Bouton principal des feuilles** (tranché au tour 5 du lot Ambiance) : « Voir les spots » de la feuille Filtres et « L'aventure commence ici » de l'onboarding sont l'action unique de leur écran ; ils passent en corail brique à texte blanc (règle C), dans les deux ambiances. Le sable plein reste réservé aux choix actifs (puces, segments, onglets de Tribu, niveau du Profil).
13. **Accent sur fond sombre** (relecture technique, tour 5) : en Plein soleil, l'ocre `#e0a35f` n'a que 2,1:1 sur le papier. `--t-sun-texte` et `--t-acc-texte` passent au brun `#7d4d12` (comme `--t-warn`) ; un accent posé sur un aplat sombre ou une photo prend `--t-acc-sombre` (ocre en soleil, sable en nuit). Les traits et remplissages des pictos SVG (fill, stroke) suivent la même règle et sont testés.
14. **Taille de l'onglet actif dans ob-pictos.json** : la table garde 44 px, la taille de la boîte écrite dans index.html (attributs width/height, aucune boîte ne change après le rideau) ; l'affichage est de 34 px par `scale:.773` (point 8). À aligner quand les médaillons seront régénérés à 34 px (vague 1).

---

## 14. Ce qui a changé après la critique

La critique estimait 23 à 25 critères sur 34 avec deux ★ en échec. Ce que la version 2 corrige :

**Bloquants (7)**
- **Voile sur photo** : plateau à 80 % sur les 40 % bas, texte seulement là (9,2:1 sur du blanc) ; test sur la boîte réelle du texte (§ 2.3).
- **Zones d'immersion en mode Jour** : classe `.ob-immersion` qui remet tous les jetons de page en valeur Nuit, testée (§ 2.1).
- **Réactions de Poulpy** : trois points d'ancrage (bouton Poulpy de la barre, cœur de la barre basse, toast) et réactions en mouvement simple sans clip (§ 6.4).
- **Accueil stable** : décision synchrone par manifeste local, aucun retrait après le rideau, remplacement en place (§ 7.1).
- **Propriété des fichiers** : fichiers du moteur retirés des lots, contrat M1 à M6 (§ 9.2, § 9.3).
- **Récits et file d'envoi** : bouchon local, « Moi seul », 14★ et 25★ dits « après fusion » (§ 9.3).
- **Source et date partout** : règle générale et test `source-partout` ; aperçu de carte, carrousel, cartes du mois, story corrigés (§ 4, § 7.2, § 7.5).

**Importants**
- Contrastes : verre à 66 %, texte du haut toujours sur pastille, bouton « Vis-le avant » en corail foncé, couples manquants, verdict « Pas aujourd'hui », jauge, ligne de zone teintée, ligne de nuit éclaircie (§ 2).
- Mouvement : vraie table des jetons de `motion.css`, appui à 90 ms, retrait des `backwards`, vraie description du vol de photo, liste fermée des boucles permises (§ 5).
- Accueil : Carnet du mois et tour du monde retirés, « Le jeu du jour », « Pépites près de chez toi », 13 blocs possibles et 11 au plus ; héros allégé (titre + une pastille, 45 % de photo libre) ; table des envies calculables ; budget de démarrage (§ 7.1).
- Mode avion (13★) : téléchargement d'office des favoris, voyages datés et leçons par `cache-spot.js`, test `mode-avion` (§ 7.11).
- Hors ligne : pilule fixe qui ne pousse rien (§ 4.10). Pictos : repli résolu à la fabrication (§ 4.3, § 8).
- Explorer : verdict limité à 24 spots en attendant le serveur, carte et liste liées, attribution (§ 7.2).
- Fiche réalignée sur VIS-LE-AVANT : pastilles de promesse, lieu cliquable, « Pour ton niveau », conseils, pépites et secrets, « Le pays en entier », écoles, note, fiche en cours de vérification, bande absente si retours fermés (§ 7.4).
- Story : ouverture immédiate, chapitres du modèle, écran de fin aligné, 5 s par écran, pause 360°, son coupé (§ 7.5).
- Signalement en 2 touches ; cibles de 44 px sur l'élément lui-même ; Dynamic Type avec `--ob-u` et plafonds, conversion en rem lot par lot (§ 3, § 4, § 7.6).
- Mention « Scène illustrée » : règle précise (§ 10.1). Grands écrans, transparence, contraste (§ 11).
- Lot 0 coupé en 0a et 0b ; `app.js` vidé de la fiche et de l'onboarding avant la vague 1 (§ 9).

**Mineurs traités aussi** : plongée de nuit et `activity-theme.js` ; six feuilles Barlow ; recul des feuilles sans casser les éléments fixes ; un seul bouton corail sur la fiche et empilement des éléments fixes ; liens universels en version App Store, `share-card.js` nouveau ; mot doré en trois langues et format des langues ; tailles des pictos ; liste fermée de 12 glyphes.

**Oublis comblés (11)** : page pays (§ 7.13) ; chat de Poulpy (§ 7.14) ; profil public, Merci, fondateur, Gardien, visibilité par défaut, export, Apple (§ 7.9) ; états manquants des vues Spots et Pays, du fil Tribu, du voyage ouvert, du carnet, des Réglages ; rubrique « Questions » et tribu de voyage locale (§ 7.6) ; texte alternatif et ordre de lecture (§ 11) ; conflit de synchronisation (§ 7.8) ; « J'y étais » quand les retours sont fermés (§ 7.4) ; ordre de commande des visuels (§ 10.3) ; tirer pour rafraîchir et `home-semaine.js` (§ 7.1) ; recherche avant frappe en images (§ 7.3).

**Ce qui n'est toujours pas prouvé** : rien n'a été codé ni mesuré. Les contrastes sont calculés, pas vus au soleil ; le budget de démarrage, les 45 % de photo libre, les tailles de pictos et les réactions de Poulpy se jugent à l'écran, lot par lot. Les critères 14★ et 25★ dépendent de la fusion de la branche tribu ; le critère 7★ dépend d'une mesure sur un vrai téléphone.
