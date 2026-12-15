# Sources — lot « c » du 14 décembre 2026, zone « ocean-indien-afrique »

Toutes les pages citées ici ont été ouvertes et lues le **2026-12-14**. Les champs `desc`, `tip` et `dangers` de `spots.cjs`, ainsi que les champs `vibe`, `respect` et `season` de `guides.json`, s’appuient seulement sur ces pages. Le niveau vaut « variable » quand aucune source n’en donne un ; sinon, la justification est donnée fiche par fiche.

**17 fiches** : Maurice 4, Tunisie 3, Égypte 3, Seychelles 2, Sénégal 2, Polynésie française 3.

**Doublons.** Aucun des 17 identifiants n’existe dans `data/catalog.json` ni dans `data/legacy-bonus-spots.json` (ce dernier ne contient que `bonus-0` à `bonus-43`). Toutes les fiches sont à plus de 3 km du spot existant le plus proche (distance de haversine calculée sur les coordonnées du catalogue). La plus proche est `ileauxbenitiers`, à 5,8 km du Morne.

**Coordonnées : réserve générale.** Le brief demande des coordonnées venant de Wikipédia ou d’OpenStreetMap (Nominatim). Aujourd’hui, Nominatim a répondu HTTP 629 (trop de requêtes), et je ne l’ai pas contourné. Quand Wikipédia donne des coordonnées pour le lieu, ce sont elles qui sont utilisées. Sinon, les coordonnées viennent de la carte du site source (Snorkeling Report, IKSurfmag, Unplug, Wikivoyage), ce qui est indiqué fiche par fiche. **Ces coordonnées-là sont à revérifier sur OSM** au moment de l’intégration.

**Photos.** **Aucune photo n’est livrée** (`photos.json` vaut `{}`, et aucune fiche n’a de `photoContext`). Le coordinateur a demandé d’arrêter d’interroger Commons avant que j’aie pu ouvrir la page des fichiers et regarder les vignettes. Pour chaque fiche, j’indique les fichiers et catégories Commons prometteurs que j’avais repérés. Dimensions, licence et auteur viennent de l’API (`extmetadata`) et n’ont **pas** été vérifiés sur la page du fichier.

**Abréviations.** SR = Snorkeling Report (`https://www.snorkeling-report.com/spot/snorkeling-<slug>/`) ; C&V = Climats et Voyages ; FD = France Diplomatie, rubrique « Sécurité » des Conseils aux voyageurs (`https://www.diplomatie.gouv.fr/fr/information-par-pays/<pays>/conseils-aux-voyageurs-securite`).

## Conseils aux voyageurs (France Diplomatie, lus le 2026-12-14)

| Pays | Ce que dit la page | Couleur des zones de mes spots | Adresse |
|---|---|---|---|
| Tunisie | Mise à jour le 01/12/2026, zones du 13/03/2026. **Rouge** : l’extrême Sud saharien et les massifs de l’Ouest (Chambi, Selloum, Semema, Mghila, Orbata). **Orange** : la zone désertique au sud et à l’est de la ligne Bir Rijm Maatoug – Borj Bourguiba – Ben Guerdane, les alentours des monts, et une bande de 5 km le long de la frontière algérienne dans les gouvernorats de Jendouba et du Kef. Le reste du pays est en **jaune** (vigilance renforcée). La page conseille d’« éviter, de nuit, … lieux désertés par le public (plage, parcs publics notamment) ». Elle signale des agressions racistes dans le Grand Tunis, à Sfax et à Gabès. | Hammamet, Mahdia, Sidi Ali El Mekki : **jaune** | https://www.diplomatie.gouv.fr/fr/information-par-pays/tunisie/conseils-aux-voyageurs-securite |
| Égypte | Mise à jour le 21/09/2026, zones du 05/03/2026. **Rouge** : le nord du Sinaï (au nord de la ligne Suez–Taba), la frontière libyenne et la frontière soudanaise. **Orange** : une partie du désert occidental. Le reste du pays est en **jaune**. Sur la côte du sud du Sinaï (Charm el-Cheikh, Dahab, Taba, Nuweiba), la page conseille de privilégier les hôtels sécurisés. Pour la plongée, elle demande la prudence et liste les caissons de décompression : Hourghada 2, El Gouna 1, Safaga 1, Marsa Alam 1, Charm el-Cheikh 2, Dahab 2. Elle note que « la mer Rouge abrite une population de requins, dont certaines espèces sont dangereuses. Les accidents sont rares ». Le corail est protégé : tout prélèvement ou dégât est sanctionné. | Gordon Reef (sud du Sinaï, détroit de Tiran), Marsa Mubarak et Hamata (côte de la mer Rouge, loin de la frontière soudanaise) : **jaune** | https://www.diplomatie.gouv.fr/fr/information-par-pays/egypte/conseils-aux-voyageurs-securite |
| Sénégal | Mise à jour le 25/11/2026, zones du 12/03/2026. **Orange** : la frontière malienne, Matam, et les frontières de la Casamance avec la Gambie et la Guinée-Bissau. **Jaune** : la Casamance (la zone hôtelière de Cap Skirring « ne présente pas de danger particulier ») et Dakar (agressions sur la Corniche la nuit). La page appelle à la prudence dans les lieux touristiques, « côte de la Somone/Saly à Joal, Lac rose », où des agressions ont lieu. Sur la Grande Côte, la mer est dangereuse et souvent sans surveillance. Elle conseille d’éviter les pistes pendant la saison des pluies (juillet à octobre). | Gorée (Dakar) et Palmarin (Sine Saloum, au sud de Joal) : **jaune** | https://www.diplomatie.gouv.fr/fr/information-par-pays/senegal/conseils-aux-voyageurs-securite |
| Maurice | Mise à jour le 15/09/2026. Tout le pays est en **vigilance normale**. Cyclones de novembre à avril. Les agressions sont en hausse depuis 2025 : éviter les plages désertes la nuit. Des démarcheurs proposent des activités nautiques sans grand respect des normes de sécurité, et sont rarement assurés. « De puissants courants marins causent régulièrement des disparitions et des noyades » : respecter les panneaux. | Les 4 spots : **vert** (vigilance normale) | https://www.diplomatie.gouv.fr/fr/information-par-pays/maurice/conseils-aux-voyageurs-securite |
| Seychelles | Mise à jour le 15/09/2026. **Rouge** : la haute mer au nord de l’archipel (piraterie). Les îles intérieures sont en vigilance normale ; la navigation de plaisance y demande une vigilance renforcée. Plusieurs noyades ont lieu chaque année : respecter les interdictions de baignade. « Plusieurs attaques de requins, parfois mortelles, » ont eu lieu « dans différents sites de Praslin » (la dernière le 28/12/2019). Il n’existe qu’un caisson hyperbare, à Mahé. | Sainte-Anne et Anse Royale (Mahé) : **vert** | https://www.diplomatie.gouv.fr/fr/information-par-pays/seychelles/conseils-aux-voyageurs-securite |
| Polynésie française | France Diplomatie n’a pas de page pour la Polynésie française, qui est un territoire français. Les dangers de ces fiches viennent donc des sources locales et de Climats et Voyages. | sans objet | — |

