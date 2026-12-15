# Sources — lot du 14 décembre 2026, zone Afrique hors Maroc et Moyen-Orient

Toutes les pages ci-dessous ont été ouvertes et lues le **2026-12-14**. Les faits des champs `desc`, `tip`, `dangers` de `spots.cjs` et des champs `vibe`, `respect`, `season` de `guides.json` viennent uniquement de ces pages. `level` vaut « variable » quand aucune source ne donne de niveau ; trois exceptions, justifiées plus bas (`chumbe` et `easternmangroves` : « debutant » ; `capethreepoints` : « intermediaire »).

15 fiches : Tunisie 3, Sénégal 1, Cap-Vert 1, Ghana 2, Tanzanie 2, Kenya 1, Mozambique 1, Madagascar 1, Émirats arabes unis 2, Oman 1. Aucune à La Réunion, au Maroc, en Jordanie ni en Israël (voir « Écartés »).

**Doublons** : aucun des 15 identifiants n'existe dans `data/catalog.json` (774 fiches) ni dans `data/legacy-bonus-spots.json`. Distance au spot existant le plus proche (formule de haversine sur les `coords` du catalogue) : `yoff` 5,1 km (Ngor Right), `jambiani` 6,2 km (Paje), `khorfakkan` 15,5 km (Snoopy Island), `malindi` 17,9 km (Watamu), `capethreepoints` 18,1 km (Busua), `bimmah` 28,2 km (Wadi Shab), `chumbe` 38,9 km (Paje), `nosyiranja` 47,5 km (Nosy Tanikely), `capserrat` 50,7 km (Tabarka), `inhaca` 93,1 km (Ponta do Ouro), `easternmangroves` 111,2 km (Kite Beach, Dubaï), `tarrafal` 133,5 km (Sal Rei), `sidibousaid` 141,8 km (Tabarka), `mansourah` 161,4 km (Cala Rossa, Sicile), `adafoah` 305,1 km (Busua). Tous sont donc à plus de 3 km d'un spot existant.

**Abréviations** : OSM = OpenStreetMap, via `nominatim.openstreetmap.org` (consulté le 2026-12-14). FD = France Diplomatie, rubrique « Sécurité » des Conseils aux voyageurs, adresse `https://www.diplomatie.gouv.fr/fr/information-par-pays/<pays>/conseils-aux-voyageurs-securite`.

**Sécurité des pays (lu sur France Diplomatie le 2026-12-14)** — résumé utile à l'intégration :

