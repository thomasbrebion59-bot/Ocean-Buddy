# Les compagnons Poulpy

## Poulpy jeune adulte (depuis le 30 novembre 2026)

Sept personnages validés par le fondateur le 30 novembre 2026. Originaux (PNG 1254 × 1254) dans
`Ocean-Buddy-orga-docs/prochaine-version/maquettes/poulpy-adulte-30-nov/originaux/`.

Dossier `adulte/` : WebP **sans perte**, 1254 × 1254, transparence conservée (aucune réduction de définition ni de qualité).

| Fichier | Clé dans `poulpy.js` | Nom affiché | Usage |
| --- | --- | --- | --- |
| `adulte/voyageur.webp` | `travel` | Le voyageur | Accueil, Explorer, Voyages, avatar par défaut, états vides, repli d’un spot sans photo (baignade et autres) |
| `adulte/surfeur.webp` | `surf` | Le surfeur | Surf et bodyboard ; repli d’un spot de surf sans photo |
| `adulte/plongeur.webp` | `dive` | Le plongeur | Plongée, snorkeling, baignade ; repli d’un spot de plongée sans photo |
| `adulte/paddle.webp` | `paddle` | Le navigateur | Paddle et kayak |
| `adulte/kitesurfeur.webp` | `kite` | Le kitesurfeur | Kitesurf et windsurf (nouvelle clé) |
| `adulte/naturaliste.webp` | `eco` | Le naturaliste | Défis écolo |
| `adulte/fete.webp` | `celebrate` | Le complice | Progression, fenêtre de mise à jour |
| `adulte/avatar-voyageur.webp` | | | Bouton Poulpy de la barre native iOS (`OceanGlass.swift`) : le voyageur déjà posé, à 82 %, sur un rond pétrole (1529 × 1529, sans perte) |

Le choix personnel du profil reste enregistré dans le navigateur sous `oceanbuddy_poulpy_style_v1` (`auto` ou une clé
ci-dessus). Les clés n’ont pas changé : un choix fait avec les anciennes scènes continue de marcher. Le mode automatique
suit l’activité (`sportVariant`).

Affichage (`poulpy-adulte.css`) : les personnages sont détourés et carrés, ils ne sont jamais rognés (`contain`).
Ronds (avatars, chat, conseil de la fiche, profil) : Poulpy réduit à 82 % sur un fond profond du thème. Tuiles du
choix de Poulpy et bandeaux : fond blanc vers bleu très pâle.

Icône de l’app : `assets/brand/poulpy-app-icon-source.png` (Poulpy en buste sur fond cobalt, 1254 × 1254), d’où
viennent `assets/app/*.png`, `AppIcon-512@2x.png` (iOS) et les `mipmap-*` (Android).

## Anciennes illustrations (plus utilisées par l’interface)

Les fichiers `surf.webp`, `dive.webp`, `paddle.webp`, `travel.webp`, `eco.webp`, `celebrate.webp` (640 × 640) et le
dossier `scenes/` (scènes 960 × 640 avec décor) montrent l’ancien Poulpy. Ils sont gardés pour l’historique et pour les
mises à jour directes déjà publiées, qui les référencent encore. `icons/` sert de référence aux prompts des médailles
(`assets/badges/prompts.json`).