---

## 1. `pereybere` — Plage publique de Pereybère (Maurice)

**Coordonnées** : -19.9900, 57.5889, d’après la carte de SR. Pour comparaison, un fichier Commons de la plage est géolocalisé à -19.9940, 57.5910. **À revérifier sur OSM.**
**Spot existant le plus proche** : Trou aux Biches, à 6,8 km.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Plage publique du nord de Maurice, à quelques km au nord de Grand Baie ; deux zones de récif accessibles depuis le bord : le récif face à la plage, à 300 ou 350 m à la nage, et un lagon calme de 1,5 à 2 m au nord de Pointe d’Azur ; tortues vertes et imbriquées ; poisson-clown de Maurice au tombant ; rester à droite des bouées rouges (zone des bateaux) ; prendre une bouée de signalisation ; trafic de bateaux ; pas de maître-nageur sur les zones de snorkeling | https://www.snorkeling-report.com/spot/snorkeling-pereybere/ |
| « lieu plus familial » | https://fr.wikipedia.org/wiki/Pereybère |
| « Level required : Beginner » (relecture du coordinateur) | https://www.snorkeling-report.com/spot/snorkeling-pereybere/ (consultée le 2026-12-14) |
| « De puissants courants marins causent régulièrement des disparitions et des noyades » ; agressions en hausse, éviter les plages désertes la nuit ; démarcheurs nautiques peu respectueux des normes de sécurité, rarement assurés | FD Maurice |
| Mer de 23,5 à 28 °C, assez chaude pour se baigner toute l’année ; meilleurs moments : « la seconde moitié du mois de mai et le mois d’octobre » ; saison officielle des cyclones du 1er novembre au 15 mai (champ `season`, relu le 2026-12-14) | https://www.climatsetvoyages.com/climat/maurice |

**Niveau** : « debutant », confirmé : SR affiche « Level required : Beginner ». SR décrit un lagon calme et peu profond, accessible depuis la plage, et Wikipédia parle d’un lieu familial. Le récif extérieur demande une nage plus longue, ce que la fiche précise.
**Photo** : aucune. Pistes : `File:Plage de Pereybere 2016.jpg` (3200 × 2368, CC BY-SA 4.0) et `File:Pereybère Beach - panoramio.jpg` (2246 × 1666, CC BY 3.0, géolocalisé -19.9940, 57.5910), dans la catégorie « Category:Pereybère ».
**Réserves** : aucune.

## 2. `coindemire` — Coin de Mire (Maurice)

**Coordonnées** : -19.9447, 57.6209, d’après la carte de SR (site au sud-ouest de l’îlot). **À revérifier sur OSM.**
**Spot existant le plus proche** : Trou aux Biches, à 12,8 km.

| Fait | Source |
|---|---|
| Îlot inhabité en forme de voilier, environ 8 km au nord ; réserve naturelle, débarquement interdit ; snorkeling depuis le bateau au sud-ouest, au pied des falaises où nichent les paille-en-queue ; platier de 0,5 à 1 m, puis pentes de 2 à 4 m ; coraux en meilleur état que dans les lagons de l’île principale ; départs de Grand Baie, Pereybère et Cap Malheureux ; sortie « trois îles » ; plusieurs bateaux par jour, une partie du récif abîmée | https://www.snorkeling-report.com/spot/snorkeling-coin-de-mire-mauritius/ |
| 65 ha, 8 km au nord | https://en.wikipedia.org/wiki/Coin_de_Mire (redirige vers la liste des îles de Maurice) |
| Poissons-papillons, poissons-anges, demoiselles et labres (« butterflyfish, angelfish, damselfish, and wrasse ») ; « Level required : Intermediate » | https://www.snorkeling-report.com/spot/snorkeling-coin-de-mire-mauritius/ (rouverte, consultée le 2026-12-14) |
| Meilleurs moments : seconde moitié de mai et octobre ; cyclones du 1er novembre au 15 mai (champ `season`) | https://www.climatsetvoyages.com/climat/maurice (consultée le 2026-12-14, page citée pour Pereybère) |
| Démarcheurs nautiques ; courants marins et noyades ; cyclones de novembre à avril | FD Maurice |

**Niveau** : « intermediaire », confirmé : SR affiche « Level required : Intermediate ». On nage en pleine eau depuis un bateau, loin du bord.
**Photo** : aucune. Pistes : `File:Touring north Mauritius, July 2016 (27673515414).jpg` (2555 × 1916, CC BY 2.0, « The islet of Coin de Mire … viewed from the north coast ») et `File:CoinDeMire01.jpg` (3072 × 2304, CC BY-SA 3.0), dans la catégorie « Category:Coin de Mire ».

## 3. `ileauxbenitiers` — Île aux Bénitiers (Maurice)

**Coordonnées** : -20.4189, 57.3439, d’après Wikipédia fr (20°25′08″S 57°20′38″E).
**Spot existant le plus proche** : Le Morne, à 5,8 km.

| Fait | Source |
|---|---|
| Îlot de 2 km de long, à 500 m de La Gaulette, au nord du Morne, sur la côte sud-ouest | https://fr.wikipedia.org/wiki/Île_aux_Bénitiers ; https://en.wikipedia.org/wiki/Coin_de_Mire (liste des îles) |
| « îlot inhabité » | https://fr.wikipedia.org/wiki/Île_aux_Bénitiers (rouverte, consultée le 2026-12-14) |
| « highly frequented and shallow area » ; « the sea is generally very calm here, even if waves may occur during the windy days » ; « Level required : Intermediate » | https://www.snorkeling-report.com/spot/snorkeling-ile-aux-benitiers/ (rouverte, consultée le 2026-12-14) |
| Meilleurs moments : seconde moitié de mai et octobre ; cyclones du 1er novembre au 15 mai (champ `season`) | https://www.climatsetvoyages.com/climat/maurice (consultée le 2026-12-14, page citée pour Pereybère) |
| Sorties en bateau parmi les plus populaires : dauphins, Crystal Rock, barbecue, snorkeling sur la face intérieure du récif entre 1 et 2,5 m ; beaucoup de coraux abîmés, poissons nombreux ; lagon calme, mais vagues les jours de vent ; de 1 400 à 2 600 roupies par personne | https://www.snorkeling-report.com/spot/snorkeling-ile-aux-benitiers/ |
| Démarcheurs nautiques ; courants marins et noyades ; cyclones de novembre à avril | FD Maurice |

**Niveau** : « intermediaire », confirmé : SR affiche « Level required : Intermediate ». L’accès se fait en bateau et la mer peut être agitée les jours de vent.
**Photo** : aucune. Pistes dans « Category:Île aux Bénitiers » : `File:Île aux Bénitiers (23538328606).jpg` (5472 × 3027, CC BY-SA 2.0) ; `File:Vue d'une plage de l'île aux Bénitiers et Morne Brabant.jpg` (4032 × 3024, CC0) ; `File:Île aux Bénitiers and Le Morne (22937338593).jpg` (5141 × 3306, CC BY-SA 2.0).

## 4. `anselaraie` — Anse la Raie (Maurice)