| Pays | Ce que dit la page | Adresse |
|---|---|---|
| Tunisie | Zones de vigilance actualisées le 13/03/2026 : littoral en vigilance renforcée ; zones rouges et orange loin des côtes (frontières, monts de l'Ouest, sud désertique). « Éviter, de nuit, les déplacements […] dans des lieux désertés par le public (plage, parcs publics notamment) ». | https://www.diplomatie.gouv.fr/fr/information-par-pays/tunisie/conseils-aux-voyageurs-securite |
| Sénégal | Actualisé le 12/03/2026. « Sur la Grande Côte (de la banlieue nord de Dakar au lac Rose jusqu'au sud de Saint-Louis), la mer est dangereuse et souvent sans surveillance. S'y baigner comporte des risques, y compris pour d'excellents nageurs. Des noyades ont eu lieu. » Prudence aussi dans les lieux touristiques (côte de la Somone/Saly à Joal) : agressions. | https://www.diplomatie.gouv.fr/fr/information-par-pays/senegal/conseils-aux-voyageurs-securite |
| Cap-Vert | Actualisé le 05/03/2026. Tout le territoire en vigilance renforcée. « Il n'existe pas de dispositif de secours en mer au Cap-Vert » ; courants et vagues souvent fortes ; « de manière générale, la baignade n'est pas surveillée » ; pas de caisson de décompression dans l'archipel. | https://www.diplomatie.gouv.fr/fr/information-par-pays/cap-vert/conseils-aux-voyageurs-securite |
| Ghana | Actualisé le 05/03/2026. Côte en vigilance renforcée. « Plusieurs vols avec agressions et viols ont été signalés ces dernières années sur la plage de Kokrobite […] y compris en journée » ; « il est conseillé d'éviter de se rendre sur les plages isolées », surtout pour les femmes seules. | https://www.diplomatie.gouv.fr/fr/information-par-pays/ghana/conseils-aux-voyageurs-securite |
| Tanzanie | Actualisé le 13/03/2026. Région de Mtwara et frontière du Mozambique formellement déconseillées ; Lindi et Ruvuma déconseillées sauf raison impérative ; le reste (dont Zanzibar) en vigilance renforcée ; « éviter de se promener à pied la nuit, en particulier à Dar-Es-Salam, Zanzibar et Arusha ». | https://www.diplomatie.gouv.fr/fr/information-par-pays/tanzanie/conseils-aux-voyageurs-securite |
| Kenya | Actualisé le 25/09/2026. « La région côtière de l'océan Indien au nord de la ville de Malindi » est déconseillée sauf raison impérative ; partie continentale du comté de Lamu formellement déconseillée ; le reste en vigilance renforcée. | https://www.diplomatie.gouv.fr/fr/information-par-pays/kenya/conseils-aux-voyageurs-securite |
| Mozambique | Actualisé le 11/03/2026. Cabo Delgado (dont Pemba, Ibo, Quirimbas) et une partie de Nampula formellement déconseillés ; le reste en vigilance renforcée. « La baignade n'est en général pas surveillée au Mozambique, alors qu'elle est souvent dangereuse (courants forts, vagues en rouleaux). Il est conseillé aux baigneurs de rester le plus près possible des côtes. Des attaques de requins peuvent se produire exceptionnellement. » Saison cyclonique « généralement de décembre à mars ». | https://www.diplomatie.gouv.fr/fr/information-par-pays/mozambique/conseils-aux-voyageurs-securite |
| Madagascar | Actualisé le 10/03/2026. Tout le territoire en vigilance renforcée ; cyclones « entre janvier et avril ». | https://www.diplomatie.gouv.fr/fr/information-par-pays/madagascar/conseils-aux-voyageurs-securite |
| Émirats arabes unis | Actualisé le 17/07/2026 : « L'intégralité du pays est en zone de vigilance renforcée », sauf les îles Grande Tomb, Petite Tomb et Abou Moussa (formellement déconseillées). Recommandation de vérifier la sécurité des embarcations de tourisme. Dernière minute du 29/10/2026 : rester vigilant « compte tenu de la situation régionale ». | https://www.diplomatie.gouv.fr/fr/information-par-pays/emirats-arabes-unis/conseils-aux-voyageurs-securite ; https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/emirats-arabes-unis/ |
| Oman | Actualisé le 17/07/2026 : tout le pays en vigilance renforcée, « à l'exception des régions de Salalah, de Douqm et de Moussandam, où les déplacements sont déconseillés, sauf raison impérative ». Le gouvernorat de Mascate (fiche `bimmah`) n'est pas dans ces régions. | https://www.diplomatie.gouv.fr/fr/information-par-pays/oman/conseils-aux-voyageurs-securite |
| Jordanie | Page mise à jour le 30/10/2026 (zones du 22/07/2026) : « le nord-est du pays et la ville d'Aqaba et ses environs » sont déconseillés sauf raison impérative (tirs de missiles et de drones iraniens depuis le 17 juillet 2026), de même que « la zone frontalière avec les territoires palestiniens ». | https://www.diplomatie.gouv.fr/fr/information-par-pays/jordanie/conseils-aux-voyageurs-securite ; https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/jordanie/ |
| Israël | Actualisé le 13/03/2026 : « Il demeure déconseillé aux ressortissants français, sauf pour des raisons impératives, de se rendre en Israël », « y compris pour des visites touristiques et familiales ». | https://www.diplomatie.gouv.fr/fr/information-par-pays/israel-palestine/conseils-aux-voyageurs-securite |

---

## 1. `mansourah` — Plage de La Mansourah, Kélibia (Tunisie)

**Coordonnées** : 36.8524, 11.1259 = plage « المنصورة » (El Mansoura), OSM way 207959727 (`natural=beach`).
**Spot existant le plus proche** : Cala Rossa (Sicile), 161,4 km ; en Tunisie, Tabarka est plus loin encore.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Forteresse de Kélibia sur la colline qui domine la ville ; pointe nord-est du Cap Bon ; port de pêche ; juste au nord des quais, plages de sable blanc, fin et doux ; Petit Paris, petite crique de sable blanc aux eaux peu profondes et très claires ; de l'autre côté du promontoire rocheux, La Mansourah, plus longue, même sable clair et fin | https://www.lonelyplanet.fr/article/les-5-plus-belles-plages-de-tunisie (publié le 18/12/2025) |
| « Soft white sand tapers gently into blissfully clear-as-glass sea » ; plage préférée de Kélibia, bondée le week-end ; pour être seul, marcher vers le nord au-delà du Cap-Bon Kelibia Beach Hotel | https://www.lonelyplanet.com/points-of-interest/plage-de-la-mansoura/1584534 |
| Vacances à la plage en Tunisie : de juin à septembre | https://www.climatsetvoyages.com/climat/tunisie |
| Éviter de nuit les lieux désertés par le public (plages) | FD Tunisie (adresse ci-dessus) |

**Niveau** : « variable » (aucune source ne donne de niveau). **Sport** : baignade, déduite de la description de Lonely Planet (plage de sable, mer limpide en pente douce, « plage préférée » des habitants) ; aucune source lue ne décrit de surveillance.
**Réserves** : fiche fondée sur un seul éditeur (Lonely Planet, deux pages). La page 1001beach.com sur Kélibia n'a pas pu être lue (accès refusé) et n'est pas utilisée. Lonely Planet écrit « Mansourah » en français et « Mansoura » en anglais.
**Photo** : aucune. Les fichiers de la catégorie Commons « Beaches of Kelibia » (dont `Kelibia beach.jpg`, vignette regardée) sont légendés « plage de Kélibia » sans dire s'il s'agit de La Mansourah : non retenus.

---

## 2. `sidibousaid` — Plage de Sidi Bou Saïd (Tunisie)

**Coordonnées** : 36.8660, 10.3481 = « Plage Sidi Bou Saïd », OSM way 26251393 (`natural=beach`).
**Spot existant le plus proche** : Tabarka, 141,8 km.

| Fait | Source |
|---|---|
| Village aux maisons bleues à 20 km de Tunis ; plage au pied du village, au sud de la falaise, avec une petite marina ; accès par l'impasse Thameur (escalier de 365 marches, « mal entretenu, prudence ») ou par l'avenue de l'Environnement ; bien plus modeste que les plages de La Marsa ou de Gammarth, cadre spectaculaire ; la cabane Lucky Boy loue kayaks et paddles ; orientée à l'ouest, adossée à la falaise, appréciée au coucher du soleil ; stands de boissons et collations ; zone urbaine : ne pas laisser d'objets de valeur sans surveillance | https://www.lonelyplanet.fr/article/les-5-plus-belles-plages-de-tunisie |
| Saison de plage en Tunisie : juin à septembre (champ `season` du guide) | https://www.climatsetvoyages.com/climat/tunisie |

**Niveau** : « variable ». **Sports** : kayak et paddle seulement (location attestée par Lonely Planet) ; la baignade n'est pas citée telle quelle par la source, elle n'est donc pas listée.
**Réserves** : une seule source. Le nom du loueur (Lucky Boy) peut changer : la fiche le cite « selon Lonely Planet ».
**Photo** : aucune. Les fichiers trouvés sur Commons (`Sidi Bou Saïd 2022 11.jpg`, `Sidi Bou Said (27731774179).jpg`, vignettes regardées) montrent le village et ses rues, pas la plage ; la catégorie « Beaches of Sidi Bou Said » ne contient pas de photo utilisable.

---

## 3. `capserrat` — Cap Serrat (Tunisie)

**Coordonnées** : 37.2184, 9.2259 = « Plage Cap Serrat », OSM node 10585459509 (`natural=beach`), délégation de Sejnane, gouvernorat de Bizerte (d'après l'adresse OSM).
**Spot existant le plus proche** : Tabarka, 50,7 km.

| Fait | Source |
|---|---|
| Côte nord parmi les moins aménagées du pays ; plus de 240 km entre Tunis et la frontière algérienne, largement sauvage hors Bizerte et Tabarka ; Cap Serrat : large étendue de sable, quelques équipements essentiels, accès facile en voiture, eau claire « idéale pour la baignade et le snorkeling » ; auberge Le Pirate (chambres simples, poisson frais) | https://www.lonelyplanet.fr/article/les-5-plus-belles-plages-de-tunisie |
| Côte nord : mer assez chaude pour se baigner de juillet à septembre, « tout à fait fraîche, sinon froide, de décembre à mai » | https://www.climatsetvoyages.com/climat/tunisie |
| Éviter de nuit les lieux désertés par le public (plages) | FD Tunisie |

**Niveau** : « variable ».
**Réserves** : une seule source descriptive (Lonely Planet). Aucune source lue ne parle de surveillance ni de courants.
**Photo** : `Cap Serrat plage.jpg` — auteur : Smailtn — licence : CC BY-SA 4.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Cap_Serrat_plage.jpg). La plage de sable de Cap Serrat, les vagues et le cap sous un ciel nuageux. Vérifié : description du fichier « plage de cap serrat » (prise le 2019-11-10, 5152 × 3435 px), vignette regardée.

---

## 4. `yoff` — Plage de Yoff, Dakar (Sénégal)

**Coordonnées** : 14.7617, -17.4626 = « Malika Surf Camp », OSM way 333970001, bâtiment posé sur la plage de Yoff (la plage elle-même n'a pas d'objet nommé dans Nominatim). Les géotags des photos Commons de la plage (14.762, -17.458) concordent.
**Spot existant le plus proche** : Ngor Right, 5,1 km (vague différente, autre plage).

| Fait | Source |
|---|---|
| Beach break exposé, surf régulier ; meilleures saisons hiver et printemps ; vent offshore de sud-sud-est ; meilleure houle de nord-ouest ; gauches et droites ; parfois fréquenté ; aéroport Léopold-Sédar-Senghor à 4 km | https://www.surf-forecast.com/breaks/Yoff-Beach |
| Péninsule des Almadies : saison de surf d'octobre à avril, houle moyenne d'environ 4 pieds ; « Water pollution is often talked about in Dakar; it's best to book a local guide » | https://www.lonelyplanet.com/articles/best-places-to-surf-on-africas-atlantic-coast |
| Malika Surf Camp ouvert en 2010 « on sandy Yoff Beach, on the outskirts of Dakar » ; partenariat avec l'association des maîtres-nageurs de Yoff | https://www.yahoo.com/lifestyle/why-dakar-senegal-perfect-place-201448031.html (article de voyage repris par Yahoo) |
| Grande Côte : mer dangereuse et souvent sans surveillance | FD Sénégal |

**Niveau** : « variable ». Plusieurs résultats de recherche disent le spot bon pour les débutants (« no rocks or reefs »), mais la page d'origine (selamta.ethiopianairlines.com) n'était pas joignable le 2026-12-14 et la page Culture Trip n'a pas répondu : faute de page lue, le niveau débutant n'est pas écrit.
**Réserves** : Surf-forecast dit aussi, dans un second paragraphe automatique, que le mois le plus régulier est septembre (21 % de vagues propres) ; la fiche retient la saison éditoriale (hiver et printemps), qui concorde avec Lonely Planet. La mise en garde de France Diplomatie vise la Grande Côte « de la banlieue nord de Dakar au lac Rose » : Yoff est sur la côte nord de Dakar, la fiche la reprend par prudence.
**Photo** : `Do you see it? (5728181002).jpg` — auteur : Jeff Attaway — licence : CC BY 2.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Do_you_see_it%3F_(5728181002).jpg). Vue aérienne (cerf-volant) de la plage de Yoff, des lignes de vagues et du quartier. Vérifié : géolocalisation du fichier 14.762002, -17.457581 (à environ 500 m du point de la fiche), prise le 2011-05-15, 3234 × 2425 px, vignette regardée.

