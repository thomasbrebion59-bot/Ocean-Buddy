# Captures conservées pour revue

Ces images sont des références de travail. **Aucune n’est encore validée pour un téléversement dans App Store Connect.** Les captures définitives doivent provenir d’une installation iPhone de la version finale qui démarre et dont chaque écran est vérifié.

| Fichier | État |
| --- | --- |
| `iphone-65/01-accueil.png` | Ancienne prise d’entrée dans l’application, conservée comme référence ; pas issue du dernier paquet. |
| `iphone-65/02-accueil-principal.png` | Ancienne prise visuellement cohérente avec l’accueil actuel, mais pas issue du dernier paquet. |
| `iphone-65/03-continents.png` | Ancienne prise de l’exploration Surf, visuellement cohérente, mais pas issue du dernier paquet. |
| `iphone-65/04-raja-ampat.png` | Ancienne fiche : les données de Raja Ampat sont signalées non vérifiées dans le catalogue actuel. À remplacer par une fiche aux repères pratiques sourcés. |
| `iphone-65/05-voyages.png` | Ancienne prise de l’entrée des voyages privés, visuellement cohérente, mais pas issue du dernier paquet. |
| `ipad-13/*.png` | Archives de l’ancienne présentation iPad. L’interface occupe une bande étroite au centre ; ces images ne servent pas à la première sortie iPhone. |

Captures iPhone à refaire : accueil sans retour superflu, exploration et filtres, fiche de lieu sourcée (par exemple Poʻipū ou Cathedral Cove), voyage privé, et éventuellement galerie. Ne montrer aucune communauté tant que le service n’est pas activé et testé.

## Série marketing iPhone 6,9" (28 septembre 2026) — à utiliser

`iphone-69/01…06` (1320 × 2868, format accepté pour l'iPhone 6,9" et redimensionné par Apple pour les autres tailles) : Bora Bora immersif, Navagio, fiche complète de Bora Bora, alentours/hébergement, Hanauma Bay, esprit du lieu. Captures de l'interface mobile actuelle (`mobile/www`), habillées d'une accroche. Remplacent l'ancienne capture Raja Ampat.

## Série iPad 13" (28 septembre 2026) — à utiliser

`ipad-13-v2/01…06` (2064 × 2752) : même série que l'iPhone, capturée sur la mise en page iPad actuelle (menu latéral). Remplace `ipad-13/` (ancienne interface en bande étroite).

## Série finale v3 (28 septembre 2026) — celle envoyée sur App Store Connect

`v3-iphone-69/` (1320 × 2868) et `v3-ipad-13/` (2064 × 2752), 8 captures dans l'ordre du parcours de l'app : accueil, globe 3D, fiche Bora Bora, esprit du lieu, alentours, voyages immersifs Bora Bora, Navagio, Hanauma Bay. Capturées depuis f6a0372 (globe 3D). Remplacent les séries précédentes.

## Série v4 (7 octobre 2026) — Ocean Buddy 1.3.0

`v4-iphone-69/` (1320 × 2868) et `v4-ipad-13/` (2064 × 2752), 8 captures chacune, de l'app 1.3.0 (`mobile/www`, Chrome headless 430 × 932 @3 pour l'iPhone, 1032 × 1376 @2 pour l'iPad, habillage Barlow Condensed comme la v3). Ordre : 01 accueil « Ton prochain spot de rêve », 02 planète NASA « La vraie Terre en 3D », 03 « Quand partir ? » (saisons du spot), 04 fiche spot « Des spots à couper le souffle », 05 « La vraie faune du coin » (Ocean Data), 06 « Collectionne les trophées » (profil avec un compte de démonstration : 7 sessions, 3 trophées), 07 « Vis le spot avant d'y aller » (voyage immersif, scène marquée « illustrée par IA »), 08 « Choisis ton mois, tes envies » (planificateur). Pas de communauté montrée. Point connu : sur iPhone 430 px, la pastille « Tout explorer » de la planète est rognée à droite.

## Série v5 (2 décembre 2026) — Ocean Buddy 1.6.0, Poulpy logo de l'app

`v5/<fr-FR|en-US|es-ES>/<iphone-69|ipad-13>/` : 8 captures par langue et par appareil (iPhone 6,9" 1320 × 2868, iPad 13" 2064 × 2752, PNG RGB), app au commit 1bd05e72 + régions sur deux lignes. Ordre : 01 accueil « Bonjour, Léa », 02 planète d'Explorer, 03 fiche Bora Bora en pages, 04 saisons de l'atoll d'Ari (plongée, top de janvier à avril), 05 guide de la Polynésie française, 06 sécurité de Nusa Penida, 07 voyage « Polynésie », 08 profil (passeport, tampons). État de démonstration identique dans les trois langues ; page datée du 15 mars 2027 à 10 h (aucune trace de Noël) ; relevés météo réels enregistrés une fois et rejoués ; zone sûre de l'iPhone simulée. Script et notes : `capture.mjs` et `NOTES.md` du chantier (copie dans `orga-docs/prochaine-version/captures-app-store-v5/`). Relues image par image (trois relecteurs, puis corrections). Envoi à App Store Connect par `node scripts/asc-screenshots.mjs --apply`, seulement avec l'accord écrit de Thomas.
