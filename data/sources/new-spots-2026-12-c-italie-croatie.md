# Sources — nouveaux spots, zone Italie et Croatie (lot « c », 14 décembre 2026)

Toutes les adresses ci-dessous ont été ouvertes et lues le 2026-12-14. 16 spots retenus : Italie 9, Croatie 7. Les pages vues seulement comme résultats de moteur de recherche ne servent à aucun fait ; elles sont signalées dans les réserves quand c’est utile.

Méthode : pages lues avec `curl` (agent utilisateur générique `spot-research/1.0`) puis converties en texte, ou avec l’outil de lecture de pages quand le site refusait `curl` (site de la réserve de Torre Guaceto, Wikipédia, Wikivoyage). Coordonnées : OpenStreetMap, par Nominatim tant qu’il répondait, puis par Photon (geocodeur de Komoot fondé sur les données OpenStreetMap) quand Nominatim a renvoyé l’erreur 629 (trop de requêtes). Distances calculées (formule de haversine) contre tous les spots de `data/catalog.json`, lu sans rien écrire. Aucun identifiant n’existe dans `data/catalog.json` ni dans `data/legacy-bonus-spots.json` (qui ne contient que des identifiants `bonus-0` à `bonus-43`).

## Conseils aux voyageurs (France Diplomatie), lus le 2026-12-14

- **Italie** — https://www.diplomatie.gouv.fr/fr/information-par-pays/italie/conseils-aux-voyageurs-securite (page « Sécurité », mise à jour du 15 septembre 2026, « information toujours valable à la date du jour » ; zones de vigilance actualisées le 22/05/2026) : « L’ensemble du territoire italien est placé en zone de vigilance normale. » Tous les spots italiens sont donc en **vert** (vigilance normale). Points utiles lus : vols fréquents, y compris sur les plages, et conseil de préférer les « lidos » (payants) aux plages « libres », non surveillées ; risque sismique élevé dans de nombreuses régions ; risque volcanique (Vésuve, Champs Phlégréens, Etna, Stromboli) ; feux de forêt ; en automne et en hiver, fortes pluies et vents violents pouvant provoquer glissements de terrain et crues soudaines sur les côtes. La page d’accueil « Dernières minutes et alertes » (https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/italie/, mise à jour le 10 septembre 2026) renvoie à la carte et ne signale qu’une alerte générale « vigilance renforcée pour les ressortissants français à l’étranger » et la hausse des cas de rougeole.
- **Croatie** — https://www.diplomatie.gouv.fr/fr/information-par-pays/croatie/conseils-aux-voyageurs-securite (mise à jour du 15 septembre 2026 ; zones actualisées le 18/08/2026) : « L’ensemble du territoire croate est placé en vigilance normale (vert). » Tous les spots croates sont en **vert**. Points utiles lus : déminage achevé (2026) ; risque sismique 3 à 4 sur 5 ; feux de forêt l’été sur le littoral ; « De nombreux accidents surviennent chaque été » dans les sports à risque (canyoning, plongée, escalade…), avec la recommandation de « s’assurer que les personnes en charge de l’encadrement sont compétentes et disposent des autorisations nécessaires » (repris dans la fiche de la Cetina).

## spiaggialevanto — Plage de Levanto (La Spezia) (Italie)

- Coordonnées : 44.1672, 9.6102. Origine : OpenStreetMap via Photon (établissements de plage « Bagni Minetti » 44.16747, 9.61022 et « Bagni Sirena » 44.16692, 9.61018, sur la plage de Levanto). Nominatim ne trouvait pas la plage par son nom.
- Spot existant le plus proche : `portofino` (San Fruttuoso — Christ des Abysses), à 38.3 km.
- Sports : surf. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable. Aucune source ne donne de niveau → variable.
- Saison (guides.json) : « Hors de l’été », car Surf-forecast écrit « Summer in particular tends to be flat ».
- Nom : « Levanto » seul est aussi une forme verbale espagnole (« levanto ») : identifiant `spiaggialevanto`. Nom écrit « Plage de Levanto (La Spezia) », la province que donne Wikipédia : avec « Plage de Levanto », Poulpy rangeait sous cette fiche les questions sur le levante de Tarifa (« le levante », « no se levanta »), à une lettre près.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Commune de la province de La Spezia ; à environ 20 km au nord-ouest de La Spezia ; gare la plus à l’ouest des trains touristiques des Cinque Terre | https://en.wikipedia.org/wiki/Levanto,_Liguria |
| « exposed beach break that only works when conditions are just right » ; « Summer in particular tends to be flat » ; offshore de nord-est ; houle de vent plus que de fond ; meilleure houle de sud-ouest ; des gauches ; bon à toutes les marées ; « fairly popular wave that can sometimes get crowded » ; « Be wary of rips - they make surfing here dangerous » ; meilleures conditions : houle de sud-ouest et vent de nord-nord-est | https://www.surf-forecast.com/breaks/Levanto |

- Photo : voir la section « Photos » plus bas.
- Réserves : une seule source spécialisée pour le surf (Surf-forecast). Wikivoyage « Levanto » : page inexistante (erreur 404).

## gizzeria — Gizzeria Lido — Hang Loose Beach (Italie)

- Coordonnées : 38.9355, 16.1913. Origine : OpenStreetMap (Nominatim), « Hang Loose Beach, Via Pesci e Anguille, Mortilla, Gizzeria » (établissement de plage, 38.9355056, 16.1912602).
- Spot existant le plus proche : `isolabella` (Isola Bella — Taormine), à 143.5 km.
- Sports : kitesurf, windsurf. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable. Aucune source ne donne de niveau.
- Saison (guides.json) : l’été, thermique de nord-ouest de 12 à 25 nœuds (The Kite and Windsurfing Guide).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Gizzeria Lido, hameau balnéaire de Gizzeria, golfe de Sant’Eufemia, province de Catanzaro ; « petite capitale du kite » ; vents forts ; accueille chaque année le « Kite Foil Youth World Champion » | https://www.italia.it/fr/calabre/gizzeria |
| « the biggest beach on Calabria’s Tyrrhenian coast is very popular with windsurfers and kiters » ; « reliable north-westerly summer thermal of 12-25 knots » ; « Hangloose Beach » au nord et « Camping Fabiano » au sud ; clubs de plage, « don’t complain about a crowded beach » ; « When westerly low-pressure winds reach Force 6 to 8, the waves can get serious » | https://web.kite-and-windsurfing-guide.com/spots/kiteboarding-windsurfing-sup/gizzeria-lido-hangloose-beach-calabria-basilicata-italy.html |
| Aéroport international de Lamezia Terme à 5 minutes en voiture du territoire de la commune | https://en.wikipedia.org/wiki/Gizzeria (API de Wikipédia) |