---

## 5. `tarrafal` — Praia do Tarrafal, Santiago (Cap-Vert)

**Coordonnées** : 15.2814, -23.7526 = « Praia do Tarrafal », OSM way 381203836 (`natural=beach`). Wikipédia donne 15.278, -23.752 pour la ville.
**Spot existant le plus proche** : Sal Rei — Praia de Estoril (Boa Vista), 133,5 km.

| Fait | Source |
|---|---|
| Port de pêche de la côte nord-ouest de Santiago ; ville au bord de la Baía de Tarrafal, au pied du Monte Graciosa (643 m) | https://en.wikipedia.org/wiki/Tarrafal,_Cape_Verde |
| « A beautiful sand beach that is good for swimming » ; les agences proposent kayak de mer, surf, canyoning ; aluguer depuis Praia : environ 3 h 30 | https://en.wikivoyage.org/wiki/Tarrafal |
| À environ 70 km de Praia ; aluguer au marché de Sucupira ; sable blanc et eau très claire ; deux zones (Mar di Baxu et la grande plage) ; pêcheurs qui rentrent tôt le matin ; plongée et snorkeling à Ponta d'Atum (grottes sous-marines), centre de plongée | https://www.barcelo.com/guia-turismo/en/cape-verde/praia-cabo-verde/things-to-do/tarrafal/ (guide du groupe hôtelier Barceló : cité avec réserve) |
| Mer à Praia : environ 23 °C en hiver et au printemps, « encore acceptable pour la baignade » | https://www.climatsetvoyages.com/climat/cap-vert |
| Pas de secours en mer, baignade en général non surveillée, courants et vagues fortes, pas de caisson de décompression | FD Cap-Vert |

**Niveau** : « variable ».
**Réserves** : Barceló est un site commercial ; ses superlatifs (« la plus belle plage de l'île ») ne sont pas repris. Le surf, le windsurf et le kitesurf sont cités par Wikivoyage pour « la côte voisine », pas pour la plage : ils ne sont pas listés. Aucune saison n'est écrite dans le guide (« À vérifier localement »).
**Photo** : `Tarrafal Beach (21).jpg` — auteur : Ji-Elle — licence : CC BY-SA 3.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Tarrafal_Beach_(21).jpg). La plage de sable de Tarrafal, la baie avec des bateaux au mouillage et le relief au fond. Vérifié : description du fichier « Plage de sable de Tarrafal (île de Santiago, Cap-Vert) », catégorie « Tarrafal Beach », 3648 × 2736 px, image utilisée par l’article Wikipédia anglais sur Tarrafal, vignette regardée.