**Coordonnées** : -19.9912, 57.6328, d’après la fiche Unplug (lat/lng affichées). **À revérifier sur OSM.**
**Spot existant le plus proche** : Trou aux Biches, à 10,8 km.

| Fait | Source |
|---|---|
| Plan d’eau peu profond, plat ou clapoteux, pour tous niveaux ; ne dépend pas de la marée ; vent de nord-est à sud-est ; en hiver austral, 5 à 6 Beaufort ; meilleure période de juin à septembre (ou juin à octobre) ; hors saison, une chance sur deux d’avoir du vent | https://www.unplug-kitesurf.com/spots/anse-la-raie-mauritius |
| « There is Trade wind at Anse la Raie » (alizé) ; « Usual strength of wind in winter is around 5-6 Bft » | https://www.unplug-kitesurf.com/spots/anse-la-raie-mauritius (rouverte, consultée le 2026-12-14) |
| Spot classé pour débutants, intermédiaires et confirmés ; saison de juillet à novembre | https://www.ikointl.com/it/destinazioni/kitesurfing-mauritius/spots/anse-la-raie |
| Démarcheurs, assurance pour les activités nautiques, cyclones de novembre à avril ; courants marins et noyades | FD Maurice |

**Niveau** : « variable ». Les deux sources disent « tous niveaux ».
**Réserves** : Unplug et l’IKO ne donnent pas la même saison (juin–octobre contre juillet–novembre) ; la fiche cite les deux. Ces deux sources sont commerciales ou associatives.
**Photo** : aucune. La catégorie « Category:Anse la Raie » est vide, et l’ancienne recherche Commons ne renvoyait rien d’utile.

## 5. `hammamet` — Plage de Hammamet (Tunisie)

**Coordonnées** : 36.4002, 10.5824, d’après la fiche « plage » de Wikivoyage fr Hammamet. **À revérifier sur OSM.**
**Spot existant le plus proche** : Sidi Bou Saïd, à 55,9 km.

| Fait | Source |
|---|---|
| Une soixantaine de km au sud de Tunis ; plages sur une vingtaine de km, de Hammamet Nord à Yasmine Hammamet | https://fr.wikipedia.org/wiki/Hammamet |
| Plongée et jet-ski | https://www.discovertunisia.com/uk/en/node/326 |
| Snorkeling modeste, sur sable et herbiers ; plage de l’Iberostar Averroes, en pente douce, quelques poissons autour des rochers ; méduses (rhizostomes) en été ; pas de maître-nageur | https://www.snorkeling-report.com/spot/snorkeling-iberostar-averroes-hammamet/ |
| Saison de plage de juin à septembre, jusqu’à mi-octobre sur la côte est ; mer à Sousse à 16 °C en janvier | https://www.climatsetvoyages.com/climat/tunisie |
| Éviter les plages désertes la nuit | FD Tunisie |

**Niveau** : « variable ».
**Photo** : aucune. Pistes dans « Category:Beaches of Hammamet » : `File:Beach of Hammamet, Juillet 2017-1.jpg` (4032 × 3024, CC BY-SA 4.0) ; `File:Hammamet CentreVille 2014 07.JPG` (4000 × 3000, CC BY 3.0, plage du centre vue du fort) ; `File:Hammamet Beach.jpg` (4000 × 2250, CC BY-SA 4.0).

## 6. `mahdia` — Plage de Mahdia (Tunisie)

**Coordonnées** : 35.5152, 11.0484, d’après Wikivoyage fr Mahdia (zone de la plage). **À revérifier sur OSM.**
**Spot existant le plus proche** : Conigli (Lampedusa), à 136,6 km.

| Fait | Source |
|---|---|
| Ville sur une presqu’île, à environ 200 km au sud de Tunis ; plages de sable blanc ; zone touristique au nord ; Borj El Kebir de 1595 ; Cap Afrique | https://fr.wikipedia.org/wiki/Mahdia |
| Se baigner à la plage de la zone touristique, plus propre et moins fréquentée que celle de la Corniche ; fort ottoman du XVIe siècle | https://www.lonelyplanet.fr/article/les-5-plus-belles-plages-de-tunisie |
| « Retraite calme » | https://www.discovertunisia.com/uk/en/node/326 |
| Saison de baignade ; mer à Sousse à 16 °C en janvier | https://www.climatsetvoyages.com/climat/tunisie |
| Plages désertes la nuit | FD Tunisie |

**Niveau** : « variable ».
**Photo** : aucune. Pistes dans « Category:Beaches of Mahdia » : `File:Plage, zone touristique Mahdia, septembre 2021.jpg` (5760 × 4312, CC BY-SA 4.0, « plage dans la zone touristique ») ; `File:Plage de Mahdia 4.jpg` (4160 × 2101, CC BY-SA 4.0).
**Réserves** : le lot b avait jugé Mahdia « trop mince ». Ce lot s’appuie sur quatre sources (Wikipédia, Lonely Planet, Discover Tunisia, C&V), mais aucune ne décrit de surveillance de la baignade ; la fiche le dit.

## 7. `sidialielmekki` — Plage de Sidi Ali El Mekki (Tunisie)

**Coordonnées** : 37.1797, 10.2789, d’après Wikipédia fr (37°10′47″N 10°16′44″E, le cap et la plage).
**Spot existant le plus proche** : Sidi Bou Saïd, à 35,4 km.

| Fait | Source |
|---|---|
| Plage à 5 km à l’est de Ghar El Melh ; village à une cinquantaine de km de Tunis ; cap face à l’île Plane ; mausolée, lieu de pèlerinage ; lagune Ramsar depuis 2007 | https://lepetitjournal.com/tunis/a-voir-a-faire/ghar-el-melh-village-pecheurs-53647 |
| Plage de sable fin devant la zaouïa ; entrée nord du golfe de Tunis | https://fr.wikipedia.org/wiki/Sidi_Ali_El_Mekki |
| Le cap est proche de Ghar El Melh, « à une cinquantaine de kilomètres de Tunis et de Bizerte » | https://fr.wikipedia.org/wiki/Sidi_Ali_El_Mekki (rouverte, consultée le 2026-12-14) |
| Eaux calmes, adaptées aux vacances en famille | https://www.discovertunisia.com/uk/en/node/326 |
| Côte nord baignable de juillet à septembre, fraîche à froide de décembre à mai ; 15 °C de janvier à avril à Tunis | https://www.climatsetvoyages.com/climat/tunisie |
| Plages désertes la nuit | FD Tunisie |

**Niveau** : « variable ».
**Photo** : aucune. Pistes dans « Category:Sidi Ali El Mekki » : `File:Sidi ali el mekki 2.jpg` (4608 × 3072, CC BY-SA 4.0) ; `File:BaignadeAuPiedCapFarinaJuin2009.jpg` (4185 × 2673, CC BY-SA 3.0, baignade au pied du cap Farina).

## 8. `marsamubarak` — Marsa Mubarak — Port Ghalib (Égypte)

**Coordonnées** : 25.5128, 34.6519, d’après la carte de SR. **À revérifier sur OSM.**
**Spot existant le plus proche** : Abu Dabbab, à 20,8 km.