- Réserves : la page de TheKiteMag (https://thekitemag.com/travel-directory/hang-loose-beach-calabria) a renvoyé une page de blocage : non utilisée. Le danger « garde tes distances avec ton aile » est un conseil déduit de la présence de baigneurs et de clubs décrite par le guide.

## torreguaceto — Torre Guaceto (Italie)

- Coordonnées : 40.7152, 17.7998. Origine : OpenStreetMap (Nominatim), « Torre Aragonese di Guaceto » (40.7152336, 17.7997977), la tour au bord de l’eau.
- Spot existant le plus proche : `polignano` (Lama Monachile), à 58.0 km.
- Sports : snorkeling, baignade. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable.
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Aire marine protégée près de Brindisi ; falaises argileuses ou rocheuses, petites criques, plages basses et sablonneuses avec dunes jusqu’à 10 m ; fond rocheux, « paradis pour les apnéistes et les plongeurs » ; posidonie sur les fonds sableux ; 5 îlots ; centre de récupération des tortues marines ; tour sarrasine ; dauphins et rorquals aperçus de temps en temps au large | https://www.italia.it/fr/pouilles/brindisi/aire-marine-protegee-torre-guaceto |
| « une grande variété de paysages sur un tronçon de côte assez court » ; « Le fond rocheux est un véritable paradis pour les apnéistes et les plongeurs qui aiment observer la faune sous-marine » (rouverte le 2026-12-14 : confirme la côte assez courte et appuie le snorkeling) | https://www.italia.it/fr/pouilles/brindisi/aire-marine-protegee-torre-guaceto (consultée le 2026-12-14) |
| Zone A : « è proibita la navigazione, l’accesso, l’approdo e la sosta di navi e natanti di qualsiasi genere e tipo » ; zone B : « la balneazione dall’alba al tramonto » ; zone C : pêche et navigation | https://www.riservaditorreguaceto.it/index.php/it/l-ente-gestore/zonizzazione/la-zonazione-dell-area-marina-protetta (lue avec l’outil de lecture : `curl` recevait une erreur 403) |

- Réserves : la page de zonage ne dit rien de la plongée, du snorkeling ni du kayak ; le snorkeling est retenu d’après Italia.it (apnéistes), la plongée n’est pas listée faute de règle lue. Les règles de navigation détaillées (page « Regolamentazione delle attività ») n’ont pas pu être lues en entier : seuls les titres des articles s’affichaient. Article de Figaro Nautisme sur les règles de la réserve : erreur 403, non lu.

## sanvitolocapo — Plage de San Vito Lo Capo (Italie)

- Coordonnées : 38.1788, 12.7329. Origine : OpenStreetMap (Nominatim), « Spiaggia San Vito lo Capo » (natural=beach, 38.1788250, 12.7329265).
- Spot existant le plus proche : `zingaro` (Riserva dello Zingaro), à 9.1 km.
- Sports : baignade. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : debutant. Italia.it la classe parmi les « 15 beaches for families », sable en pente douce, label « Green Flag » (« a child-friendly beach certified by pediatricians ») → débutant.
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Pointe nord-ouest de la Sicile ; plage de 3 km de sable très clair ; massif du Monte Monaco ; la réserve du Zingaro commence là ; Cous Cous Fest la dernière semaine de septembre | https://www.italia.it/en/sicily/san-vito-lo-capo |
| « A stretch of white sand that gently slopes to the sea, turquoise waters » ; 3 km entre la réserve du Zingaro et le Monte Monaco ; « Green Flag Beach » certifiée par des pédiatres ; plage gratuite, parasols et transats à louer | https://www.italia.it/en/italy/things-to-do/15-beaches-for-families-in-italy |
| « Loggerhead sea turtles sometimes choose the beach to lay their eggs » ; Cous Cous Fest depuis 1998, dernière semaine de septembre | https://en.wikipedia.org/wiki/San_Vito_Lo_Capo (API de Wikipédia) |

- Réserves : Italia.it écrit aussi « current-free » : non repris (affirmation trop forte pour une fiche de sécurité). La plage est à 9.1 km du spot `zingaro` : lieu distinct (plage du village, pas la réserve).

## puntagavazzi — Punta Gavazzi — Ustica (Italie)

- Coordonnées : 38.6941, 13.1549. Origine : OpenStreetMap via Photon, phare « Faro di Punta Cavazzi » (38.6941365, 13.1548806). OpenStreetMap écrit « Cavazzi » (le cap voisin « Punta Cavazzi » est à 38.69386, 13.15328) ; Italia.it écrit « Punta Gavazzi ». Le nom d’Italia.it est gardé.
- Spot existant le plus proche : `zingaro` (Riserva dello Zingaro), à 72.3 km.
- Sports : plongee, snorkeling. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable (profondeurs données dans la fiche ; aucun niveau de certification lu).
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Réserve marine d’Ustica, première aire marine protégée d’Italie, créée en 1986 avec Miramare (Trieste) ; site d’intérêt communautaire ; à Punta Gavazzi, à l’ombre d’un phare, itinéraire archéologique sous-marin aménagé entre 10 et 24 m, fil d’Ariane ancré au fond, ancres et amphores romaines et byzantines ; partie la moins profonde ouverte au snorkeling ; Punta Falconiera : 15 à 30 m ; parcours gérés par la Soprintendenza del Mare, visites par les centres de plongée locaux | https://www.italia.it/it/sicilia/palermo/area-marina-protetta-isola-di-ustica |
| « Come a Punta Gavazzi, il percorso è gestito dalla Soprintendenza del Mare […] e permette le visite attraverso i centri d’immersione locali » ; « La parte meno profonda del percorso è aperta anche all’attività in snorkeling » : la page ne dit pas si le snorkeling passe aussi par un centre | https://www.italia.it/it/sicilia/palermo/area-marina-protetta-isola-di-ustica (consultée le 2026-12-14) |
| Cala Sidoti, sur la côte ouest d’Ustica, dans la réserve, site de snorkeling | https://www.italia.it/en/italy/things-to-do/top-italy-snorkeling-sites-on-the-islands |

- Réserves : le danger « 🚫 » reprend la règle d’accès décrite par Italia.it (visites par les centres locaux), sans autre règlement lu. Aucune source ne décrit de courant sur ce site : le mot n’est pas employé.

## capocarbonara — Capo Carbonara — Villasimius (Italie)

- Coordonnées : 39.0964, 9.5222. Origine : OpenStreetMap (Nominatim), « Capo Carbonara, Villasimius » (place=locality, 39.0963554, 9.5221829), au cap.
- Spot existant le plus proche : `goloritze` (Cala Goloritzé), à 113.6 km.
- Sports : plongee, snorkeling. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable.
- Saison : « À vérifier localement » (SardegnaTurismo dit qu’on peut plonger toute l’année avec les centres autorisés, sans donner de meilleure période).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Aire marine de Capo Carbonara, 86 km², de Capo Boi à l’île de Serpentara, avec l’île de Cavoli et les hauts-fonds (Secca dei Berni, di Mezzo, di Libeccio, dei Pescatelli, di Santa Caterina) ; la statue Madonna del Naufrago repose sur la Secca di Santa Caterina ; granit, failles, anémones jaunes, gorgones rouges ; barracudas aux Variglioni ; « enormous grouper » sur la Secca di Cala Caterina ; plongée toute l’année avec les centres autorisés, pêche interdite ; environ 1 h de route depuis Cagliari ; épaves | https://www.sardegnaturismo.it/en/explore/capo-carbonara-villasimius |
| Quatre zones (A à D) ; « In Zone A, the area with the highest protection level, both swimming and sailing are banned. In the other zones, however, scuba diving with SCBA is permitted, after receiving permission from AMP management or if accompanied by authorised operators » ; épaves de plusieurs époques ; dauphins | https://idese.cultura.gov.it/en/place/area-marina-protetta-capo-carbonara/ |
| Snorkeling et plongée ; « On days without wind, the water is so clear that it feels like diving into a large aquarium » | https://italia.it/en/sardinia/cagliari/capo-carbonara-natural-marine-protected-area |
| Parc marine créé en 1998 (lu, non repris) | https://en.wikipedia.org/wiki/Villasimius (API de Wikipédia) |

- Réserves : Idese est le portail du ministère italien de la Culture (patrimoine de Sardaigne). Le règlement de l’aire marine n’a pas été lu directement (site du ministère de l’Environnement non ouvert) ; les limites exactes des zones ne sont pas dans la fiche.

## ieranto — Baia di Ieranto — Nerano (Italie)

- Coordonnées : 40.5740, 14.3404. Origine : OpenStreetMap (Nominatim), « Baia di Ieranto, Nerano » (natural=bay, 40.5740414, 14.3404103).
- Spot existant le plus proche : `capri` (Capri), à 8.9 km.
- Sports : kayak, snorkeling. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable.
- Saison (guides.json) : de mai à octobre, visites guidées par terre et par mer (Massa Lubrense Turismo).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Baie gérée par le FAI ; à pied depuis Nerano en 40-50 minutes ; « activities like kayaking and snorkeling with specialists in marine biology » ; ouverte tous les jours de l’aube à une heure avant le coucher du soleil ; accès libre et gratuit aux sentiers ; pas de vente de nourriture ni de boissons, « at least 1.5 liters of water per person » ; sentier irrégulier, chaussures de randonnée, attention avec les enfants ; eaux dans l’aire marine protégée de Punta Campanella ; « the access of private motorized boats is prohibited, as well as landing on the beach » ; ordonnance de la capitainerie de Castellammare di Stabia sur les zones « temporarily closed to swimming » ; feux, pêche et camping interdits | https://fondoambiente.it/baia-di-ieranto-eng/ |
| Sentier « di media difficoltà », environ 45 minutes, « dislivelli di circa 250 mt » ; accès seulement à pied depuis la placette de Nerano | https://fondoambiente.it/luoghi/baia-di-ieranto/visita |
| Canoës transparents biplaces guidés depuis Marina del Cantone, sur réservation, chaque jour ; Baie de Ieranto : 4 h / 4 milles ; visites guidées tous les jours de mai à octobre, par terre et par mer (snorkeling et canoë) ; baie en zone B de l’aire marine | https://massalubrenseturismo.it/en/kayak-guided-tours |

- Réserves : le texte de l’ordonnance de la capitainerie n’a pas été lu ; la fiche renvoie à la lire sur place. La baignade n’est pas listée en sport à cause de ces fermetures temporaires.

## tremiti — Îles Tremiti — San Domino (Italie)

- Coordonnées : 42.1196, 15.4964. Origine : OpenStreetMap (Nominatim), « Cala delle Arene, San Domino » (natural=bay, 42.1195532, 15.4964220), la plage Cala Arena.
- Spot existant le plus proche : `stiniva` (Stiniva, Croatie), à 114.3 km.
- Sports : kayak, baignade, plongee. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable.
- Saison (guides.json) : Italia.it donne d’octobre à mars comme meilleure période pour le tour des îles (« The best period for a tour of the Tremiti Islands is from October to March ») ; aucune saison de baignade n’est donnée : « à vérifier localement » pour la baignade.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Cinq îles du sud de l’Adriatique face au parc national du Gargano, dans une aire marine protégée ; ferries toute l’année depuis Termoli, Peschici, Rodi Garganico, Vieste, Bari et Vasto ; location de bateau, canot ou kayak ; pas de moto ni de voiture ; Cala Arena, seule plage de sable, près du port de San Domino, « also suitable for children » ; Grotta del Bue Marino ; Capraia : débarquement interdit ; Pianosa en réserve intégrale : « not possible to sail, land or fish within 500 meters », plongée avec un guide autorisé | https://www.italia.it/en/puglia/things-to-do/tremiti-islands-in-winter-things-to-do |
| « To move between the two major islands, or to reach the other islets, you can count on a taxi boat service or you can rent a boat, dinghy or kayak » ; « Four of the five islands are close enough to be explored by paddling. Rent a kayak at the port of San Domino or San Nicola » ; « Just a stone’s throw from the port of San Domino is Cala Arena » ; octobre à mars, « when the summer tourist crowds give way to the slower pace of the islanders » ; Pianosa : « You can however dive accompanied by an authorized guide » | https://www.italia.it/en/puglia/things-to-do/tremiti-islands-in-winter-things-to-do (consultée le 2026-12-14) |

- Réserves : une seule source (office national de tourisme). La page parle de « kayaking around the islands » et de location de kayak : kayak retenu.

## tropearotonda — Spiaggia della Rotonda (Tropea) (Italie)

- Coordonnées : 38.6807, 15.8994. Origine : OpenStreetMap (Nominatim), « Spiaggia della Rotonda, Tropea » (natural=beach, 38.6807489, 15.8993772).
- Spot existant le plus proche : `isolabella` (Isola Bella — Taormine), à 106.2 km.
- Sports : baignade, snorkeling. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable.
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Costa degli Dei ; sable doré ; « Near the San Leonardo rock is the beach of Rotonda, surprising for its seabed » ; depuis la plage de Marina dell’Isola on rejoint la Grotta del Palombaro ; Tropea connue pour ses plages et « its seabed ideal for those who love underwater exploration » | https://www.italia.it/en/calabria/things-to-do/calabria-what-see-tropea-pizzo-serra-san-bruno |
| « Near the San Leonardo rock is the beach of Rotonda, surprising for its seabed » : c’est la seule phrase sur la Rotonda ; le sable doré et les fonds « ideal for those who love underwater exploration » sont dits de Tropea en général (rouverte le 2026-12-14 ; la mention « 50 most beautiful beaches in Europe » est un classement, non reprise) | https://www.italia.it/en/calabria/things-to-do/calabria-what-see-tropea-pizzo-serra-san-bruno (consultée le 2026-12-14) |
| Rubrique « Snorkelling in Tropea » : la page parle de Tropea en général et ne nomme pas la Rotonda (rouverte le 2026-12-14) | https://www.italia.it/en/calabria/things-to-do/where-snorkel-calabria-tropea-capo-vaticano (consultée le 2026-12-14) |
| Tropea : nombreuses espèces de poissons ; seul ou en groupe, « several agencies offering guided snorkelling boat tours » ; récifs et grottes ; Blue Cave et ses jeux de lumière ; équipement masque, tuba, palmes | https://www.italia.it/en/calabria/things-to-do/where-snorkel-calabria-tropea-capo-vaticano |

- Réserves : la page de Calabria Straordinaria (site régional) n’a renvoyé qu’un contenu vide à `curl` : non utilisée. La descente par un escalier d’environ 100 m de dénivelé, vue seulement dans un résumé de recherche, n’est pas écrite. Aucune source lue sur les dangers : une seule entrée prudente.

## kraljicinaplaza — Kraljičina plaža (Nin) (Croatie)

- Coordonnées : 44.2514, 15.1752. Origine : OpenStreetMap (Nominatim), « Kraljičina plaža, Klanica, Nin » (natural=beach, 44.2513838, 15.1752401).
- Spot existant le plus proche : `sakarun` (Sakarun — Dugi Otok), à 27.5 km.
- Sports : baignade, kitesurf, windsurf. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable (repassé à la relecture ; avant : debutant). Site de Nin : « zbog iznimno dugog plićaka, uživaju i obitelji sa malom djecom » (très long haut-fond, familles avec petits enfants) ; Kroati.de : cours de kite pour débutants (« Kitesurfkurs für Anfänger ») à Ždrijac → débutant.
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Plages de Nin : 8 000 m au total ; Kraljičina plaža, la plus longue et la plus connue, 3 km, de sable ; très long haut-fond, familles avec de petits enfants ; une dizaine de mètres de haut-fond à traverser pour l’atteindre ; à proximité, le plus grand gisement connu de boue médicinale de Croatie ; « vjetrovi u Ninskoj laguni čine ovaj akvatorij idealnim za surfanje i zmajarenje » (vents de la lagune idéaux pour la planche à voile et le kite) ; autres plages : Ždrijac, Prodorica, Bilotinjak | https://www.nin.hr/hr/prirodna-bastina/plaze |
| École de kite Kiteboarding Croatia sur la plage de sable de Ždrijac, à Nin ; cours niveaux 1 (débutants) à 3 (avancés) ; entraînement à terre avant l’eau | https://www.kroati.de/kroatien-infos/kitesurfcenter-kiteboarding-croatia-nin.html |
| Spot voisin de Sabunike : « Experience : Beginers », kite et windsurf, fond de sable, courant moyen (lu, non repris : autre plage, au nord de Nin) | https://en.wannakitesurf.com/spot/Europe/Croatia/Nin_-_Sabunike |

- Réserves : Kroati.de est un guide de voyage qui présente une école (source commerciale, citée nommément). Le mot croate « surfanje » désigne ici la planche à voile (le site parle du vent) : traduit par windsurf. La plage de Ždrijac est à environ 1 km à l’est (Nominatim : 44.2475710, 15.1809143).

## cetinaomis — Canyon de la Cetina — Omiš (Croatie)

- Coordonnées : 43.4494, 16.6938. Origine : OpenStreetMap (Nominatim), pont « Cetina » à Omiš (man_made=bridge, 43.4494012, 16.6937940), sur la rivière à l’entrée du canyon, près de l’embouchure.
- Spot existant le plus proche : `brela` (Brela — Punta Rata), à 20.5 km.
- Sports : kayak. Type d’eau : inland. Zone France Diplomatie : vert.
- Niveau : variable (l’office de tourisme décrit un parcours facile pour les familles et un parcours avec des rapides).
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Canyon de la Cetina « protected significant landscape for the last 60 years » ; rivière de « more than a 100 kilometres » ; zipline, canyoning, kayak, rafting ; Radmanove mlinice, moulin depuis le XVIe siècle, l’un des lieux d’excursion les plus courus | https://www.visitomis.hr/en/the-cetina-canyon |
| « Along its more than a 100 kilometres long course, the Cetina River has something to offer to all. If you’re an adrenaline junkie, you won’t skip Zipline, canyoning, kayaking or rafting » ; « long walks by the river » ; Radmanove mlinice « one of the most popular of its kind in this part of Dalmatia » (rouverte le 2026-12-14 : le kayak est attesté sur la Cetina par l’office d’Omiš ; la page ne dit pas que la rivière rejoint l’Adriatique à Omiš) | https://www.visitomis.hr/en/the-cetina-canyon (consultée le 2026-12-14) |
| Rafting sur la Cetina « for over two decades » ; « Families with kids and seniors will get to enjoy easy paddling through pristine nature, whereas adrenaline lovers will take a different route and measure their strength against a series of wild river rapids » ; cascades de Gubavica près de Zadvarje (lu, non repris) | https://www.visitomis.hr/en/active-holiday |
| Accidents de sports à risque chaque été ; vérifier encadrement compétent et autorisé | https://www.diplomatie.gouv.fr/fr/information-par-pays/croatie/conseils-aux-voyageurs-securite |

- Réserves : l’office de tourisme cite le kayak sans détailler de parcours ; la phrase sur les deux niveaux de difficulté concerne le rafting. Les pages de loueurs (Manawa, CheckYeti) vues en résultats de recherche ne sont pas utilisées. `regles.cjs` signale un schéma « rivière » à cause du mot « rapides » : c’est voulu (rivière à rapides).

## rajskaplaza — Rajska plaža (Lopar) (Croatie)

- Coordonnées : 44.8211, 14.7374. Origine : OpenStreetMap (Nominatim), « Rajska plaža, Mikolaci, Lopar » (natural=beach, 44.8210784, 14.7374371).
- Spot existant le plus proche : `kamenjak` (Cap Kamenjak), à 64.5 km.
- Sports : baignade. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable (repassé à la relecture ; avant : debutant). Office de tourisme : « Shallow waters have another advantage – the safety, especially safety for non-swimmers and kids » → débutant.
- Saison (guides.json) : de début mai à fin octobre (office de tourisme de Lopar).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Site de l’office de tourisme de la commune de Lopar (Turistička zajednica općine Lopar) ; 22 plages de sable ; fond sableux peu profond, mer vite chaude ; saison de baignade de début mai à fin octobre ; sécurité pour les non-nageurs et les enfants ; « The biggest and the most famous beach of island Rab is definitely the Paradise Beach (known as “Rajska plaža”) » ; rampes pour personnes handicapées le long de la plage ; Livačina dans la même baie, moins fréquentée, restaurants parmi les pins, location de matériel de plage ; festival de sculptures de sable en juin ; festival de samba | https://lopar.com/en/beaches-lopar/ |

- Réserves : une seule source (officielle). La longueur de la plage (1,5 km), vue seulement dans des résultats de recherche (Valamar), n’est pas écrite. La page dit « an unforgettable experience is guaranteed » pour une autre plage : non repris.

## mljet — Lacs du parc national de Mljet (Croatie)

- Coordonnées : 42.7827, 17.3517. Origine : OpenStreetMap (Nominatim), embarcadère « Mali most » (amenity=ferry_terminal, 42.7826989, 17.3517185), au bord du Malo jezero, où le parc loue canoës et kayaks.
- Spot existant le plus proche : `viganj` (Viganj), à 30.4 km.
- Sports : baignade, kayak (snorkeling retiré à la relecture : le code de conduite du parc interdit les activités sous l’eau dans les deux lacs). Type d’eau : lake (lacs salés reliés à la mer ; « lake » choisi pour l’eau calme et fermée). Zone France Diplomatie : vert.
- Niveau : variable.
- Saison (guides.json) : l’été, d’après les températures de l’eau données par le parc.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Parc proclamé le 11 novembre 1960 ; environ 5 300 ha (53 km²) dans l’ouest de l’île ; Veliko jezero et Malo jezero ; îlot de Sainte-Marie dans le Veliko jezero | https://en.wikipedia.org/wiki/Mljet_National_Park (lu avec l’outil de lecture) |
| « Swim around, snorkel … in the smaller lake (malo jezero) » ; « the monastery on the island in the middle of the large lake » ; billet incluant l’aller-retour en bateau Mali Most – Pristanište – Sveta Marija ; ferries depuis Dubrovnik vers Pomena, Sobra et Polače | https://en.wikivoyage.org/wiki/Mljet (lu avec l’outil de lecture) |
| Location de canoës, kayaks et vélos à Malo jezero / Mali most ; Malo jezero en été 26 à 29 °C (parfois 31 °C), Veliko jezero 24 à 26 °C (30 °C au plus) ; « Vessels are strictly forbidden to enter the Soline channel, Veliko and Malo jezero, except for vessels owned by the residents » ; bateau du parc vers Sainte-Marie toutes les heures, ou en canoë/kayak | https://np-mljet.hr/faq-2/?lang=en |
| Entrée seulement par Crna klada, Pomena et Polače ; interdits : plongée dans les lacs (« Underwater activities in the Veliko and Malo jezero (diving) »), pêche, entrer sans billet, feux, fumer hors zones prévues | https://np-mljet.hr/code-of-conduct/?lang=en |
| Billet d’entrée comprenant un aller-retour en bateau vers l’îlot de Sainte-Marie (supplément de 5 € pour un second) | https://np-mljet.hr/price-list/?lang=en |

- Réserves : la page Wikivoyage est ancienne (fiche du parc « updated Sep 2016 ») et se contredit sur le prix : aucun prix n’est écrit. Les grandes nacres citées par Wikivoyage ne sont pas reprises (donnée ancienne). Wikipédia ne dit pas que les lacs sont salés : la fiche ne le dit pas non plus.

## sunj — Šunj (Lopud) (Croatie)

- Coordonnées : 42.6799, 17.9518. Origine : OpenStreetMap (Nominatim), « Šunj, Lopud » (natural=beach, 42.6799207, 17.9517752).
- Spot existant le plus proche : `plavaspilja` (Plava špilja — grotte Bleue, Monténégro), à 62.8 km.
- Sports : baignade. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : debutant. Lonely Planet : « The water is quite shallow, making it a fantastic place for families » → débutant.
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Plage de sable, « one of the very few in the Dubrovnik area », sur Lopud, une des îles Élaphites ; eau assez peu profonde, idéale pour les familles ; transats à louer ; restaurant dans le bois derrière la plage ; Jadrolinija, ferries plusieurs fois par jour depuis Dubrovnik, environ une heure, puis 30 minutes de marche ; voiturettes de golf en taxi | https://www.lonelyplanet.com/articles/best-beaches-in-dubrovnik |

- Réserves : une seule source. La page de l’office de tourisme du comté (https://visitdubrovnik.hr/?p=10088) a répondu « page introuvable ».

## lokrum — Lokrum — Mrtvo more (Croatie)

- Coordonnées : 42.6225, 18.1204. Origine : OpenStreetMap (Nominatim), « Mrtvo more » (natural=water, 42.6225368, 18.1203731), le lac salé.
- Spot existant le plus proche : `plavaspilja` (Plava špilja — grotte Bleue, Monténégro), à 47.8 km.
- Sports : baignade. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable.
- Saison : « À vérifier localement ».

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| À 600 m de Dubrovnik ; 0,8 km² ; réserve naturelle et réserve de végétation forestière ; Mrtvo more, petit lac salé au sud de l’île ; paons amenés par Maximilien ; ferry régulier depuis le vieux port | https://en.wikipedia.org/wiki/Lokrum (lu avec l’outil de lecture) |
| Environ 15 minutes de bateau depuis la vieille ville, liaison parfois saisonnière ; « rocky shoreline, which makes for some lovely swimming spots » ; « shallow saltwater lake in the center of the island », surnommé « Dead Sea Lake » ; sud de l’île naturiste | https://www.lonelyplanet.com/articles/best-beaches-in-dubrovnik |
| Mrtvo more, « a former cave whose ceiling collapsed », relié à la mer ; île et bande de mer de 150 m en Natura 2000 | https://www.lokrum.hr/en/nature |
| Après la Saint-Blaise, île ouverte seulement le week-end jusqu’au 31 mars ; vente de billets | https://www.lokrum.hr/en/news/notice-for-lokrum-island-visitors-1 |

- Réserves : les dates d’ouverture d’hiver changent chaque année (l’avis lu ne donne pas l’année ; un autre avis parle de 2025) : la fiche dit seulement « parfois ». Wikipédia place le lac « au sud », Lonely Planet « au centre » : la fiche dit « au centre », comme Lonely Planet ; les coordonnées OpenStreetMap le placent dans la partie sud de l’île.

## baskavelaplaza — Vela plaža (Baška) (Croatie)

- Coordonnées : 44.9649, 14.7488. Origine : OpenStreetMap via Photon, « Vela plaža, Baška » (leisure=beach_resort, 44.96491, 14.74879).
- Spot existant le plus proche : `kamenjak` (Cap Kamenjak), à 68.6 km.
- Sports : baignade, windsurf. Type d’eau : sea. Zone France Diplomatie : vert.
- Niveau : variable.
- Saison : « À vérifier localement ».
- Nom : « vela » est un mot espagnol courant : nom écrit d’un seul tenant, « Vela plaža (Baška) », identifiant `baskavelaplaza`.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Une trentaine de plages de galets à Baška ; Vela Plaža, la plus fréquentée par les baigneurs, un symbole du village, 1 800 m, mer très claire ; Pavillon bleu européen depuis 1999 ; restaurants et cafés ; location de pédalos, planches à voile, parasols et transats ; certaines plages seulement en bateau ou bateau-taxi ; bateau régulier Baška–Lopar toute l’année, environ une heure, horaires selon la saison | https://www.visitbaska.hr/en/explore/beaches |

- Réserves : une seule source (office de tourisme). Le windsurf est retenu parce que l’office cite la location de planches à voile sur cette plage ; aucune condition de vent n’a été lue.

## Photos

Recherche faite par l’API de Wikimedia Commons (une requête toutes les 8 s au plus, agent `spot-research/1.0`), interrompue sur demande du coordinateur parce que la recherche de Commons était saturée (réponses « Search is currently too busy » et HTTP 429). Licence, auteur, description, catégories et coordonnées lus dans les métadonnées de la page du fichier renvoyées par l’API (`imageinfo` / `extmetadata`) ; vignette de 500 px téléchargée dans `tmp/` et regardée.

Photos retenues (4) :

- `spiaggialevanto` : « Levanto - Comune di Levanto - 2024-09-28 09-09-36 002.JPG », Wiki rkit, CC BY-SA 4.0, 3438 × 2055 px — https://commons.wikimedia.org/wiki/File:Levanto_-_Comune_di_Levanto_-_2024-09-28_09-09-36_002.JPG. Vue aérienne de la plage de sable, du village et de la colline. Description « Levanto », coordonnées 44.169167, 9.606389 (à environ 300 m du point de la fiche), Wiki Loves Monuments 2024. Écartées : les n° 001 et 003 de la même série (plage moins lisible).
- `sanvitolocapo` : « San Vito Lo Capo Spiaggia e mare - panoramio.jpg », Filippo Piazza, CC BY-SA 3.0, 4928 × 3264 px — https://commons.wikimedia.org/wiki/File:San_Vito_Lo_Capo_Spiaggia_e_mare_-_panoramio.jpg. Eau turquoise peu profonde au bord de la plage, baigneurs lointains. Coordonnées 38.175973, 12.739393 ; photo Panoramio du 10 octobre 2014, revue par un utilisateur de confiance. Écartée : « Spiaggia di San Vito Lo Capo con ombrelloni e monte Monaco sullo sfondo.jpg » (belle, mais nombreux baigneurs au premier plan).
- `capocarbonara` : « Capo Carbonara - Villasimius, Cagliari, Italia - 30 Maggio 2026 01.jpg », Giorgio Galeotti, CC BY-SA 4.0, 8208 × 5472 px — https://commons.wikimedia.org/wiki/File:Capo_Carbonara_-_Villasimius,_Cagliari,_Italia_-_30_Maggio_2026_01.jpg. Eau claire, rochers de granit et promontoire du cap avec sa tour. Catégorie « Capo Carbonara », coordonnées 39.118405, 9.522019, travail personnel. Écartées : « Spiaggia - Capo Carbonara … 28 Maggio 2026 01.jpg » (plage de galets, moins parlante) et « Villasimius Capo Carbonara.JPG ».
- `ieranto` : « Area naturale Baia di Ieranto. 12221.jpg », Giuseppe Guida, CC BY-SA 4.0, 3613 × 2530 px — https://commons.wikimedia.org/wiki/File:Area_naturale_Baia_di_Ieranto._12221.jpg. La baie vue du sentier, eau bleue entre falaises calcaires. Catégorie « Baia di Ieranto », photo du 21 mars 2010, travail personnel, pas de coordonnées. Écartée : « Massa Lunbrense (NA) Baia di Ieranto.jpg » (même point de vue, une seule suffit).

Fiches livrées sans photo, et pistes déjà repérées (non vérifiées, à reprendre) :

- `gizzeria` : catégorie « Category:Gizzeria » (5 fichiers, aucune vue de la plage de kite ; « Vue de Gizzeria.jpg » montre le village). Piste : catégories de kitesurf en Calabre.
- `torreguaceto` : « Category:Torre Guaceto » ne contient qu’un fichier de 120 px. Piste : sous-catégories ou « Riserva naturale di Torre Guaceto ».
- `puntagavazzi` : « Category:Ustica » (40 fichiers lus) : aucune photo du phare de Punta Cavazzi ; les photos géolocalisées sont autour du port, à l’est. « Ustica - Immersioni.jpg » (Accurimbono, CC BY-SA 4.0) montre une plongée à Ustica, lieu exact inconnu. Piste : « Faro di Punta Cavazzi ».
- `tremiti` : « Category:San Domino » vide par l’API. Piste : « Category:Isole Tremiti », « Cala delle Arene ».
- `tropearotonda` : « Category:Tropea » : série « Mare Grande - Tropea - panoramio - kajikawa » (kajikawa, CC BY 3.0, 1600 × 1200 px, coordonnées vers 38.678, 15.893), proche de la plage mais pas vérifiée comme étant la Rotonda.
- `kraljicinaplaza` : très prometteur : « Queen's Beach and the Velebit mountains, Nin (IMG 5508).jpg » (Tomasz Chralowicz, CC BY-SA 4.0, 4032 × 3024 px ; description « The long sandy Queen's Beach (Kraljičina plaža)… »), dans « Category:Nin » ; vignette non regardée.
- `cetinaomis` : « Category:Cetina » est celle d’une commune espagnole (Saragosse) : sans rapport. Piste : « Category:Cetina (river) » ou « Omiš ».
- `rajskaplaza` : « Lopar golfo atnistante la spiaggia Rajska plaža.JPG » (IlirikIlirik, CC BY-SA 4.0, 3072 × 2304 px), dans « Category:Lopar » ; vignette non regardée. « Category:Rajska plaža » vide.
- `mljet` : « Category:Mljet National Park » : « Ines na malom jezeru.jpg » (Miro Dezulovic, CC BY-SA 4.0, 6000 × 3880 px, « Malo jezero na otoku Mljetu »), « Mljet, Big lake.jpg » (Tarkusfazo, CC BY-SA 4.0), « Canal between the lakes Veliko Jezero and Malo Jezero on Mljet, Croatia (48739050212) » (dronepicr, CC BY 2.0, coordonnées 42.783, 17.35) ; vignettes non regardées.
- `sunj`, `lokrum`, `baskavelaplaza` : pas encore cherchées (interruption). Pistes : « Category:Šunj », « Category:Lokrum », « Category:Baška ».

## Écartés

Lieux envisagés puis abandonnés, et pourquoi.

- **Scala dei Turchi (Realmonte, Sicile)** — accès réglementé et changeant : des résultats de recherche (non lus en entier) parlent d’une fermeture par ordonnance en avril 2025, d’une réouverture à accès payant et contingenté, puis d’un billet vendu seulement sur place. Je n’ai pas lu de page officielle à jour (commune de Realmonte) : non retenu, conformément au brief.
- **Cala Mariolu (Sardaigne)** — proche de `goloritze` et `calaluna` ; pas de page lue aujourd’hui (Wikipédia limitait les requêtes). Non recherché plus loin.
- **Fetovaia (île d’Elbe), Monterosso (Cinque Terre)** — pas de page lue (limitation des requêtes Wikipédia) ; Levanto a été préféré pour la Ligurie.
- **Banje (Dubrovnik)** — Lonely Planet lu (plage de galets, vue sur la vieille ville, très fréquentée, bonne pour les familles, bar le soir) mais la région de Dubrovnik a déjà Šunj et Lokrum dans ce lot ; gardé en réserve pour un prochain lot.
- **Biševo (grotte bleue), Kornati, Telašćica, îles Pakleni, Dubovica, Lubenice** — pas recherchés faute de temps ; pour les parcs (Kornati, Telašćica), il faudra lire les pages des parcs (billets, règles de plongée).
- **Lokrum, page « map » et « pricelist » du site officiel** — contenu presque vide à la lecture : aucun prix écrit.
- **TheKiteMag (Gizzeria), Figaro Nautisme (Torre Guaceto), Calabria Straordinaria (Tropea, Gizzeria)** — pages bloquées ou vides pour `curl` : non utilisées.

## Doutes généraux

- Niveaux « débutant » (San Vito Lo Capo, Kraljičina plaža, Rajska plaža, Šunj) : les sources parlent de familles, d’enfants et de petits fonds, pas du mot « débutant ». À repasser en « variable » pour une lecture stricte. Pour Kraljičina plaža, le niveau vaut pour la baignade et les cours de kite de Ždrijac, pas pour le kite en autonomie.
- Plusieurs fiches reposent sur une seule source, officielle mais promotionnelle (Italia.it pour Ustica, Tremiti, Tropea ; offices de tourisme pour Lopar et Baška ; Lonely Planet pour Šunj).
- Mljet : type d’eau « lake » pour des lacs reliés à la mer (à confirmer selon l’usage de l’app).
- Punta Gavazzi / Punta Cavazzi : deux graphies (Italia.it / OpenStreetMap).


## Relecture du coordinateur (2026-12-14)

- **Niveau repassé à « variable »** pour `sanvitolocapo`, `sunj` : les sources parlent de familles, d’enfants ou de petits fonds, pas de débutants ; le brief ne permet « debutant » que si une source le dit.

## Corrections de relecture (2026-12-14)

Pages rouvertes (déjà citées dans le tableau de la fiche, `curl`, une requête toutes les 3 s au plus) : Italia.it Torre Guaceto (1er essai : contenu sans rapport renvoyé, 2e essai lisible), page de zonage de la réserve de Torre Guaceto (erreur 502, non lue), Italia.it Tremiti, Italia.it Tropea (2 pages), visitomis.hr (canyon de la Cetina), Italia.it Ustica.

- **spiaggialevanto** — desc : « beach break » expliqué (« vague qui casse sur un fond de sable »), aussi dans le carnet (jargon). Desc et saison : « l’été est souvent plat » → « a tendance à être plat » (« tends to be flat », Surf-forecast). Tip : « offshore ici » → « soufflant de la terre ici » (relecture). Carnet (`respect`) : conseil de France Diplomatie sur les vols (décision du coordinateur), France Diplomatie ajoutée à `sourceLabel`.
- **gizzeria** — carnet : superlatifs attribués (« Présentée comme… ») (relecture). Danger 🌊 : « force 6 à 8 sur l’échelle de Beaufort ». Tip : « prendre la foule avec le sourire » → « ne pas t’étonner de la foule » (« don’t complain about a crowded beach »). Carnet : vols (France Diplomatie), ajoutée à `sourceLabel`.
- **torreguaceto** — danger 🚫 : « la réserve intégrale » retiré (terme non lu ; page de zonage en erreur 502). Carnet : « Baigne-toi seulement en zone B » → « La baignade est permise en zone B » (mots de la page de zonage). « Sur une côte assez courte » gardé : confirmé sur Italia.it rouverte (ligne ajoutée). Snorkeling gardé : Italia.it rouverte parle des « apnéistes […] qui aiment observer la faune sous-marine » sur le fond rocheux ; carnet reformulé dans ce sens.
- **sanvitolocapo** — desc : « depuis des années » retiré ; tip : « attire du monde » → « a lieu » (relecture). Tip et carnet : « accès libre » → « gratuite » (« free beach », Italia.it). Carnet : vols (France Diplomatie), ajoutée à `sourceLabel`.
- **puntagavazzi** — carnet : « Un musée sous-marin » → « Un itinéraire archéologique sous-marin » (mots d’Italia.it). Danger 🚫 : précise que la page (rouverte) ne dit pas si le snorkeling passe aussi par un centre.
- **capocarbonara** — carnet : « toutes les époques » → « plusieurs époques » (Idese) (relecture). Desc et carnet : « bancs de barracudas » → « des barracudas », « de gros mérous » → « un énorme mérou » (« enormous grouper », SardegnaTurismo). Danger 🚫 ajouté : pêche interdite (SardegnaTurismo).
- **ieranto** — tip : « rien ne se vend » → « ni nourriture ni boisson » ; carnet : « bateaux à moteur privés » (relecture). Desc : « Baie sauvage au bout de la péninsule de Sorrente » retiré (aucun des deux dans le tableau) ; carnet : « sauvage » → « protégée » (aire marine protégée, FAI). Danger 🚤 → 🚫 et complété : feux, pêche et camping interdits (FAI).
- **tremiti** — carnet, saison : la saison d’Italia.it est dite pour le tour des îles, et la baignade renvoie à « à vérifier localement » (décision du coordinateur). La correction du relecteur (retirer « loin de la foule d’été ») n’est pas appliquée telle quelle : la page rouverte dit « when the summer tourist crowds give way… » ; la phrase est gardée, reformulée « quand la foule d’été est partie », ligne ajoutée. Desc : le passage d’une île à l’autre en kayak est gardé, confirmé (« rent a boat, dinghy or kayak » pour aller d’une île à l’autre ; « Four of the five islands are close enough to be explored by paddling »). « À quelques pas du port » gardé (« Just a stone’s throw from the port »). Pianosa : « on plonge seulement avec un guide autorisé » → « la plongée passe par un guide autorisé ». Carnet : vols (France Diplomatie), ajoutée à `sourceLabel`.
- **tropearotonda** — desc réécrite : seule la phrase « surprenante pour ses fonds marins » est dite de la Rotonda ; le sable doré, l’exploration sous-marine, poissons, récifs, grottes et grotte bleue sont dits de Tropea en général, « sans les situer à la Rotonda » ; phrase sur Marina dell’Isola (« plage voisine » non sourcé) retirée. Snorkeling gardé dans `sports` parce qu’Italia.it a une rubrique « Snorkelling in Tropea » (pages rouvertes) ; la fiche dit que la source parle de Tropea. Tip et carnet recentrés sur Tropea. Carnet : vols (France Diplomatie), ajoutée à `sourceLabel`.
- **kraljicinaplaza** — niveau debutant → variable (décision du coordinateur). Desc : « près de Zadar » retiré (absent du tableau ; `loc` garde « Zadar », nom de région administrative).
- **cetinaomis** — fiche gardée : le kayak est attesté sur la Cetina par l’office de tourisme d’Omiš (page rouverte : « Zipline, canyoning, kayaking or rafting »). Desc, tip, danger et carnet réécrits : le kayak est le sport de la fiche, l’office ne détaille aucun parcours de kayak ; les deux niveaux et les rapides sont dits du rafting. « rejoint l’Adriatique à Omiš » (desc) et « finit dans la mer » (carnet) retirés : absents de la page. Le danger garde « rapides » : le point « SCHÉMA RIVIÈRE » de `regles.cjs` reste, voulu.
- **rajskaplaza** — niveau debutant → variable (décision du coordinateur). Desc : petits fonds attribués à l’office, rampes « longent la plage » (relecture) ; festival « En juin, Lopar accueille… » ; « presqu’île » → « commune » (le tableau parle de la commune de Lopar). Carnet : « pensée pour les familles » → ce que dit l’office (atout de sécurité pour les enfants).
- **mljet** — `snorkeling` retiré de `sports` et phrase Wikivoyage sur le snorkeling retirée (décision du coordinateur, code de conduite du parc) ; Wikivoyage reste citée pour la baignade dans le petit lac et l’îlot du monastère. Desc : « entre 26 et 29 °C » (relecture) et phrase sur l’interdiction des activités sous l’eau. Danger 🚫 : « activités sous l’eau » (mots du code) ; « dans tout le parc » retiré. Danger 🚤 : canal de Soline ajouté (FAQ du parc), et rappel que le parc loue canoës et kayaks et fait circuler son bateau (FAQ), pour ne pas faire croire le kayak interdit. Carnet : « ne plonge pas en bouteille » → « aucune activité sous l’eau ».
- **sunj** — carnet : « près de Dubrovnik » → « au large de Dubrovnik ».
- **baskavelaplaza** — desc : « une trentaine d’autres plages » → « une trentaine de plages » (relecture).

### Noms ajustés pour Poulpy (2026-12-14)

- `tropearotonda` : nom « Spiaggia della Rotonda — Tropea ».
- `kraljicinaplaza` : nom « Kraljičina plaža — Nin ».
- `rajskaplaza` : nom « Rajska plaža — Lopar ».
- `tremiti` : nom « Îles Tremiti (San Domino) ».
- `spiaggialevanto` : nom « Plage de Levanto (La Spezia) », pour que « levante » et « levanta » ne mènent plus à Levanto (deux tests de Poulpy sur Tarifa l’ont montré).

Poulpy fait un mot-clé de chaque partie de nom autour d’un tiret : un tiret quand la partie est un vrai nom de lieu, des parenthèses quand elle ferait un mot courant (Michel, raie, domino).