---

## 6. `capethreepoints` — Cape Three Points (Ghana)

**Coordonnées** : 4.7398, -2.0917 = « Cape Three Points », OSM node 443416530 (`place=locality`). Le géotag de la photo (4.7400, -2.0916) concorde.
**Spot existant le plus proche** : Busua, 18,1 km.

| Fait | Source |
|---|---|
| Point le plus au sud du Ghana ; surnom « the land nearest nowhere » (terre la plus proche de 0° de latitude, de longitude et d'altitude) ; route inégale que les orages peuvent couper ; grande plage de sable blanc, quelques petites criques ; « rough waters keep most swimmers at bay, the waves are suitable for intermediate and experienced surfers » ; mise en garde générale : marées et courants imprévisibles sur la côte du Ghana | https://www.lonelyplanet.com/articles/best-beaches-in-ghana |
| Point break exposé qui a en général des vagues ; optimum au printemps ; vent offshore de nord-est ; houle de sud-sud-ouest ; rarement fréquenté ; « watch out for rocks » | https://www.surf-forecast.com/breaks/Cape-Three-Points |
| Saison principale de surf au Ghana : mai à octobre | https://www.lonelyplanet.com/articles/best-places-to-surf-on-africas-atlantic-coast |

**Niveau « intermediaire »** : Lonely Planet écrit que les vagues conviennent aux surfeurs intermédiaires et expérimentés. Région « Western Region » : adresse OSM (« Ahanta West Municipal District, Western Region, Ghana »).
**Réserves** : Surf-forecast donne l'optimum « au printemps » (et novembre dans son paragraphe statistique) alors que Lonely Planet donne mai-octobre pour le pays : la fiche cite la saison nationale de Lonely Planet et ne tranche pas pour le spot.
**Photo** : `Cape Three Points Lighthouse 1875.jpg` — auteur : Friedmut Abel — licence : CC BY-SA 4.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Cape_Three_Points_Lighthouse_1875.jpg). Cocotiers, rochers et ruine du premier phare (1875) au cap, avec la mer en arrière-plan. Vérifié : géolocalisation du fichier 4.740036, -2.091643 (identique au point de la fiche), prise le 2015-01-02, 3968 × 2976 px, vignette regardée. La photo montre le cap, pas la vague elle-même.

---

## 7. `adafoah` — Ada Foah — Cocoloco Beach (Ghana)

**Coordonnées** : 5.7816, 0.6332 = ville d'Ada Foah, OSM node 910448882 (`place=town`) ; Wikipédia donne 5.783, 0.633. **Précision : localité**, la plage Cocoloco elle-même n'a pas d'objet nommé dans Nominatim.
**Spot existant le plus proche** : Busua, 305,1 km.

| Fait | Source |
|---|---|
| Petite plage propre entourée de cocotiers, secteur d'Ada Foah, environ 110 km à l'est d'Accra ; estuaire de la Volta ; oiseaux (goélands, aigrettes, sternes) ; tortues marines qui pondent en novembre et décembre ; lamantin possible ; eau bonne pour la baignade, brise de mer adaptée à la planche à voile et à la voile ; marché d'Ada Foah le mercredi et le samedi ; équipements minimes, bungalows, camping autorisé ; mise en garde générale sur les marées et les courants | https://www.lonelyplanet.com/articles/best-beaches-in-ghana |
| Ada Foah : ville où la Volta rejoint l'Atlantique, plages bordées de palmiers et îles d'estuaire | https://en.wikipedia.org/wiki/Ada_Foah |
| Éviter les plages isolées, surtout pour les femmes seules | FD Ghana |

**Niveau** : « variable ».
**Réserves** : une seule source descriptive (Lonely Planet). Coordonnées à l'échelle de la ville, d'où le nom de fiche « Ada Foah — Cocoloco Beach » (la ville d'abord). La photo retenue est légendée « Palm-lined Ada Foah beaches » sans préciser Cocoloco : la légende de la fiche dit donc seulement « à Ada Foah ». Si la règle « la photo montre le lieu lui-même » doit s'entendre au sens strict de Cocoloco Beach, retirer la photo et `photoContext`. Région « Grand Accra » : adresse OSM (« Ada East District, Greater Accra Region »).
**Photo** : `Ada Foah Beach 1.jpg` — auteur : Philip Nalangan — licence : CC BY 4.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Ada_Foah_Beach_1.jpg). Une plage de sable bordée de cocotiers à Ada Foah. Vérifié : légende du fichier « Palm-lined Ada Foah beaches at Greater Accra Region, Ghana », catégorie « Beaches of Ada Foah », prise le 2023-12-17, 5706 × 3804 px, vignette regardée. RÉSERVE : le fichier ne dit pas qu’il s’agit de Cocoloco Beach ; la légende de la fiche dit donc seulement « à Ada Foah ».

---

## 8. `chumbe` — Chumbe Island Coral Park (Zanzibar, Tanzanie)