| Fait | Source |
|---|---|
| Baie abritée à 1,5 mille (≈ 2,4 km) au sud de la marina de Port Ghalib ; grandes tortues vertes et dugong résident ; récif nord de 2 à 6 m, herbiers au centre ; dugong plus probable tôt le matin ou en fin d’après-midi ; accès en bateau ou à pied depuis deux hôtels ; gilet exigé pendant une sortie dugong ; nager depuis l’hôtel Fayrouz n’est plus autorisé ; site très fréquenté, sans maître-nageur | https://www.snorkeling-report.com/spot/snorkeling-marsa-mubarak/ |
| Dugong plus probable « when the bay is less crowded » ; « Shore access to this spot from the road, without staying in a hotel, is not recommended as it is uncertain » ; « Level required : Beginner » | https://www.snorkeling-report.com/spot/snorkeling-marsa-mubarak/ (rouverte, consultée le 2026-12-14) |
| « Sur la côte de la mer Rouge l’été est trop chaud, tandis que l’hiver est un peu frais, donc le printemps et l’automne sont préférables » | https://www.climatsetvoyages.com/climat/egypte (rouverte, consultée le 2026-12-14) |
| Mer à Marsa Alam : 24,5 °C en décembre, 23,5 °C en janvier ; printemps et automne préférables (champ `season`) | https://www.climatsetvoyages.com/climat/egypte |
| Corail protégé, sanctionné (champ `respect`) ; caisson à Marsa Alam ; « la mer Rouge abrite une population de requins, dont certaines espèces sont dangereuses. Les accidents sont rares » | FD Égypte |

**Niveau** : « debutant », confirmé : SR affiche « Level required : Beginner ». La baie est abritée et les herbiers sont peu profonds (SR). Le gilet est exigé.
**Réserves** : 1,5 mille converti en 2,4 km (arrondi).
**Photo** : aucune. La catégorie « Category:Marsa Mubarak » est vide ; la recherche Commons était saturée.

## 9. `gordonreef` — Gordon Reef — détroit de Tiran (Égypte)

**Coordonnées** : 27.9855, 34.4539, d’après la carte de SR. Wikipédia ne donne que le centre du détroit (28.0039, 34.4653). **À revérifier sur OSM.**
**Spot existant le plus proche** : Ras Mohammed, à 35,7 km.

| Fait | Source |
|---|---|
| Récif le plus au sud des quatre du détroit ; épave d’un cargo échoué en 1981 ; accès en bateau seulement, environ 1 h 30 depuis la marina de Sharm el-Mina ; au sud, platier abrité de 0,5 m et tombants de 4 à 6 m aux coraux sains ; site très fréquenté à certaines heures | https://www.snorkeling-report.com/spot/snorkeling-gordon-reef-sharm-el-sheikh/ |
| Plateau de 10 à 25 m ; barracudas et requins souvent vus ; en remontant la pente sud, le courant peut devenir fort | https://www.circledivers.com/diving-in-dahab/dive-sites/gordon-reef-tiran |
| « the wreck of Louilla a Panamanian Cargo ship that hit the reef in 1981 […] there is nothing much left of her » | https://www.circledivers.com/diving-in-dahab/dive-sites/gordon-reef-tiran (rouverte, consultée le 2026-12-14) |
| Épave du « Lovilla », échouée en septembre 1981 ; « Level required : Intermediate » | https://www.snorkeling-report.com/spot/snorkeling-gordon-reef-sharm-el-sheikh/ (rouverte, consultée le 2026-12-14) |
| Détroit entre le Sinaï et l’île de Tiran | https://en.wikipedia.org/wiki/Straits_of_Tiran |
| Requins, accidents rares ; deux caissons à Charm el-Cheikh | FD Égypte |
| Mer à Charm el-Cheikh : 24 °C en décembre ; avril et mi-octobre à mi-novembre (champ `season`) | https://www.climatsetvoyages.com/climat/egypte |

**Niveau** : « intermediaire », confirmé : SR affiche « Level required : Intermediate ». Accès en bateau, courant possible (Circle Divers) et plongée jusqu’à 25 m.
**Point « SCHÉMA PASSE » de `regles.cjs`** : il est voulu. C’est un spot de snorkeling et de plongée en mer, et le danger 🌀 parle d’un courant que Circle Divers décrit **sur ce site** (« the current can be strong » en remontant la pente sud). Le brief permet ce cas : le schéma de passe affiché par l’app correspond bien à une source.
**Réserves** : l’épave est celle du *Loullia* ; les sources l’écrivent « Lovilla », « Louilla » ou « Loullia ». La fiche ne donne pas le nom pour éviter l’erreur. La nationalité (« Panamanian Cargo ship ») et l’année 1981 ont été recontrôlées le 2026-12-14 sur la page de Circle Divers ; SR donne aussi 1981.
**Photo** : aucune. Piste : `File:Gordon Reef-Lullia1.jpg` (3648 × 2736, CC BY-SA 4.0, épave sur le récif avec un bateau d’excursion), seul fichier de « Category:Gordon Reef ».

## 10. `hamata` — Hamata (Égypte)

**Coordonnées** : 24.3210, 35.3557, d’après IKSurfmag (24.321003, 35.355678). **À revérifier sur OSM.**
**Spot existant le plus proche** : Samadai, à 81,8 km.

| Fait | Source |
|---|---|
| Environ 2 h 30 de route depuis l’aéroport de Marsa Alam ; très grande zone où l’on a pied jusqu’à la taille, pour débutants, avec de la place pour les confirmés ; mangrove au vent ; trois îles à récifs au large ; eau plate à légèrement clapoteuse, plus plate à marée basse ; sable sans oursins ; mois les plus ventés de janvier à juin et d’octobre à décembre ; combinaison de janvier à mars et d’octobre à décembre ; ailes de 9 et 12 m, 7 m pour les riders légers | https://www.iksurfmag.com/travel-guides/africa/egypt/hamata/ |
| L’été est trop chaud sur la côte de la mer Rouge | https://www.climatsetvoyages.com/climat/egypte |
| « sandy beaches (no sea urchins in the water), a well organised kite station » ; « The spot is quite popular » ; « Kite Camp », « Kite Village Camp » ; « The wind is usually a bit stronger in the morning and drops just a few knots in the afternoon » ; « the most used kites being 9m and 12m but for the lighter riders, a 7m is recommended » | https://www.iksurfmag.com/travel-guides/africa/egypt/hamata/ (rouverte, consultée le 2026-12-14) |
| Région hors des zones rouge et orange | FD Égypte |

**Niveau** : « variable » (décision du coordinateur, 2026-12-14). IKSurfmag parle d’une zone pour débutants « avec de la place pour les confirmés » : débutants et confirmés, donc « variable ».
**Sports** : kitesurf seulement, conformément à la règle Égypte (ni surf ni bodyboard).
**Photo** : aucune. La catégorie « Category:Hamata » ne contient que des photos du port (`File:Hamata.jpg`, `File:Hamata port … .jpg`, CC BY-SA 4.0, géolocalisées vers 24.285, 35.379), à environ 4 km du spot : ce n’est pas le lieu.
**Réserves** : une seule source détaillée, commerciale (IKSurfmag).