**Coordonnées** : -6.2775, 39.1831 = article Wikipédia (https://en.wikipedia.org/wiki/Chumbe_Island).
**Spot existant le plus proche** : Paje, 38,9 km.

| Fait | Source |
|---|---|
| Île privée du canal de Zanzibar ; en 1992 le récif frangeant de l'ouest a été officiellement fermé à la pêche, aux bateaux et à la plongée ; Chumbe Island Coral Park déclaré en 1994 | https://en.wikipedia.org/wiki/Chumbe_Island |
| Parc marin de gestion privée au large de Stone Town, côte ouest de Zanzibar ; accès en bateau seulement ; nuit dans l'un des 7 bungalows ou excursion à la journée (9 h 30-17 h) gérée par le parc, confirmée 4 jours à l'avance, 120 $ déjeuner compris ; bateau au départ du Jungle Paradise Beach Resort, à 15 minutes environ au sud de Stone Town ; récif à 100-200 m de la plage, 1 à 4 m de fond ; léger courant sud-nord ; dangers : raies pastenagues, oursins, poissons-scorpions ; niveau « accessible aux débutants et aux enfants » | https://www.snorkeling-report.com/fr/spot/snorkeling-chumbe-island-coral-park/ |
| Snorkeling guidé d'environ une heure, matériel fourni, débutants bienvenus ; récif = sanctuaire protégé ; au moins 59 genres de coraux durs, plus de 500 espèces de poissons de récif, tortues imbriquées et vertes, requins à pointes noires ; code de conduite UNEP/Green Fins demandé à tous | https://chumbeisland.com/activities/ |

**Niveau « debutant »** : Snorkeling Report classe le spot dans son niveau accessible aux débutants et aux enfants ; le parc écrit accueillir « snorkelling newcomers » avec ses guides.
**Réserves** : Snorkeling Report conseille le snorkeling à marée basse ; un résultat de recherche (page AFAR, non ouverte) dit au contraire que le snorkeling n'est permis qu'autour de la marée haute. Faute d'avoir lu la seconde page, la fiche ne donne aucune consigne de marée et renvoie aux guides du parc. Le prix (120 $) n'est pas repris dans la fiche. Saison : « À vérifier localement ».
**Photo** : `Impressions of Chumbe Island (8).jpg` — auteur : Zenith4237 — licence : CC BY-SA 4.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Impressions_of_Chumbe_Island_(8).jpg). Vue plongeante sur la forêt de l’île, un toit de palme et le lagon turquoise avec quelques bateaux, sous un ciel couvert. Vérifié : description « Impressions of Chumbe Island, Tanzania », géolocalisation du fichier -6.280145, 39.177217 (sur l’île), prise le 2018-08-25, 6720 × 4480 px, vignette regardée.

---

## 9. `jambiani` — Jambiani (Zanzibar, Tanzanie)

**Coordonnées** : -6.3219, 39.5468 = village de Jambiani, OSM node 468430644 (`place=village`), en bord de plage.
**Spot existant le plus proche** : Paje, 6,2 km (autre village, autre plan d'eau ; IKSurfmag dit 7 km).

| Fait | Source |
|---|---|
| Village de pêcheurs à 7 km de Paje, mêmes conditions, « astonishingly uncrowded » ; vent de mi-juin à mi-septembre et de décembre à mi-mars, plus constant en juillet, août, janvier et février ; toujours side shore ; eau plate à marée basse, vagues à marée haute ; eau à 25/26 °C en hiver et 27-29 °C en été, pas de combinaison ; Uhuru Beach : lagon au fond de sable, « very few dangers », deux fermes d'algues faciles à éviter ; « Never go to the reef alone, and only go if you know you could swim back from the reef! » | https://www.iksurfmag.com/travel-guides/africa/tanzania/jambiani |
| Éviter de se promener à pied la nuit à Zanzibar | FD Tanzanie |

**Niveau** : « variable » (IKSurfmag ne donne pas de niveau global ; il dit seulement que les vagues du récif peuvent être grosses pour un débutant complet).
**Réserves** : une seule source descriptive. Les oursins cités par un autre site (The Kitespot, non ouvert) ne sont pas repris.
**Photo** : `Aquakulturen Rotalgen Sansibar 2.jpg` — auteur : Leyo — licence : CC BY-SA 2.5 CH (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Aquakulturen_Rotalgen_Sansibar_2.jpg). Le lagon de Jambiani à marée basse, avec les piquets d’une ferme d’algues et deux personnes au travail, sous un ciel bleu. Vérifié : description du fichier « Aquacultures of red algae (Eucheuma sp.), Jambiani, Zanzibar, Tanzania », catégorie « Jambiani », octobre 2009, 2816 × 1758 px, vignette regardée.

---

## 10. `malindi` — Parc marin de Malindi (Kenya)

**Coordonnées** : -3.2556, 40.1433 = article Wikipédia (https://en.wikipedia.org/wiki/Malindi_Marine_National_Park). Wikivoyage place « Malindi Marine Park Beach » vers -3.252, 40.13 : cohérent.
**Spot existant le plus proche** : Watamu, 17,9 km.

| Fait | Source |
|---|---|
| Plus ancienne aire marine protégée du Kenya, créée en 1968 ; réserve de biosphère de l'UNESCO en 1979 ; s'étend au sud de la ville de Malindi depuis le pilier de Vasco de Gama ; récifs frangeants, jardins de corail de lagon abrité, herbiers, mangroves ; dauphins à bosse, tortues, raies, requins de récif ; lagons calmes pour snorkeling, plongée, baignade ; sports cités : voile, windsurf, kitesurf, kayak, jet-ski ; à environ 5 km de Malindi par Casuarina Road | https://kws.go.ke/park/malindi-marine-national-park-reserve/ |
| À environ 118 km au nord de Mombasa ; géré par le Kenya Wildlife Service | https://en.wikipedia.org/wiki/Malindi_Marine_National_Park |
| Près de Malindi, la mer est souvent « coffee brown » à cause de la rivière Sabaki | https://en.wikivoyage.org/wiki/Malindi |
| Mer jamais sous 25 °C ; meilleurs mois août et septembre (les plus secs de la saison fraîche, brise vive qui peut agiter un peu la mer) ; de décembre à mars beau temps et mer plus calme | https://www.climatsetvoyages.com/climat/kenya/malindi |
| Côte au nord de la ville de Malindi déconseillée sauf raison impérative | FD Kenya |

**Niveau** : « variable ».
**Réserves** : le parc est au SUD de Malindi, donc hors de la zone orange de France Diplomatie (« au nord de la ville de Malindi »), mais à quelques kilomètres seulement de sa limite : la fiche le dit en premier danger. Windsurf et kitesurf sont cités par le KWS mais ne sont pas listés dans `sports` (liste gardée courte : snorkeling, plongée, baignade, kayak).
**Photo** : `Malindi Marine National Park. Малинди, Кения - panoramio.jpg` — auteur : Николай Максимович — licence : CC BY 3.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Malindi_Marine_National_Park._Малинди,_Кения_-_panoramio.jpg). Eau claire peu profonde, boutre à voile et plage bordée d’arbres dans le parc marin. Vérifié : description du fichier « Malindi Marine National Park. Малинди, Кения » (Panoramio, prise le 2011-01-20, licence contrôlée par le robot de Commons), 4000 × 2396 px, vignette regardée.

---

## 11. `inhaca` — Île d'Inhaca (Mozambique)

**Coordonnées** : -26.0032, 32.9182 = village d'Inhaca, OSM node 2573423072 (`place=village`), sur la côte ouest de l'île. Wikipédia donne -26.017, 32.950 pour l'île.
**Spot existant le plus proche** : Ponta do Ouro, 93,1 km.

| Fait | Source |
|---|---|
| « Since 1965, much of Inhaca and the surrounding waters have been protected as marine and forest reserves » ; droit d'entrée perçu au débarcadère du ferry ou compris dans les excursions | https://www.lonelyplanet.com/points-of-interest/inhaca-island-marine-reserve-system/1545194 |
| À l'entrée de la baie de Maputo, à environ 32 km de la capitale ; récifs de Barreira Vermelha et de Ponta Torres pour le snorkeling et la plongée (poissons, tortues, parfois dauphins ou baleines) ; station de biologie maritime fondée en 1951, avec musée ; Ilha dos Portugueses à moins de 2 km au nord-ouest, inhabitée ; ferry public ou vedettes rapides depuis Maputo, une à deux heures | https://www.routard.com/fr/guide/afrique/mozambique/province-de-maputo/ilha-de-inhaca |
| À Ponta Torres, un courant de marée (« tidal race ») large de 500 m sépare l'île de la presqu'île de Machangulo | https://en.wikipedia.org/wiki/Inhaca_Island |
| Baignade non surveillée, courants forts, rouleaux, rester près des côtes ; attaques de requins exceptionnelles ; saison cyclonique de décembre à mars | FD Mozambique |

**Niveau** : « variable ».
**Réserves** : le Routard donne 42 km² pour l'île et Wikipédia 52 km² : la superficie n'est pas écrite. Le Routard rattache l'île au parc national de Maputo (2021) ; non repris, faute de seconde source lue. La mention des requins est une phrase générale de France Diplomatie sur le pays, pas un fait propre à Inhaca : elle est écrite telle quelle, attribuée.
**Photo** : aucune. `Inhaca - Ponte Inhaca.jpg` (vignette regardée) montre la jetée avec des déchets au premier plan ; les autres fichiers des catégories « Inhaca » et « Beaches of Inhaca » sont des bâtiments, des cartes ou des images trop petites.

---

## 12. `nosyiranja` — Nosy Iranja (Madagascar)

**Coordonnées** : -13.5917, 47.8162 = Nosy Iranja Be, OSM relation 10583144 (`place=islet`).
**Spot existant le plus proche** : Nosy Tanikely, 47,5 km.

| Fait | Source |
|---|---|
| Au sud-ouest de l'archipel de Nosy Be ; deux îlots, Nosy Iranja Be et Nosy Iranja Kely, reliés par un banc de sable d'environ un à deux kilomètres découvert à marée basse ; « île aux tortues » : ponte des tortues vertes et imbriquées, tortues souvent près des plages ; baignade, plongée libre et plongée bouteille sur des fonds riches en coraux ; village de pêcheurs et phare métallique de 1909 sur Iranja Be ; Iranja Kely privée, accès restreint ; bateau seulement, 1 h 30 à 2 h depuis Nosy Be ; baleines à bosse entre juillet et octobre ; saison cyclonique de novembre à avril pouvant perturber les traversées | https://www.routard.com/fr/guide/afrique/madagascar/diego-suarez-antsiranana-et-sa-region/ile-de-nosy-iranja |
| Deux îlots reliés par un banc de sable de 2 km, à 47 km au sud-ouest de Nosy Be ; accès en bateau seulement ; site de ponte des tortues ; saison optimale de mai à octobre (saison sèche) | https://www.fairmoove.fr/guide-voyage/madagascar/iles-plages/iles-nord-ouest/nosy-iranja (guide d'une agence de voyages : cité avec réserve) |

**Niveau** : « variable » (FairMoove écrit « idéal pour tous niveaux, familles » : source commerciale, non retenue pour fixer un niveau).
**Réserves** : durée de traversée contradictoire (Routard : 1 h 30 à 2 h ; FairMoove : 1 h à 1 h 30) : la fiche garde la plus longue. Saison cyclonique : novembre à avril selon le Routard, « entre janvier et avril » selon France Diplomatie : la fiche garde la plus large. L'attribution du phare aux ateliers Eiffel (Routard) n'est pas reprise. Il n'existe pas d'article Wikipédia (fr ou en) sur l'île.
**Photo** : `Nosy Iranja 097.jpg` — auteur : tato grasso — licence : CC BY 3.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Nosy_Iranja_097.jpg). Le banc de sable qui relie les deux îlots, vu depuis une hauteur, avec des pirogues au premier plan. Vérifié : description du fichier « Nosy Iranja, Madagascar », catégorie « Nosy Iranja », prise le 2015-10-12, 3008 × 2000 px, vignette regardée.

---

## 13. `khorfakkan` — Shark Island, Khor Fakkan (Émirats arabes unis) — monde `as`

**Coordonnées** : 25.3535, 56.3779 = îlot « Jazirat Khor Fakkan », OSM way 13854617 (`place=islet`), que Nominatim renvoie pour « Shark Island, Sharjah ».
**Spot existant le plus proche** : Snoopy Island — Al Aqah, 15,5 km.