## 11. `steannemarine` — Parc marin de Sainte-Anne (Seychelles)

**Coordonnées** : -4.6228, 55.4980, d’après la carte de SR (côté île au Cerf). Wikipédia en donne -4.617, 55.500 pour le parc. **Écart d’environ 0,7 km, à revérifier.**
**Spot existant le plus proche** : Beau Vallon, à 8,1 km.

| Fait | Source |
|---|---|
| Six îles ; créé en mars 1973 ; 5 km de Mahé ; 10 minutes de bateau ; ouvert de 9 h à 17 h ; 200 roupies pour les non-résidents de plus de 12 ans ; l’île au Cerf se prête au snorkeling, à la baignade et à la plongée ; herbiers, tortues vertes ; « leave behind nothing but your footprints » | https://www.spga.gov.sc/parks/st-anne |
| 1973 ; 14,43 km² ; pêche et ski nautique interdits | https://en.wikipedia.org/wiki/Sainte_Anne_Marine_National_Park |
| « the first of its kind to be established in the Indian Ocean (March, 1973) » ; « one of the largest areas of seagrass meadows in the granitic islands » ; six îles « Ste Anne, Ile Moyenne, Ile Ronde, Ile Longue, Ile Cachee and Ile aux Cerfs » ; « open seven days a week » ; visites « through tour operators and boat charters » ; « leave behind nothing but your footprints and take away nothing more than photographs and memories » | https://www.spga.gov.sc/parks/st-anne (rouverte, consultée le 2026-12-14) |
| « Level required : Intermediate » (relecture du coordinateur) | https://www.snorkeling-report.com/spot/snorkeling-ste-anne-marine-park-seychelles/ (consultée le 2026-12-14) |
| Raies manta d’avril à décembre ; corail assez abîmé ; pas de maître-nageur | https://www.snorkeling-report.com/spot/snorkeling-ste-anne-marine-park-seychelles/ |
| Mer de 26,5 à 30 °C ; juin à août plus sec, mer agitée sur les côtes est et sud (champ `season`) | https://www.climatsetvoyages.com/climat/seychelles |
| Un seul caisson, à Mahé ; plusieurs noyades chaque année, respecter les interdictions de baignade | FD Seychelles |

**Niveau** : « intermediaire », confirmé : SR affiche « Level required : Intermediate ». L’accès se fait en bateau, et la fiche couvre aussi la plongée.
**Photo** : aucune. Les deux fichiers de « Category:Sainte Anne Marine National Park » (`Seychelles-001.jpg`, `Seychelles-002.jpg`) ne disent pas quelle île ils montrent : non retenus.

## 12. `anseroyale` — Fairyland Beach (Anse Royale) (Seychelles)

**Coordonnées** : -4.7373, 55.5253, d’après la carte de SR. Wikipédia donne le village d’Anse Royale à -4.733, 55.517. **À revérifier sur OSM.**
**Spot existant le plus proche** : Anse Intendance, à 5,9 km.

| Fait | Source |
|---|---|
| Petite plage au bout d’Anse Royale, côte est de Mahé ; cocotiers et granit ; environ 20 km de Victoria et 10 km de l’aéroport ; lagon de 1 à 2 m, fond assez pauvre, poissons faciles à approcher près des rochers ; raies léopards vers l’îlot Souris ; fort courant derrière l’îlot ; pas de maître-nageur ; desservie en bus | https://www.snorkeling-report.com/spot/snorkeling-fairyland-beach-anse-royale/ |
| Situation d’Anse Royale sur Mahé | https://en.wikipedia.org/wiki/Anse_Royale |
| « A small popular beach » ; près des rochers « semicircle angelfish, bluespotted groupers, goldbar wrasse » ; « Level required : Beginner » | https://www.snorkeling-report.com/spot/snorkeling-fairyland-beach-anse-royale/ (rouverte, consultée le 2026-12-14) |
| Noyades chaque année, interdictions de baignade à respecter | FD Seychelles |

**Niveau** : « debutant », confirmé : SR affiche « Level required : Beginner ». Lagon peu profond accessible depuis la plage (SR). Le courant derrière l’îlot est signalé dans les dangers.
**Courant** : le danger 🌀 vient de SR, qui décrit « souvent un fort courant » derrière l’îlot Souris. `regles.cjs` ne le signale pas, car le spot n’a que le sport snorkeling.
**Réserves** : je n’ai pas pu trancher si Fairyland est au bout sud-est ou sud-ouest de la baie (formulations différentes). La fiche dit seulement « au bout d’Anse Royale ».
**Photo** : aucune. Pistes dans « Category:Anse Royale » : `File:Anse Royale looking south towards Anse Forbans.jpg` (3151 × 2402, CC BY-SA 4.0, géolocalisé -4.7397, 55.5186) et `File:Anse Royale - Seychelles.JPG` (2592 × 1944, domaine public). Les fichiers dronepicr sont géolocalisés vers -4.68, ce qui est faux pour Anse Royale.

## 13. `goree` — Plage de Gorée (Sénégal)

**Coordonnées** : 14.6669, -17.3983, d’après Wikipédia fr (14°40′01″N 17°23′54″O, l’île).
**Spot existant le plus proche** : Ouakam, à 11,5 km.

| Fait | Source |
|---|---|
| Unesco 1978 ; petite plage, eau claire, vagues modérées | https://fr.wikipedia.org/wiki/Île_de_Gorée |
| Plage au pied de l’embarcadère ; environ 20 minutes de chaloupe ; zone de baignade balisée ; ouest de l’anse, rochers et ponton ; une vingtaine d’espèces ; une douzaine d’allers-retours par jour ; trafic de bateaux ; visibilité variable ; beaucoup de déchets au fond | https://www.snorkeling-report.com/spot/snorkeling-ile-de-goree-senegal/ |
| « parrotfish, surgeonfish, wrasse and seabream » ; « Level required : Intermediate » | https://www.snorkeling-report.com/spot/snorkeling-ile-de-goree-senegal/ (rouverte, consultée le 2026-12-14) |
| Plage de novembre à mai ; mer à Dakar : 24,5 °C en décembre, 21,5 °C en janvier (champ `season`) | https://www.climatsetvoyages.com/climat/senegal |
| Dakar en jaune ; agressions sur la Corniche la nuit | FD Sénégal |

**Niveau** : « intermediaire », confirmé : SR affiche « Level required : Intermediate ». La visibilité et le trafic de bateaux demandent de l’attention hors de la zone balisée.
**Photo** : aucune. Pistes dans « Category:Gorée » (plus de 60 fichiers, liste lue seulement en partie) : `File:Beaches, Gorée - UNESCO - PHOTO0000002243 0000.tiff` (5758 × 4298, CC BY-SA 3.0 IGO) ; `File:Avancée de la mer Gorée.jpg` (4032 × 3024, CC BY-SA 4.0).

## 14. `palmarin` — Bolongs de Palmarin (Sénégal)

**Coordonnées** : 14.0167, -16.7667, d’après la balise géo de Wikivoyage en Palmarin. **À revérifier sur OSM.**
**Spot existant le plus proche** : Kotu (Gambie), à 61,7 km.