| Fait | Source |
|---|---|
| Petit îlot rocheux au large de Khor Fakkan, officiellement « Sira Khorfakkan » ; snorkeling, plongée et baignade ; requins à pointes noires du côté est ; jardins d'anémones et tortues en snorkeling ; murènes, raies, poissons-anges d'Arabie en plongée (d'après le Sharjah International Marine Sports Club) ; centres de plongée sur la plage de Khor Fakkan (location de palmes, masques, tubas, traversée) ; bateliers privés à 25 dirhams par adulte | https://gulfnews.com/living-in-uae/ask-us/take-a-dh25-boat-trip-to-shark-island-in-khorfakkan-1.1732718134924 |
| Plage de Khor Fakkan : 2,5 km de rivage et de corniche réaménagés ; Shark Island à une courte traversée du côté sud-est de la baie ; coraux, snorkeling ; plongeurs venus voir les requins à pointes noires | https://www.thenationalnews.com/travel/2023/03/10/nine-things-to-see-and-do-in-khor-fakkan-from-waterfalls-and-beaches-to-mountainous-hikes |
| Émirats : mer baignable toute l'année ; meilleur moment l'hiver (décembre à février) ; pour la baignade, mars et novembre | https://www.climatsetvoyages.com/climat/emirats-arabes-unis |
| Vigilance renforcée sur tout le pays ; vérifier la sécurité des embarcations | FD Émirats arabes unis |

**Niveau** : « variable ».
**Réserves** : le prix de 25 dirhams vient d'un article de presse non daté dans la fiche : « vérifie le prix sur place ». La présence de requins à pointes noires est l'attraction décrite par les deux journaux ; aucune source lue ne parle d'incident.
**Photo** : aucune. Aucun fichier Commons trouvé n'est identifié comme Shark Island ; `Khor Fakkan Coral Reef.jpg` porte un filigrane commercial, les autres montrent la plage ou la ville (vignettes regardées).

---

## 14. `easternmangroves` — Eastern Mangroves, Abou Dabi (Émirats arabes unis) — monde `as`

**Coordonnées** : 24.4464, 54.4386 = « Eastern Mangroves Promenade », OSM way 392067529, point de départ des kayaks ; le parc « Eastern Mangrove Lagoon National Park » est l'objet OSM way 393095013 (24.4529, 54.4090).
**Spot existant le plus proche** : Kite Beach — Dubaï, 111,2 km.

| Fait | Source |
|---|---|
| Départ en kayak de la promenade de l'hôtel Eastern Mangroves ; zone protégée ; palétuvier gris (Avicennia marina), 3 à 5 m de haut ; chenal où l'eau fait moins de deux pieds (60 cm) ; bancs de petits poissons, crabes noirs ; flamants roses, aigrettes, hérons, cormorans ; loueurs sur la promenade, kayak simple, double ou familial à partir de 160 dirhams les deux heures, dans l'« Eastern Mangrove Lagoon National Park » ; « Previous kayaking experience is not required; safety briefings […] are given by the guides » | https://gulfnews.com/travel/kayaking-in-the-sunset-in-abu-dhabis-eastern-mangroves-1.2293806 |
| Émirats : canicule de nombreux mois, meilleur moment l'hiver (décembre à février) | https://www.climatsetvoyages.com/climat/emirats-arabes-unis |
| Vigilance renforcée sur tout le pays | FD Émirats arabes unis |

**Niveau « debutant »** : Gulf News écrit qu'aucune expérience préalable du kayak n'est requise et que les guides donnent consignes et briefing.
**Réserves** : une seule source descriptive (article de presse) ; le prix peut avoir changé. Les dauphins et dugongs « couramment observés » selon l'article ne sont pas repris (affirmation jugée trop forte pour une seule source).
**Photo** : `Eastern Mangroves, Abu Dhabi.jpg` — auteur : Slywire — licence : CC BY-SA 4.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Eastern_Mangroves,_Abu_Dhabi.jpg). Les pontons de la promenade avec des kayaks de couleur, le chenal et la mangrove au fond. Vérifié : description du fichier (« the docks at the Eastern Mangroves in Abu Dhabi, UAE, from which tourist water and kayak… »), géolocalisation 24.446897, 54.438014 (à moins de 100 m du point de la fiche), prise le 2020-12-04, 4032 × 3024 px, vignette regardée.

---

## 15. `bimmah` — Bimmah Sinkhole, Hawiyat Najm (Oman) — monde `as`, `waterType: inland`

**Coordonnées** : 23.0361, 59.0719 = article Wikipédia (https://en.wikipedia.org/wiki/Bimmah_Sinkhole).
**Spot existant le plus proche** : Wadi Shab — Tiwi, 28,2 km.

| Fait | Source |
|---|---|
| Dépression remplie d'eau dans le calcaire, gouvernorat de Mascate, sur la route de Sour, quelques kilomètres avant Tiwi ; parc Hawiyat Najm clôturé avec toilettes et escalier ; eau turquoise ; à environ 600 m de la mer, entre Dibab et Bimmah ; formé par l'effondrement de la couche de surface après dissolution du calcaire ; croyance locale en une météorite, d'où le nom arabe (« le puits profond de l'étoile ») ; profondeur d'environ 20 m | https://en.wikipedia.org/wiki/Bimmah_Sinkhole |
| Eau bleu-vert, saumâtre, qui « invites a swim and a snorkel » ; profondeur « still uncertain » ; au bord de la route côtière 17 (tronçon Mascate-Sour), près de Dibab ; suivre les panneaux « Hawiyat Najm Park » ; toilettes mais ni vestiaires ni autres équipements ; lieu de pique-nique ombragé et fréquenté | https://www.lonelyplanet.com/points-of-interest/sinkhole-park/1602484 |
| Escalier en béton jusqu'au fond ; les touristes sont « welcome to take a dip » | https://timesofoman.com//article/120699-we-love-oman-emerald-green-waters-and-serene-surroundings-of-bimmah-sinkhole |
| Oman : meilleur moment l'hiver (décembre à février) | https://www.climatsetvoyages.com/climat/oman |
| Région de Mascate hors des zones déconseillées | FD Oman |

**Niveau** : « variable ».
**Réserves** : dimensions contradictoires (Wikipédia : 50 m sur 70 m ; Lonely Planet : 40 m sur 20 m) : aucune dimension n'est écrite. Profondeur : « incertaine » (Lonely Planet) contre « environ 20 m » (Wikipédia, qui cite aussi un chiffre marqué « source peu fiable ») : la fiche donne les deux, attribués. Les sauts depuis les parois, décrits par Lonely Planet et le Times of Oman, ne sont pas repris (pas de conseil de sécurité sourcé). Distance de Mascate (120 km selon le Times of Oman) non reprise.
**Photo** : `Bimmah sinkhole 2019.jpg` — auteur : Ekrem Canli — licence : CC BY-SA 4.0 (Wikimedia Commons, https://commons.wikimedia.org/wiki/File:Bimmah_sinkhole_2019.jpg). Le gouffre vu d’en haut : eau turquoise, baigneurs, escalier et parc au bord. Vérifié : description du fichier « Bimmah sinkhole (Hawiyat Najm), Oman », catégorie « Hawiyat Najm », prise le 2019-04-17, 4608 × 3456 px, vignette regardée.

---

## Écartés

| Lieu envisagé | Pourquoi il n'est pas dans le lot |
|---|---|
| **Jordanie : épave du Cedar Pride et plages d'Aqaba, rive jordanienne de la mer Morte** | France Diplomatie (page du 30/10/2026) classe « la ville d'Aqaba et ses environs » en zone déconseillée sauf raison impérative, à cause des tirs de missiles et de drones iraniens depuis le 17 juillet 2026, ainsi que « la zone frontalière avec les territoires palestiniens » (dont relève la rive de la mer Morte). Rien n'a été ajouté en Jordanie. **À signaler** : la fiche existante `aqaba` est dans cette zone. |
| **Israël : plages de Tel-Aviv (surf, paddle), parc sous-marin de Césarée, lac de Tibériade** | France Diplomatie (13/03/2026) : « Il demeure déconseillé […] sauf pour des raisons impératives, de se rendre en Israël », y compris pour le tourisme ; missiles et drones « sur l'ensemble du territoire et notamment la région de Tel Aviv ». Rien n'a été ajouté. **À signaler** : les fiches existantes `eilat` et `einbokek` sont concernées. |
| **Oman : Musandam, Salalah, Duqm** | Régions déconseillées sauf raison impérative (France Diplomatie, 17/07/2026). Aucun ajout dans ces régions. **À signaler** : la fiche existante `musandam` est concernée. |
| **La Réunion** | Consigne du lot : risque requin et arrêtés préfectoraux, fiches du lot précédent déjà en attente. Rien n'a été cherché ni ajouté. |
| **Mozambique : Pemba, archipel des Quirimbas, Ibo** | Province du Cabo Delgado et îles formellement déconseillées (France Diplomatie). |
| **Kenya : toute la côte au nord de la ville de Malindi** | Zone déconseillée sauf raison impérative (France Diplomatie, 25/09/2026). |
| **Ghana : Kokrobite (surf, près d'Accra)** | France Diplomatie y signale « plusieurs vols avec agressions et viols […] y compris en journée » ; Lonely Planet y note aussi des vols fréquents. Écarté au profit de Cape Three Points et d'Ada Foah. |
| **Ghana : Bojo Beach** | Bien décrite par Lonely Planet (île de sable, pirogue sur la Densu, familles), mais gardée en réserve pour ne pas mettre trois fiches fondées sur le même article. Candidate pour un prochain lot. |
| **Namibie : Swakopmund (Tiger Reef, Vineta Point)** | Surf-forecast cite « sharks » parmi les dangers des deux vagues, sans autre source pour le vérifier ; Lonely Planet dit les plages de Namibie « pas idéales pour la baignade » (courant de Benguela, eaux glaciales, courants forts). Sujet requin non vérifiable : écarté, comme le demandent les règles. |
| **Namibie : kayak avec les otaries à Pelican Point (Walvis Bay)** | Seules des pages de voyagistes et de billetterie ont été trouvées ; pas de source indépendante lue. |
| **Sénégal : lagune de la Somone** | Les résultats de recherche (Routard, lepetitjournal.com, au-senegal.com ; pages non ouvertes) parlent d'une aire protégée de mangrove que l'on visite en pirogue : rien n'y atteste le kayak, le paddle ou la baignade, donc aucun sport de la liste et pas de fiche. France Diplomatie appelle aussi à la prudence sur la côte de la Somone/Saly (agressions). |
| **Sénégal : plage du Virage (Dakar)** | Surf-forecast (https://www.surf-forecast.com/breaks/Le-Virage) y décrit un reef « sometimes crowded » où « Rocks are a hazard ». Yoff, beach break sur une plage de sable, a été préféré. |
| **Cap-Vert : São Pedro (São Vicente), nage avec les tortues** | Seules des pages de billetterie trouvées. |
| **Cap-Vert : Santa Maria (Sal)** | Même ville que les fiches existantes Kite Beach et Ponta Preta (toutes deux à Santa Maria d'après leurs coordonnées) : risque de doublon, non recherché. |
| **Maurice : île aux Cerfs** | Wikipédia et Wikivoyage lus : ils parlent de « sports nautiques » et de parachute ascensionnel sans attester clairement la baignade ou le snorkeling ; le reste des sources était commercial. Pays déjà pourvu (6 fiches). |
| **Tunisie : Hammamet, Mahdia** | Wikivoyage (fr et en) trop mince pour une fiche solide ; pour Mahdia, Lonely Planet décrit surtout le promontoire du Cap Afrique et ses vestiges, sans sport nautique clairement attesté. Kélibia, Sidi Bou Saïd et Cap Serrat, mieux décrits, ont été préférés. |
| **Tunisie : Ras Rmel (Djerba)** | Décrite par Lonely Planet comme zone humide à flamants roses, sans sport nautique attesté ; Djerba existe déjà. |

## Doutes restants

- Plusieurs fiches reposent sur une seule source descriptive (Lonely Planet pour les trois fiches de Tunisie et les deux du Ghana, IKSurfmag pour Jambiani, Gulf News pour Eastern Mangroves) : faits attribués dans le texte, à recouper avant promotion.
- Le Routard (Inhaca, Nosy Iranja) publie des pages au ton générique ; les faits repris sont recoupés quand c'était possible (Lonely Planet, Wikipédia, FairMoove).
- Prix cités (25 et 160 dirhams) : articles de presse, à vérifier sur place.
- Contexte régional de 2026 au Moyen-Orient : les deux fiches des Émirats et celle d'Oman sont en « vigilance renforcée », pas en zone déconseillée, à la date du 2026-12-14 ; à relire avant publication.