| Fait | Source |
|---|---|
| Presqu’île de 17 km ; réserve créée en 2001, 10 430 ha de mangroves, lagunes et savane ; kayak dans les mangroves avec Sangomar Kayak ; pélicans, flamants, hérons, martins-pêcheurs ; saison de novembre à mai ; après Joal, route impraticable sans 4x4 à la saison des pluies | https://en.wikivoyage.org/wiki/Palmarin |
| Réserve « Located to the east » ; saison : « the drier months of November through May » ; pour visiter la réserve, « contact the Office of Ecotourism » | https://en.wikivoyage.org/wiki/Palmarin (rouverte, consultée le 2026-12-14) |
| Situation entre l’Atlantique et les bras de mer du Saloum | https://www.routard.com/fr/guide/afrique/senegal/sine-saloum/palmarin |
| Sangomar Kayak : demi-journée, journée ou bivouac, droits d’entrée de la réserve compris | https://www.au-senegal.com/sangomar-kayak,5296.html |
| Pistes à éviter de juillet à octobre ; prudence de la Somone à Joal | FD Sénégal |

**Niveau** : « variable ».
**Réserves** : `waterType` vaut « sea », car les bolongs sont des chenaux d’eau salée reliés à la mer. Sangomar Kayak est un prestataire : il est cité à titre d’exemple.
**Photo** : aucune. Pistes dans « Category:Palmarin » : `File:Ensemble de jeunes palétuviers.jpg` (4032 × 3024, CC BY-SA 4.0, réserve de Palmarin) ; `File:La résèrve naturel de Palmarin 165213353 01.jpg` (4096 × 2719, CC BY-SA 4.0).

## 15. `jardincorailtahaa` — Jardin de corail de Taha’a (Polynésie française)

**Coordonnées** : -16.6043, -151.5659, d’après la carte de SR. **À revérifier sur OSM.**
**Spot existant le plus proche** : Bora Bora, à 19,6 km.

| Fait | Source |
|---|---|
| Chenal entre deux motus à l’ouest de Taha’a ; on se laisse porter par le courant ; coraux colorés et en bonne santé dans 1 à 1,5 m ; espèces citées ; 300 m de plage à pied ; palmes déconseillées ; courant assez fort du récif vers le lagon ; débris de corail coupants ; excursions depuis Raiatea ou Taha’a | https://www.snorkeling-report.com/spot/snorkeling-coral-garden-tahaa/ |
| « It is imperative to wear water shoes or flip flops » pour les 300 m de plage ; « Unless you stay at Taha’a Island Resort and Spa, on Motu Tautau » ; « Level required : Intermediate » | https://www.snorkeling-report.com/spot/snorkeling-coral-garden-tahaa/ (rouverte, consultée le 2026-12-14) |
| Jardin de corail, lagon commun avec Raiatea, parmi les plus grands de Polynésie | https://tahititourisme.com/natural-heritage/jardin-de-corail/ |
| Cyclones de novembre à avril ; îles de la Société de juin à septembre ; mer à Bora Bora de 26,5 à 29 °C | https://www.climatsetvoyages.com/climat/polynesie-francaise |

**Niveau** : « intermediaire », confirmé : SR affiche « Level required : Intermediate ». Le courant traverse le chenal (SR) et l’eau est peu profonde au-dessus des coraux.
**Courant** : le 🌀 vient de SR, qui décrit le courant sur ce site. Le spot n’a que le sport snorkeling, donc pas de point PASSE.
**Photo** : aucune. La catégorie « Category:Taha'a » est vide ; la recherche Commons était saturée.

## 16. `ofetaro` — Motu Ofetaro — Raiatea (Polynésie française)

**Coordonnées** : -16.7392, -151.4279, d’après la carte de SR. **À revérifier sur OSM.**
**Spot existant le plus proche** : Bora Bora, à 39,8 km.

| Fait | Source |
|---|---|
| Petit motu public près de la passe Teavapiti ; pique-niques du week-end ; récif préservé d’une centaine de mètres, à moins de 1,5 m ; espèces citées ; environ 1 km de kayak ; mise à l’eau devant le Sup’Tepua, à moins de 2 km au sud d’Uturoa ; ni snack ni restaurant ; rascasses volantes ; pas de maître-nageur | https://www.snorkeling-report.com/spot/snorkeling-motu-ofetaro-raiatea/ |
| Sortie qui dépose les nageurs sur le motu | https://www.manawa.com/fr-FR/activite/polynesie-francaise/raiatea-et-tahaa/snorkeling/snorkeling-au-motu-ofetaro-a-raiatea-polynesie-francaise/13990 |
| « giant clams, which close their shells when disturbed » ; « Level required : Beginner » | https://www.snorkeling-report.com/spot/snorkeling-motu-ofetaro-raiatea/ (rouverte, consultée le 2026-12-14) |
| Cyclones ; saison | https://www.climatsetvoyages.com/climat/polynesie-francaise |

**Niveau** : « debutant », confirmé : SR affiche « Level required : Beginner ». Récif très peu profond, eau de lagon (SR). La passe voisine n’est pas décrite comme un danger par SR, et la fiche ne parle pas de courant.
**Photo** : aucune. La catégorie « Category:Motu Ofetaro » est vide.

## 17. `vaiava` — Plage de Vaiava (PK18) (Polynésie française)

**Coordonnées** : -17.6601, -149.5995, d’après la carte de SR. **À revérifier sur OSM.**
**Spot existant le plus proche** : Moorea, à 32,6 km.

| Fait | Source |
|---|---|
| Lieu de pique-nique et de baignade des familles | https://tahititourisme.com/natural-heritage/vaiava-beach-pk-18/ |
| Zones de baignade surveillées, parking, douches, toilettes ; Punaauia face à Moorea | https://www.service-public.pf/sdt/st-vaiava/ |
| Lagon d’environ 500 m de large ; patates de corail entre 1 et 2 m ; rester dans une bande de 200 m ; très fréquentée le week-end ; parking gratuit | https://www.snorkeling-report.com/spot/snorkeling-punaauia-tahiti/ |
| « Not that great for swimming or snorkelling due to the shallow water » ; bondée le week-end | https://www.lonelyplanet.com/points-of-interest/plage-de-vaiava/1433580 |
| « Level required : Beginner » (relecture du coordinateur) | https://www.snorkeling-report.com/spot/snorkeling-punaauia-tahiti/ (consultée le 2026-12-14) |
| Cyclones ; saison | https://www.climatsetvoyages.com/climat/polynesie-francaise |

**Niveau** : « debutant », confirmé : SR affiche « Level required : Beginner ». Baignade surveillée (Service du tourisme), eau peu profonde.
**Réserves** : Lonely Planet trouve l’eau trop peu profonde pour bien nager, alors que SR y décrit du snorkeling ; la fiche donne les deux avis.
**Photo** : aucune. La catégorie « Category:Vaiava beach » est vide.

---

## Écartés

| Lieu | Raison |
|---|---|
| Taapuna et Papara (surf, Tahiti) | Surf-forecast (pages Taapuna_1 et Papara) cite les requins parmi les dangers, mais je n’ai pas pu le vérifier ailleurs. Fiche surf de récif trop fragile. |
| Temae (Moorea) | Sources contradictoires sur le statut de la plage (privée selon SR) ; mention de requins sur un blog. |
| Blue Lagoon de Rangiroa | Nom déjà porté par un autre spot (« Blue Lagoon »), et Rangiroa est déjà au catalogue. |
| Praslin, Curieuse, Cocos, Anse Volbert, Anse Georgette (Seychelles) | FD signale plusieurs attaques de requins, parfois mortelles, « dans différents sites de Praslin ». |
| Toubab Dialaw (Sénégal) | Aucune source sérieuse sur le surf. |
| Baobab (Somone, Sénégal) | Surf-forecast dit que la vague marche rarement et signale des rochers ; FD appelle à la prudence sur la côte de la Somone et de Saly. |
| Popenguine (Sénégal) | Sources trop minces (Wikipédia fr seule). |
| Les Almadies, île de Ngor (Sénégal) | Trop près de Ngor Right (moins de 3 km). |
| Zarzis (Tunisie) | Proche de la zone orange (sud-est de la ligne Bir Rijm Maatoug – Ben Guerdane) : écarté par prudence. |
| Kerkennah, Raf Raf, Monastir (Tunisie) | Sources trop minces (Wikivoyage fr Monastir et Wikipédia en Rafraf très courts, rien de solide pour Kerkennah). |
| El Haouaria (Tunisie) | Aucune source sur une activité nautique. |
| Ras Sudr (Égypte) | Juste au sud de la ligne Suez–Taba, limite de la zone rouge : écarté par prudence. |
| The Canyon (Dahab, Égypte) | À environ 3 km du Blue Hole, et Dahab a déjà deux spots. |
| Îles Qulaan et Suyul (Égypte) | Remplacées par Hamata (même secteur, source plus complète). |
| Île aux Cerfs et Trou d’Eau Douce (Maurice) | Sources commerciales ou moyennes (déjà écartées au lot b). |
| Mont Choisy (Maurice) | À environ 2,8 km de Trou aux Biches. |
| Pointe d’Esny (Maurice) | Trop près de Blue Bay. |
| Bel Ombre (Maurice) | Sources contradictoires. |

## Doutes restants

- Onze coordonnées viennent de la carte d’un site source et non de Wikipédia ou d’OSM, parce que Nominatim répondait 629 : `pereybere`, `coindemire`, `anselaraie`, `hammamet`, `mahdia`, `marsamubarak`, `gordonreef`, `hamata`, `jardincorailtahaa`, `ofetaro`, `vaiava`. S’y ajoutent `steannemarine` et `anseroyale`, pour lesquels Wikipédia ne donne qu’un point général. Toutes sont à revérifier sur OSM.
- `gordonreef` : un point PASSE voulu (courant décrit par Circle Divers).
- Aucune photo n’a été livrée : les pistes Commons sont listées fiche par fiche.


## Relecture du coordinateur (2026-12-14)

- **Niveaux « debutant » confirmés** pour `pereybere`, `marsamubarak`, `anseroyale`, `ofetaro` et `vaiava` : la fiche de Snorkeling Report de chaque lieu affiche « Level required : Beginner » (pages relues le 2026-12-14 ; pour `vaiava`, page « snorkeling-punaauia-tahiti »).
- **Coordonnées** : les 17 points ont été comparés à OpenStreetMap (Photon, objet le plus proche de chaque point, le 2026-12-14) ; chacun tombe sur le lieu nommé ou juste à côté (Coin de Mire, île aux Bénitiers, Marsa Mubarak, Gordon Reef, Kite Village de Hamata, Île Ronde du parc Sainte-Anne, Ofetaro, sentier aquatique de la plage Vaiava…).
- **Niveaux « intermediaire » confirmés** pour `coindemire`, `ileauxbenitiers`, `gordonreef`, `steannemarine`, `goree` et `jardincorailtahaa` : la fiche de Snorkeling Report de chaque lieu affiche « Level required : Intermediate » (pages relues le 2026-12-14).
- **`hamata`** : IKSurfmag parle d’une zone pour débutants « avec de la place pour les confirmés » : niveau à repasser à « variable » (même lecture que pour les autres lieux « débutants et confirmés »).
- **Tunisie** : la couleur du pays (jaune) n’est pas reprise comme danger, comme dans les fiches tunisiennes déjà au catalogue ; seul le conseil sur les lieux désertés la nuit l’est.

## Corrections de relecture (2026-12-14)

Pages rouvertes ce jour (toutes déjà citées dans la zone, `curl` à 3 s d’intervalle) : C&V Maurice, SR Coin de Mire, SR Île aux Bénitiers, Wikipédia fr Île aux Bénitiers, Unplug Anse la Raie, Wikipédia fr Sidi Ali El Mekki, SR Marsa Mubarak, C&V Égypte, SR Gordon Reef, Circle Divers Gordon Reef, IKSurfmag Hamata, SPGA Sainte-Anne, SR Fairyland Beach, SR Gorée, Wikivoyage Palmarin, SR Coral Garden Taha’a, SR Motu Ofetaro. Chaque fait confirmé a sa ligne dans le tableau de sa fiche.

**pereybere**
- Dangers : ajout 🌀 « France Diplomatie signale que de puissants courants marins causent régulièrement des disparitions et des noyades à Maurice : respecte les panneaux. » et 🌙 plages désertes la nuit, agressions en hausse (FD Maurice, décision du coordinateur). La fiche passe à 4 dangers (FD grave).
- Carnet `respect` : ajout de la mise en garde de FD sur les démarcheurs nautiques (plus de place dans `dangers`).
- `desc` : « y passent souvent » → « y passent » (SR ne dit pas « souvent »).
- `season` : la mer « entre 23,5 et 28 °C » (correction du relecteur) ; ajout des meilleurs moments (seconde moitié de mai et octobre) et de la saison officielle des cyclones (1er novembre – 15 mai), relus sur C&V Maurice. Le danger cyclone n’est pas ajouté : la fiche a déjà 4 dangers ; il figure dans `season`.
- `sourceLabel` : ajout de France Diplomatie. Traduction anglaise du `tip` : « dive flag » → « marker buoy ».

**coindemire**
- Danger 🌀 courants de FD ajouté (4 dangers). Niveau « intermediaire » gardé (SR « Intermediate », vu aussi sur la page rouverte).
- Espèces (poissons-anges, poissons-papillons, labres) confirmées sur SR : gardées.
- `season` : « de la seconde moitié de mai à octobre » était une lecture fausse de C&V (« la seconde moitié du mois de mai et le mois d’octobre ») ; corrigé, avec les deux saisons des cyclones (C&V : 1er novembre – 15 mai ; FD : novembre – avril). `sourceLabel` : ajout de Climats et Voyages.

**ileauxbenitiers**
- Danger 🌀 courants de FD ajouté (4 dangers). Niveau « intermediaire » gardé (SR).
- « inhabité » (Wikipédia), « zone très fréquentée » (SR : « highly frequented ») et « en général très calme » (SR : « generally very calm ») confirmés : gardés.
- `season` corrigé comme Coin de Mire ; `sourceLabel` : ajout de Climats et Voyages.

**anselaraie**
- Danger 🌀 courants de FD ajouté (4 dangers).
- Danger 💨 : la saison suit maintenant Unplug tel que le tableau le rapporte (« de juin à septembre ou octobre »), au lieu d’une troisième version.
- `desc` : « 5 ou 6 Beaufort » expliqué « (environ 30 à 50 km/h) » ; espagnol « con chop » → « picada ». « Alizé » (Unplug : « Trade wind ») et « en général » (« Usual strength ») confirmés : gardés.

**hammamet** — danger méduses : « rhizostomes » retiré (mot savant) ; carnet : « Garde un œil sur tes affaires » retiré (sans source) ; `sourceLabel` : ajout de France Diplomatie (cité dans les dangers). Couleur jaune non reprise (décision du coordinateur).
**mahdia** — `desc` : « en général » retiré (Lonely Planet : « plus propre et moins fréquentée ») ; `sourceLabel` : ajout de France Diplomatie.
**sidialielmekki** — `desc` : « Longue » retiré (non sourcé) ; la cinquantaine de km de Tunis et de Bizerte est rattachée à Ghar El Melh comme le dit Wikipédia (page rouverte) ; « zaouïa (sanctuaire) » ; carnet `vibe` : « au bout du golfe » → « à l’entrée nord du golfe » ; `sourceLabel` : ajout de France Diplomatie.

**marsamubarak**
- Danger 🦈 requins de FD ajouté (décision du coordinateur).
- `desc` : « quand la baie est plus calme » → « moins fréquentée » (SR : « less crowded »).
- `tip` (accès par la route incertain, SR) et `season` (été trop chaud, hiver un peu frais, C&V) confirmés : gardés.

**gordonreef**
- « cargo panaméen » gardé : Circle Divers, cité dans le tableau, écrit « a Panamanian Cargo ship that hit the reef in 1981 » et « nothing much left of her » (page rouverte). Niveau « intermediaire » gardé (SR).
- `tip` : « caisson » → « caisson de décompression » ; espagnol « en una 1 h 30 » → « en 1 h 30 » ; `sourceLabel` : ajout de Climats et Voyages (cité dans `season`).

**hamata**
- Niveau « debutant » → « variable » (décision du coordinateur).
- Danger 💨 réécrit sans « Vents forts » : vent un peu plus fort le matin, ailes de 9 et 12 m les plus utilisées, 7 m pour les riders légers (IKSurfmag, page rouverte).
- « station de kite bien organisée », « populaire », « Kite Camp » et « sans oursins » confirmés sur IKSurfmag : gardés. Espagnol « con poco chop » → « ligeramente picada ».

**steannemarine**
- Dangers : ajout ⚠ noyades et interdictions de baignade, et 🏥 un seul caisson de décompression, à Mahé (FD Seychelles). L’interdiction de la pêche et du ski nautique (Wikipédia) passe dans le carnet `respect` pour garder 4 dangers.
- « premier parc marin de l’océan Indien », herbiers « parmi les plus grands des îles granitiques », îles Moyenne et au Cerf, ouverture tous les jours, voyagistes et bateaux de location, « photos et souvenirs » : tous confirmés sur la page SPGA, gardés. Niveau « intermediaire » gardé (SR).
- Anglais du `vibe` : « turtle seagrass » → « seagrass beds where turtles feed ». `sourceLabel` : ajout de Climats et Voyages et France Diplomatie.

**anseroyale** — « populaire » et espèces (poissons-anges, mérous, labres) confirmés sur SR : gardés ; espagnol « águilas marinas » → « rayas águila » ; `sourceLabel` : ajout de Climats et Voyages (cité dans `season`).
**goree** — `desc` : « l’île de Gorée, inscrite… » → « Gorée, île inscrite… » (c’est l’île qui est inscrite) ; espèces confirmées sur SR ; `season` : « 20 à 21 °C de janvier à avril » → « 21,5 °C en janvier » (tableau) ; anglais « dive flag » → « marker buoy » (`tip` et `respect`). Niveau « intermediaire » gardé (SR). Pas de danger FD : les agressions signalées le sont sur la Corniche de Dakar, la nuit, pas sur l’île.
**palmarin** — rien changé dans le texte : « à l’est » et la saison sèche de novembre à mai (Wikivoyage, rouverte), et l’office / Maison de l’écotourisme (Wikivoyage « Office of Ecotourism », Routard « Maison de l’Écotourisme ») sont sourcés ; lignes ajoutées au tableau.
**jardincorailtahaa** — « chaussures d’eau » et « sauf à loger sur le motu voisin » confirmés sur SR : gardés. Niveau « intermediaire » gardé (SR).
**ofetaro** — bénitiers qui se referment confirmés sur SR : gardé.
**vaiava** — `desc` : « près de 500 m » → « environ 500 m » ; danger 🏖 : conseil « reste au-dessus du sable » retiré, la phrase s’en tient à Lonely Planet ; `sourceLabel` : ajout de Climats et Voyages (cité dans le danger cyclones et `season`).

**Pictogrammes** : aucun changé. Les propositions 🛟 et ⚠️ du relecteur ne sont pas dans la liste de `BRIEF-C.md` ; 🌙 (visibilité) et 🦠 (pollution) de Gorée, 🏖 (fond) de Vaiava, 🌧 (pluie) de Palmarin et 🌡 (chaleur) de Hamata correspondent à leur texte.

### Noms ajustés pour Poulpy (2026-12-14)

- `anselaraie` : nom « Anse la Raie (Cap Malheureux) ».

Poulpy fait un mot-clé de chaque partie de nom autour d’un tiret : un tiret quand la partie est un vrai nom de lieu, des parenthèses quand elle ferait un mot courant (Michel, raie, domino).

### Jauge de danger : avertissements de pays (2026-12-14, complément)

La jauge de danger d’une fiche prend le danger le plus grave de sa liste, mot à mot (« noyades », « requins », « mortelles » donnent 4 sur 4). Un avertissement de France Diplomatie valable pour tout un pays ou toute une mer mettait des criques pour débutants à 4 sur 4, au-dessus des fiches voisines déjà publiées. Règle retenue : « À surveiller » garde ce que les sources disent du lieu, et le danger général avec son conseil ; la phrase complète de France Diplomatie, avec ses conséquences, est dans le carnet de la fiche. Aucun fait n’est retiré.

- `pereybere`, `coindemire`, `ileauxbenitiers`, `anselaraie` (Maurice) : « À surveiller » garde « de puissants courants marins à Maurice : respecte les panneaux » ; la phrase de France Diplomatie sur les disparitions et les noyades passe dans le carnet.
- `steannemarine`, `anseroyale` (Seychelles) : « À surveiller » garde le respect des interdictions de baignade ; « plusieurs noyades chaque année » passe dans le carnet.
- `marsamubarak`, `gordonreef` (mer Rouge) : la phrase générale de France Diplomatie sur les requins passe dans le carnet (les fiches voisines Abu Dabbab et Ras Mohammed sont à 2 sur 4).
