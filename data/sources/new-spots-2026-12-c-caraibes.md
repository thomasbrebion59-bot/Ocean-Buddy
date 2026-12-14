# Sources — lot « c », zone Caraïbes (14 fiches) — recherche du 2026-12-14

Toutes les pages citées ont été ouvertes et lues le 2026-12-14 (texte complet récupéré avec `curl` puis lu, ou
lu avec l’outil de lecture de page web). Les extraits de moteur de recherche n’ont servi qu’à trouver les
adresses. Pages de Wikipédia : lues par l’API (`action=query&prop=extracts|coordinates`), texte de l’article
au 2026-12-14.

Distances : formule de haversine, par rapport au champ `coords` de `data/catalog.json` (873 spots). Aucun des
14 identifiants n’existe dans `data/catalog.json` ni dans `data/legacy-bonus-spots.json` (vérifié par
`verifie.py`). Le spot de `legacy-bonus-spots.json` le plus proche de chacun est à plus de 200 km.

Coordonnées : Nominatim (OpenStreetMap) a répondu pour 4 lieux, puis a refusé nos requêtes (erreur 629) ;
les autres viennent d’OpenStreetMap par l’API Overpass (objet OSM cité), de Wikipédia, de la NEPA (Jamaïque)
ou de YachtWay (Saint-Pierre). Source précisée à chaque fiche.

Champ `world` : `na` pour les six pays, comme les spots existants (Martinique et Guadeloupe comprises, qui sont
en `na` dans le catalogue, pas en `fr`).

## Conseils aux voyageurs (France Diplomatie), lus le 2026-12-14

| Pays | Page lue | Ce qu’elle dit pour nos spots |
|---|---|---|
| République dominicaine | https://www.diplomatie.gouv.fr/fr/information-par-pays/republique-dominicaine/conseils-aux-voyageurs-securite (mise à jour du 15 octobre 2026 ; zones actualisées le 12/03/2026) | Tout le pays en vigilance renforcée (jaune). Délinquance citée à Bávaro – Punta Cana, Saint-Domingue (zone coloniale) et péninsule de Samaná (Las Terrenas). Conseils : ne pas se déplacer seul la nuit dans les endroits isolés ou sur les plages, éviter de rouler la nuit hors des villes, ne rien laisser dans les véhicules. Risques sismique et de tsunami, cyclones de juin à novembre. → Encuentro, Sosúa, Bayahibe, Macao : **jaune**. |
| Jamaïque | https://www.diplomatie.gouv.fr/fr/information-par-pays/jamaique/conseils-aux-voyageurs-securite (mise à jour du 4 décembre 2026 ; zones actualisées le 09/03/2026) | Rouge : Spanish Town seulement. Tout le reste en jaune, avec vigilance particulière à Kingston, dans les hauts de Montego Bay, à Steer Town et dans une partie du sud de Savanna-la-Mar. « Privilégier les plages privées, les plages publiques n’étant pas sûres, notamment la nuit » ; pas de balade seul au lever ou à la tombée du jour ; plongée et sorties en mer via des partenaires fiables des hôtels ; Glistening Waters (Falmouth) déconseillé. → Frenchman’s Cove (paroisse de Portland, plage privée payante) : **jaune**, hors des lieux cités. |
| Curaçao | Aucune page propre : les adresses `/curacao/`, `/aruba/`, `/antilles-neerlandaises/` renvoient une erreur 404. Page Pays-Bas lue : https://www.diplomatie.gouv.fr/fr/information-par-pays/pays-bas/conseils-aux-voyageurs-securite (vigilance normale, vert, zones actualisées le 11/03/2026) — elle ne mentionne pas Curaçao. | Aucune couleur publiée pour Curaçao. Je ne devine pas. |
| Porto Rico | Pas de page propre (`/porto-rico/` : 404). Page États-Unis lue : https://www.diplomatie.gouv.fr/fr/information-par-pays/etats-unis/conseils-aux-voyageurs-securite (zones actualisées le 05/03/2026) | Porto Rico n’y est cité que pour les dépressions tropicales, « très fréquentes », entre juin et novembre, et pour le consulat compétent (Miami). Aucune zone orange ou rouge à Porto Rico. |
| Martinique, Guadeloupe | Territoire français : pas de conseils aux voyageurs. Pages officielles lues pour les sargasses et le parc national (voir les fiches). | — |

---

## 1. `playaencuentro` — Playa Encuentro (République dominicaine)

- Coordonnées : 19.7816, -70.4469 — OpenStreetMap (Nominatim, « Playa Encuentro, Cabarete, Sosúa »). Wikipédia
  donne 19.783, -70.451 : concordant.
- Spot existant le plus proche : `cabarete` (Cabarete), **3,8 km**. Lieu nommé distinct (autre plage, vagues de
  récif distinctes du plan d’eau de Cabarete).
- France Diplomatie : jaune.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Plage isolée de la province de Puerto Plata, entre Sosúa et Cabarete, accessible par des pistes | https://en.wikipedia.org/wiki/Encuentro_Beach |
| Cinq vagues : Coco Pipe (récif puissant et creux), Bobo’s Point, La Derecha (« la vague la plus régulière de la côte nord »), La Izquierda (creuse), Destroyer (gauche puissante, creuse, peu profonde, sur un récif tranchant) | https://en.wikipedia.org/wiki/Encuentro_Beach |
| Reef exposé au surf fiable ; hiver et printemps = meilleure période ; meilleur vent du sud, houle de nord-nord-est ; droites et gauches ; peut être bondé ; « Watch out for urchins, rips, rocks and sharks » | https://www.surf-forecast.com/breaks/Encuentro |
| Surfeurs et kitesurfeurs se partagent les vagues ; l’après-midi, vent et marée basse pour les kitesurfeurs expérimentés ; tôt le matin idéal pour les débutants, avant l’affluence ; cours avec une école locale ; beaucoup de galets, chaussons conseillés | https://experience.transat.com/playa-encuentro-the-best-surfing-spot-in-the-dominican-republic/ |

- Niveau `variable` : Transat parle de débutants le matin, Wikipédia décrit des vagues puissantes et creuses
  pour Coco Pipe et Destroyer. Pas de niveau unique.
- Sports : `surf` (toutes les sources), `kitesurf` (Transat : « experienced kitesurfers »).
- Réserves : Transat est le magazine d’une compagnie aérienne qui vend des vols (cité nommément). L’article de
  Wikipédia contient une phrase manifestement fantaisiste (« a 589 ft wave fakie ») : non reprise. La mention
  des requins vient du champ « dangers » de Surf-Forecast, sans détail ni date : reprise telle quelle et
  attribuée, sans plus (voir « Doutes »). Les « rock pools » pour enfants cités par Transat : non repris.

## 2. `playasosua` — Playa Sosúa (République dominicaine)

- Coordonnées : 19.7583, -70.517 — OpenStreetMap (Nominatim, « Playa Sosúa »). Wikipédia (ville) : 19.75, -70.52.
- Spot existant le plus proche : `cabarete`, **10,2 km**.
- France Diplomatie : jaune.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Plage en croissant protégée par des formations coralliennes ; baie aux eaux abritées et calmes, poissons variés, récifs : snorkeleurs et plongeurs ; observation des baleines en hiver | https://en.wikipedia.org/wiki/Sos%C3%BAa |
| « The beach and calm bay are pleasant for swimming and attract … Dominicans, foreigners and families alike » ; le soir, tourisme sexuel | https://www.lonelyplanet.com/destinations/dominican-republic/sosua |
| Kiosques de sports nautiques tous les 90 m (300 ft) environ, location de masques et tubas, conseils sur les coins à poissons ; plus d’une douzaine de sites de plongée au large, dont une épave, un canyon et un tombant | https://www.frommers.com/destinations/sosua/active-pursuits/ |
| Ne pas se déplacer seul la nuit dans les endroits isolés ou sur les plages | page France Diplomatie République dominicaine (tableau ci-dessus) |

- Niveau `variable` : aucune source ne donne de niveau.
- Réserves : Wikipédia et Lonely Planet parlent du tourisme sexuel à Sosúa ; je ne l’ai pas mis dans la fiche,
  seulement le conseil de France Diplomatie sur les plages la nuit.

## 3. `bayahibe` — Bayahibe (plongée) (République dominicaine)

- Coordonnées : 18.3727, -68.842 — OpenStreetMap (Nominatim, « Playa Bayahibe »).
- Spot existant le plus proche : `catalina_do` (Isla Catalina), **18,9 km** ; `saona` à environ 27 km.
- France Diplomatie : jaune.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Village à environ 10 miles (16 km) à l’est de La Romana ; ancien village de pêcheurs fondé en 1874 ; point de départ des bateaux pour Saona ; plongée ; trois épaves : Atlantic Princess, St George et Coco | https://en.wikipedia.org/wiki/Bayah%C3%ADbe |
| Récifs peu profonds (plongées à 16 m maximum, « ideal for all levels ») ; coraux blanchis après un été très chaud ; récif de Guaraguao : canons, ancre, mousquets et boulets venus de galions espagnols (réserve archéologique de la Guadalupe) | https://divernet.com/world-dives/north-central-america/long-weekend-diving-the-dominican-republic/ |
| St George : coulé en juin 1999 à un demi-mille de la plage par 40 m de fond ; 72 m de long ; le haut vers 15 m ; visibilité réduite le jour de la plongée ; proue et cales plus profondes pour les plongeurs « Advanced » | même page Divernet |
| À l’arrivée à Bayahibe, plongées organisées avec « one of the local dive operators » ; le récif de Guaraguao abrite « a unique underwater shipwreck museum » (canons, ancre, mousquets, boulets de galions espagnols) | https://divernet.com/world-dives/north-central-america/long-weekend-diving-the-dominican-republic/ (page rouverte, consultée le 2026-12-14) |

- Niveau `variable` : récifs faciles mais épave profonde.
- Sports : seulement `plongee`. La baignade et le snorkeling sont très probables mais aucune page lue ne les
  écrit pour la plage de Bayahibe.
- Réserves : les profondeurs du St George varient selon les sites de plongée vus en recherche (non lus) ; j’ai
  gardé les chiffres de Divernet.

## 4. `playamacao` — Playa Macao (République dominicaine)

- Coordonnées : 18.7742, -68.5377 — OpenStreetMap (Nominatim, « Playa El Macao, Higüey »). Wikipédia : 18.7739,
  -68.5371 : concordant.
- Spot existant le plus proche : `catalina_do`, **68,8 km**.
- France Diplomatie : jaune ; la page cite Bávaro – Punta Cana pour la délinquance (Macao est dans cette région
  de La Altagracia).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Plage publique de La Altagracia ; sable blanc, eau claire ; buggys et quads ; surfeurs ; « one of the only beaches of the Dominican Republic apt for surfing » | https://en.wikipedia.org/wiki/Macao_Beach |
| Beach break exposé, assez régulier ; hiver et printemps optimum ; offshore de sud-ouest ; houle idéale du nord ; gauches et droites ; rarement bondé ; aéroport de Punta Cana à 30 km à vol d’oiseau ; en octobre, meilleur mois, vagues propres 16 % du temps | https://www.surf-forecast.com/breaks/Playadel-Macao |

- Niveau `variable` : aucune source.
- Réserves : Surf-Forecast se contredit (texte : hiver et printemps ; statistiques : octobre). Les deux sont dits
  dans le guide. La page Wannasurf ne s’est pas chargée (erreur de base de données) : non utilisée.

## 5. `ansesdarlet` — Plage du Bourg des Anses-d’Arlet (Martinique)

- Coordonnées : 14.4906, -61.0806 — Wikipédia (article « Les Anses-d’Arlet », coordonnées du bourg, au bord de
  la plage).
- Spot existant le plus proche : `ansedufour` (Anse Dufour), **3,4 km**.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Église Saint-Henri en bordure de plage, alignée avec le ponton | https://fr.wikipedia.org/wiki/Les_Anses-d%27Arlet |
| Snorkeling libre et gratuit depuis la plage du Bourg ; trois zones : petit récif rocheux près du ponton (1–3 m) avec le sentier sous-marin Lakay et ses 4 bouées, littoral rocheux nord et sud ; herbiers (3–5 m) avec tortues vertes ; « parfait pour les débutants et les enfants » ; niveau « Débutant » | https://www.snorkeling-report.com/fr/spot/snorkeling-anses-arlet-martinique/ |
| Prudence vis-à-vis des barques et petits bateaux au mouillage ; bouée hors des zones balisées ; consignes tortues : ne pas toucher, ne pas poursuivre, 5 m de distance, nager calmement ; avis d’un lecteur sur des gens debout sur les rochers et coraux aux heures de pointe | même page Snorkeling Report |

- Niveau `debutant` : Snorkeling Report.
- Sports : `snorkeling` seulement (la baignade n’est pas écrite comme telle).
- Réserves : je n’ai pas trouvé de texte officiel (réserve, sanctuaire Agoa, préfecture) sur la distance aux
  tortues ; la règle des 5 m est celle de Snorkeling Report, citée nommément.

## 6. `ansemichel` — Anse Michel — Cap Chevalier (Martinique)

- Coordonnées : 14.4378, -60.8258 — OpenStreetMap, objet way 483230281 « Plage de l’Anse Michel » (Overpass).
- Spot existant le plus proche : `salines_mq` (Grande Anse des Salines), **6,9 km** ; `pointefaula` à environ 12 km.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Plage ombragée, eaux claires et peu profondes, très populaire chez les windsurfeurs, kitesurfeurs et familles le week-end ; îlet Chevalier en face, accès en bateau, protégé par un récif | https://www.martinique.org/en/things-to-do/public-natural-sites/anse-michel |
| Lagon protégé par un récif ; « un peu plus technique que la Pointe Faula en raison de quelques hauts-fonds, ce spot très venté convient aux kitesurfeurs intermédiaires » ; école sur place ; UV particulièrement intenses ; tableau : « Intermédiaire à expert » ; meilleure période novembre–mars | https://www.aircaraibes.com/destinations/martinique/faire-kitesurf |
| Vent surtout « on » ; fond de sable, d’algues et quelques coraux ; on a pied sur une grande partie du spot ; patates de corail qui dépassent ; léger courant près de la bouée verte à droite ; oursins, chaussons ; eau 25–28 °C | https://www.bateaux.com/article/46458/5-spots-incontournables-du-kitesurf-a-l-est-de-la-martinique |
| « jusqu’à proximité de la barrière de corail, bien qu’il soit important de faire attention aux patates de corail qui peuvent dépasser » ; le léger courant près de la bouée verte, « qu’il vaut mieux éviter » ; recommandations : respecter les zones de navigation et « se renseigner auprès des habitants sur les zones de navigation autorisées » ; cours avec un professionnel pour les moins expérimentés | même page Bateaux.com (rouverte, consultée le 2026-12-14) |

- Niveau `intermediaire` : Air Caraïbes le dit ; Bateaux.com le trouve parfait pour les débutants. Version la plus
  prudente gardée.
- Réserves : Air Caraïbes est une compagnie aérienne (page commerciale), citée nommément. Sargasses : aucune page
  lue ne les signale à l’Anse Michel ; non mises dans la fiche.

## 7. `epavesstpierre` — Épaves de la rade de Saint-Pierre (Martinique)

- Coordonnées : 14.745, -61.18 — YachtWay (14°44′42″ N, 61°10′48″ W), point de la rade.
- Spot existant le plus proche : `ansedufour`, **26,8 km**.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| 8 mai 1902 : nuée ardente, la ville rasée, 40 navires détruits dans la rade ; activité de Saint-Pierre basée sur le tourisme et la plongée, « le port présentant de nombreuses épaves » | https://fr.wikipedia.org/wiki/Saint-Pierre_(Martinique) |
| Roraima, paquebot coulé en 1902 ; Nahoon, voilier coulé volontairement en 1993 ; la plupart des épaves accessibles aux plongeurs confirmés ; L’Amélie à moins de 10 m « fait la joie des débutants » ; un club propose baptêmes, formations, plongées de nuit | https://www.lonelyplanet.fr/article/la-plongee-en-martinique-le-guide-pratique |
| Épaves protégées, mouillage interdit au-dessus ; plusieurs épaves au-delà de la profondeur loisir ; coordonnées de la rade | https://yachtway.com/fr/places-to-go/saint-pierre-roadstead-the-1902-wrecks/ |
| « La rade de Saint-Pierre est profonde » ; la ville est « au sud-ouest de la montagne Pelée » | https://fr.wikipedia.org/wiki/Saint-Pierre_(Martinique) (page rouverte, consultée le 2026-12-14) |
| Les épaves de la rade « en ont fait un haut lieu du tourisme subaquatique » ; Roraima coulé en 1902 lors de l’éruption de la montagne Pelée ; Nahoon « coulé volontairement en 1993 pour créer un site de plongée artificiel » | https://www.lonelyplanet.fr/article/la-plongee-en-martinique-le-guide-pratique (page rouverte, consultée le 2026-12-14) |

- Niveau `variable` : épaves de tous niveaux.
- Réserves : YachtWay parle de 30 000 morts, Wikipédia de 26 000 : aucun chiffre de victimes dans la fiche.
  Profondeurs du Roraima très variables selon les sites vus en recherche (non lus) : non reprises.

## 8. `boisjolan` — Plage de Bois Jolan (Guadeloupe)

- Coordonnées : 16.2373, -61.3491 — OpenStreetMap, way 54890289 « Plage de Bois Jolan » (Overpass).
- Spot existant le plus proche : `caravelle` (Plage de la Caravelle — Sainte-Anne), **5,3 km**.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| À l’est du centre de Sainte-Anne ; « immense plage » de 2 km fréquentée par les familles ; cocotiers au ras de l’eau ; barrière de corail qu’on rejoint en marchant dans une mer translucide et calme ; titre « idéale pour les familles » ; « La baignade n’est pas surveillée » | https://www.lonelyplanet.fr/article/les-plus-belles-plages-de-guadeloupe |
| Rendez-vous du dimanche ; plage douce, baignade tranquille ; vue sur Marie-Galante, la Basse-Terre, les Saintes ; « en dehors des périodes où les sargasses s’y installent » | https://rci.fm/guadeloupe/infos/Informations-pratiques/Bois-Jolan-et-son-lagon-incontournable-plaisir-du-dimanche |
| Sargasses : « éviter la baignade et le contact avec les masses d’algues flottantes », quitter les zones d’échouage | https://www.guadeloupe.ars.sante.fr/media/29753/download (questions-réponses DGS, ARS Guadeloupe, mise à jour du 9 août 2018) ; même consigne sur l’affiche de l’ARS Martinique https://www.martinique.ars.sante.fr/media/60224/download |

- Niveau `debutant` : Lonely Planet (« idéale pour les familles », mer calme où l’on marche jusqu’au récif).
- Réserves : je n’ai pas trouvé de bulletin sargasses de décembre 2026 pour Sainte-Anne (les derniers vus en
  recherche datent d’août 2026, non lus) ; la fiche dit seulement de vérifier avant d’y aller. Aucune source lue
  n’atteste le kitesurf ou le snorkeling à Bois Jolan : non mis.

## 9. `iletgosier` — Îlet du Gosier (Guadeloupe)

- Coordonnées : 16.1991, -61.4911 — OpenStreetMap, way 41145378 « Îlet du Gosier » (Overpass, centre de l’îlet).
- Spot existant le plus proche : `caravelle`, **10,5 km**.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| À 600 m du Gosier ; eaux turquoise calmes, bon snorkeling ; navettes depuis le ponton de la plage de la Datcha ; petit café | https://www.lonelyplanet.com/guadeloupe/gosier/attractions/ilet-du-gosier/a/poi-sig/1556449/1317127 |
| « Le plus visité de l’archipel » ; phare, sable blanc, corail foisonnant, idéal pour le snorkeling « à condition qu’il n’y ait pas trop de monde » ; lieu de mouillage prisé des plaisanciers ; canots de 8 h au dernier retour à 17 h ; les plus sportifs y vont à la nage | https://www.lonelyplanet.fr/poi/ilet-du-gosier |
| Plage de sable blanc, raisiniers et cocotiers ; poissons tropicaux, étoiles de mer, petits coraux ; phare rouge et blanc ; accès à la nage, en bateau, en navette ou en kayak depuis la plage de la Datcha | https://lesilesdeguadeloupe.com/tourism/en-us/a-beach-lover/ilet-du-gosier |
| L’îlet « attracts swimmers, divers » ; « Located just 500 meters from the shore » ; kayak ou nage pour les bons nageurs, « But be careful, always be well-equipped, as currents can be deceptive » | même page lesilesdeguadeloupe.com (rouverte, consultée le 2026-12-14) |

- Niveau `variable`.
- Réserves : tarifs de la navette différents selon Lonely Planet (anglais et français) : non repris. Date du
  phare (1928 ou 1930 selon les sources) : non reprise.

## 10. `crashboat` — Crash Boat Beach (Aguadilla) (Porto Rico)

- Coordonnées : 18.4584, -67.1649 — Wikipédia (18.458392, -67.164863). OSM (way 222487999 « Balneario Crash
  Boat ») : 18.4578, -67.1639 : concordant.
- Spot existant le plus proche : `jobos` (Jobos Beach), **11,3 km**.
- France Diplomatie : pas de zone colorée pour Porto Rico (voir tableau).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Côte nord-ouest, Aguadilla, entre l’ancienne base Ramey et la ville ; jetées construites pour les vedettes militaires de secours aux aviateurs ; le sable a envahi la zone du quai ; restes des jetées pour la pêche et la détente ; baignade, bains de soleil, surf, snorkeling | https://en.wikipedia.org/wiki/Crash_Boat_Beach |
| Beach et reef break abrité, ne marche pas très souvent ; l’été souvent plat ; vents idéaux de nord-est ; le récif casse à droite ; parfois bondé ; « Beware of urchins, rips and rocks » ; meilleure houle d’ouest ; meilleure saison l’hiver | https://www.surf-forecast.com/breaks/Crash-Boat |

- Niveau `variable`.
- Réserves : le site officiel Discover Puerto Rico a refusé la lecture (403) : non utilisé.

## 11. `lamonserrate` — Balneario La Monserrate (Luquillo) (Porto Rico)

- Coordonnées : 18.3854, -65.7304 — OpenStreetMap, way 432711763 « Balneario La Monseratte » (orthographe OSM),
  Overpass.
- Spot existant le plus proche : `mosquitobay` (Vieques), **43,6 km** ; `flamenco` plus loin.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Route côtière vers l’est depuis San Juan jusqu’à Luquillo Beach, officiellement La Monserrate Beach (Balneario de la Monserrate) ; un mile de long, grande cocoteraie, cafétéria et douches ; La Pared « considered a dangerous beach » | https://en.wikipedia.org/wiki/Luquillo,_Puerto_Rico |
| « Also widely known as Luquillo Beach, Balneario La Monserrate is a broad public beach with … generally protected water … classic family beach » ; Luquillo dans les « Family Beaches » : « Calm water, lifeguards, nearby restaurants … ideal for families with young children » ; proximité des kiosques de Luquillo et d’El Yunque | https://welcome.topuertorico.org/thingstodo/beaches-marinas.shtml |

- Niveau `debutant` : ToPuertoRico (« ideal for families with young children »).
- Réserves : ToPuertoRico est un guide privé ancien, cité nommément. Les horaires et la saison des maîtres-nageurs
  ne sont pas dans les pages lues (un extrait de recherche parlait de saison basse sans surveillance, page non
  lue) : la fiche dit de demander à l’entrée. OSM place La Pared à environ 1,9 km.

## 12. `tugboatcur` — Tugboat (Caracasbaai) (Curaçao)

- Coordonnées : 12.0679, -68.862 — OpenStreetMap, nœud 3190150020 « Ship Wreck Tugboat » (Overpass).
- Spot existant le plus proche : `playalagun` (Playa Lagun), **42,0 km**.
- France Diplomatie : pas de page Curaçao (voir tableau).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Spot de snorkeling le plus populaire de Curaçao, baie abritée et peu profonde ; épave de 9 m couverte de coraux, éponges et gorgones ; bancs de poissons-demoiselles ; près d’une zone industrielle ; à environ 7 km à l’est de Willemstad ; entrée libre et gratuite ; plage de sable, rochers et débris de corail ; entrer au sud de la plage ; épave par 5 m ; venir tôt, spot parfois bondé ; rester loin du quai, zone industrielle interdite et dangereuse ; niveau « Intermediate » ; pas de maître-nageur | https://snorkeling-report.com/?p=1422 (page « Tugboat » de Snorkeling Report) |
| Petit tombant et plateau de sable de 15 à 20 pieds (4,5 à 6 m) ; épave à 6 pieds (3 m) sous la surface par endroits ; accès depuis la plage, gratuit ; récif et mur voisins ; bon site de plongée de nuit | https://reefsmartguides.com/tugboat-curacao/ |

- Niveau `intermediaire` : Snorkeling Report.
- Réserves : distance plage–épave différente selon les sources (174 m pour Reef Smart Guides, environ 100 m
  puis 30 m pour Snorkeling Report) : non reprise. La page de curacao.com est vide en lecture automatique.
  Aucune source ne décrit de courant sur le site : le mot n’apparaît pas dans les dangers.

## 13. `kleincuracao` — Klein Curaçao (Curaçao)

- Coordonnées : 11.989, -68.644 — OpenStreetMap, relation 13344165 « Klein Curaçao » (centre de l’îlot) ;
  Wikipédia : 11.99, -68.643. C’est le centre de l’îlot, pas la plage.
- Spot existant le plus proche : `kleinbonaire` (Klein Bonaire), **40,8 km** ; `playalagun` plus loin.

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| Îlot inhabité de 1,7 km² à 10 km au sud-est de Curaçao ; vieux phare, maison de plage et cabanes ; site de plongée réputé pour ses coraux et grottes sous-marines ; côté au vent = cimetière de bateaux battu par les vagues ; site Ramsar depuis 2018 ; tortues imbriquées, caouannes et vertes y pondent | https://en.wikipedia.org/wiki/Klein_Cura%C3%A7ao |
| Excursion à la journée en bateau ; plage de sable blanc d’un demi-mille (environ 800 m) côté sous le vent ; herbiers et sable de 3 à 15 pieds (1 à 5 m) ; tortues vertes ; récif à 120–150 m du bord, trop profond pour le masque ; entrer après la dernière cabane en venant du ponton ; traversée de 1 h 45 à 2 h, parfois agitée, surtout à l’aller ; ne pas déranger les tortues, garder ses distances quand elles respirent ; niveau « Beginner » ; pas de maître-nageur | https://www.snorkeling-report.com/spot/snorkeling-klein-curacao/ |

- Niveau `debutant` : Snorkeling Report (pour le snorkeling).
- Réserves : prix des excursions non repris.

## 14. `frenchmanscove` — Frenchman’s Cove (Portland) (Jamaïque)

- Coordonnées : 18.1755, -76.4000 — NEPA (18°10′31.7″ N, 76°23′59.9″ W).
- Spot existant le plus proche : `bostonbay` (Boston Bay), **5,0 km**.
- France Diplomatie : jaune (paroisse de Portland, hors des lieux de vigilance particulière).

| Fait | Source (consultée le 2026-12-14) |
|---|---|
| San San, Portland, à moins de 30 minutes de Port Antonio ; sable blanc fin, environ 93 m ; rivière peu profonde à l’ouest qui se jette dans l’anse ; site de ponte de tortues marines ; baignade, marche, marche dans l’eau, snorkeling ; mer « Generally calm » ; maîtres-nageurs en poste ; 9 h – 17 h ; entrée payante | https://websitearchive2020.nepa.gov.jm/new/services_products/subsites/beach_guide/beaches/frenchmans_cove.php (NEPA, Jamaïque) |
| Pass journée payant, départ avant 17 h 30 ; nourriture, boissons et glacières de l’extérieur refusées ; pas de savon près de la rivière ni de la plage | https://frenchmanscove.com/frenchmans-cove-beach-rules/ |
| Plages privées à préférer ; pas de balade seul au lever ou à la tombée du jour | page France Diplomatie Jamaïque (tableau ci-dessus) |

- Niveau `variable`.
- Réserves : les tarifs diffèrent entre la NEPA et le site de la plage : la fiche dit seulement « payante ».

---

## Photos (Wikimedia Commons)

Recherche de photos arrêtée sur consigne du coordinateur (API de recherche Commons saturée, « Search is
currently too busy » et HTTP 429). Trois photos gardées ; les onze autres fiches partent sans photo (pas
d’entrée dans `photos.json`, pas de `photoContext`).

Vérification des trois photos gardées : titre, dimensions, licence (`LicenseShortName`), auteur (`Artist`),
description et coordonnées lus dans les métadonnées du fichier (API Commons, `prop=imageinfo`, champ
`extmetadata`, qui reprend la page du fichier) ; vignette de 500 px téléchargée dans `tmp/` et regardée.
Les catégories des fichiers n’ont pas pu être relues (API saturée) : à contrôler à l’intégration.

| Spot | Fichier | Auteur | Licence | Taille | Ce qu’elle montre |
|---|---|---|---|---|---|
| `playasosua` | `Sosua beach.jpg` | Reimarhoven (Wikipédia en allemand) | domaine public | 2048 × 1536, 2004 | La baie en croissant de Sosúa vue depuis les rochers, eau turquoise, plage et collines boisées ; description « Sosua Beach ». |
| `playamacao` | `Playa Macao.jpg` | Carolinarondon | CC BY-SA 4.0 | 2392 × 1440, 2016 | Sable blanc, eau turquoise et petite vague ; description « Playa Macao en la región este de la República Dominicana ». |
| `bayahibe` | `Bayahíbe beach - 06.jpg` | Oleg Yunakov | CC BY-SA 4.0 | 4032 × 3024 | Barques et bateaux d’excursion tirés sur la plage, cocotiers ; coordonnées du fichier 18.372247, -68.841508 (sur la plage). |

Pistes repérées pour les fiches sans photo (non vérifiées, vignettes non regardées sauf mention) :

- `crashboat` : catégorie « Crash Boat Beach » — `Crash Boat Beach, Aguadilla, PR (Before Hurricane María).jpg`
  (Ktorrespr, CC BY-SA 4.0, 4288 × 2848), `Crash Boat 01.jpg` (Tom Vazquez, domaine public, 2272 × 1704),
  `On the pier at Crash Boat Beach in Borinquen, Aguadilla, Puerto Rico.jpg` (CC BY-SA 4.0, avec coordonnées).
- `kleincuracao` : catégories « Klein Curaçao » et « Beaches of Klein Curaçao » — `Klein Curacao (34873648396).jpg`
  (dronepicr, CC BY 2.0, 3682 × 2760, vue aérienne), `Klein Curacao.jpg` (Drei07, CC BY-SA 4.0, 4000 × 3000, vue
  depuis la plage), `The deserted island (Unsplash).jpg` (CC0, 4272 × 2848).
- `lamonserrate` : catégorie « Luquillo Beach » — `Balneario de Luquillo PR - panoramio.jpg` (Eli Quinones,
  CC BY-SA 3.0, 3648 × 2736, coordonnées 18.388869, -65.728635), `Luquillo Beach in Puerto Rico.jpg`
  (Güldem Üstün, CC BY 2.0), `Playa Luquillo, beach in Puerto Rico.jpg` (Jami430, CC BY-SA 4.0).
- `bayahibe` (autres) : série « Bayahíbe beach - NN.jpg » d’Oleg Yunakov (CC BY-SA 4.0, avec coordonnées).
- `playaencuentro` : aucune catégorie « Playa Encuentro » sur Commons ; recherche plein texte non aboutie.
- `frenchmanscove` : la catégorie « Frenchman's Cove (Jamaica) » n’existe pas ou est vide ; à chercher autrement.
- `ansesdarlet`, `ansemichel`, `epavesstpierre`, `boisjolan`, `iletgosier`, `tugboatcur` : catégories à essayer
  « Les Anses-d'Arlet », « Anse Michel », « Saint-Pierre, Martinique », « Plage de Bois Jolan »,
  « Îlet du Gosier », « Tugboat (Curaçao) » / « Caracasbaai » — non interrogées.

---

## Écartés

- **Îlet Caret (Grand Cul-de-sac marin, Guadeloupe)** : le communiqué du Parc national de la Guadeloupe du
  2 janvier 2026 (https://guadeloupe-parcnational.fr/sites/guadeloupe-parcnational.fr/files/2026-01/Communiqu%C3%A9%20de%20presse%20-%20%C3%8Elet%20Caret%202026.pdf,
  lu le 2026-12-14) dit l’accostage et le débarquement interdits, par arrêté municipal de Sainte-Rose, « jusqu’au
  30 juin 2026 ». Je n’ai pas trouvé la règle en vigueur en décembre 2026 : spot non ajouté.
- **Grand Cul-de-sac marin en kayak (Guadeloupe)** : la page Esprit Parc national de la sortie kayak a refusé la
  lecture (403) ; les règles du cœur de parc pour le kayak ne sont pas dans les pages lues (Lonely Planet dit
  seulement que les activités y sont réglementées et que l’îlet Fajou est interdit d’accostage). Non ajouté.
- **La Parguera (Porto Rico)** : sources contradictoires sur la baignade dans la baie bioluminescente (permise la
  plupart des nuits selon des extraits de Discover Puerto Rico, « interdite par la loi » selon un loueur) ; site
  officiel illisible (403). Non ajouté.
- **Tamarindo (Culebra, Porto Rico)** : pas d’article Wikipédia, page Snorkeling Report introuvable (404) ;
  à environ 2 km de Flamenco. Non ajouté.
- **Bahía de las Águilas (République dominicaine)** : article Wikipédia lu (parc national Jaragua, 8 km de plage,
  très isolée, à 25 km de Pedernales), zone jaune ; écartée faute d’une seconde source lue sur l’accès et la
  sécurité dans un lieu aussi isolé, près de la frontière haïtienne.
- **Las Terrenas / Playa Bonita (République dominicaine)** : non retenus ; France Diplomatie cite Las Terrenas
  parmi les secteurs touchés par la délinquance (zone jaune toutefois).
- **Anse Couleuvre (Martinique)** : article Wikipédia lu (anse de sable noir du Prêcheur face à l’îlet la Perle),
  mais aucune source sur les conditions de baignade ou de snorkeling lue : remplacée par d’autres spots.
- **Grande Anse d’Arlet (Martinique)** : seulement des pages commerciales et un forum en recherche ; j’ai pris la
  plage voisine du Bourg des Anses-d’Arlet, bien documentée par Snorkeling Report.
- **Bull Bay (Jamaïque)** : non étudiée en détail ; proche de Kingston, ville pour laquelle France Diplomatie
  demande une vigilance particulière. Frenchman’s Cove préférée.
- **Playa Porto Marie, Playa Lagun (Curaçao)** : Playa Lagun et Grote Knip sont déjà au catalogue ; Porto Marie
  non étudiée faute de temps.

## Doutes restants

- **Requins à Playa Encuentro** : seul Surf-Forecast les cite, dans sa liste générique de dangers. Fiche gardée
  avec la mention attribuée ; à retirer si l’intégrateur juge la source insuffisante, ou à écarter le spot selon
  la règle « sujet grave non vérifiable ».
- **Sargasses** : pas de bulletin de décembre 2026 lu pour Sainte-Anne (Guadeloupe) ni pour la côte atlantique de
  la Martinique.
- **Curaçao et Porto Rico** : France Diplomatie ne publie pas de couleur pour ces territoires.


## Relecture du coordinateur (2026-12-14)

- **Écarté : `playaencuentro` (Playa Encuentro).** Seul Surf-Forecast cite les requins, dans sa liste de dangers, sans détail ni autre source. Règle du brief : un sujet de sécurité grave non vérifiable écarte le spot. Sa section plus haut est gardée pour mémoire ; la fiche n’est pas intégrée.

- **Niveau repassé à « variable »** pour `boisjolan`, `lamonserrate` : les sources parlent de familles, d’enfants ou de petits fonds, pas de débutants ; le brief ne permet « debutant » que si une source le dit.
- **Niveau « debutant » confirmé** pour `kleincuracao` : Snorkeling Report affiche « Level required : Beginner » (page relue le 2026-12-14).

## Corrections de relecture (2026-12-14)

Pages rouvertes (déjà citées dans le tableau de la fiche, `curl`, une requête toutes les 3 s) : Bateaux.com
(`ansemichel`), Divernet (`bayahibe`), Wikipédia Saint-Pierre et Lonely Planet plongée (`epavesstpierre`),
lesilesdeguadeloupe.com (`iletgosier`). La page Air Caraïbes a été téléchargée mais pas utilisée.

**Commun République dominicaine et Porto Rico (décision du coordinateur).** Saison des cyclones ajoutée d’après
le tableau France Diplomatie ci-dessus : « cyclones de juin à novembre » (République dominicaine) et
« dépressions tropicales très fréquentes entre juin et novembre » (Porto Rico, page États-Unis). La couleur jaune
seule n’est pas reprise comme danger.

- `playasosua` : desc « agréable pour nager en journée » → « agréable pour nager » (Lonely Planet ne dit pas « en journée »).
  Carnet : « une douzaine » → « plus d’une douzaine » de sites de plongée (Frommer’s). Danger nuit de France
  Diplomatie : ⚠ → 🌙 (conseil de nuit). Danger 🌪 et `season` : cyclones de juin à novembre (France Diplomatie).
- `bayahibe` : desc « cargo de 72 m » → « épave de 72 m » (Divernet ne dit pas cargo) ; « musée sous-marin »
  gardé et attribué à Divernet, galions précisés « espagnols » (page rouverte : « unique underwater shipwreck
  museum », galions espagnols). Tip « Réserve ta plongée avec un centre du village » (Divernet : « one of the
  local dive operators », page rouverte). Carnet : « port de plongée » retiré. Danger 🌙 : « Divernet a noté une
  visibilité réduite le jour de sa plongée » (état d’un jour, pas permanent). Danger 🌪 ajouté (4ᵉ danger, permis
  quand France Diplomatie en ajoute un grave), `season` cyclones, France Diplomatie ajoutée au `sourceLabel`.
- `playamacao` : desc « Wikipédia la dit populaire » → « Wikipédia décrit un sable blanc et une eau claire »
  (avis de fréquentation non sourcé) ; « vent offshore » → « vent de terre » ; « beach break » expliqué (vague sur
  fond de sable). Tip : chiffre de 16 % attribué aux statistiques de Surf-Forecast. Danger ⚠ : « Bávaro – Punta
  Cana, dans la même région » (Macao n’est pas nommé par France Diplomatie), « zones touristiques » retiré (pas
  dans la source). Danger 🌪 et `season` : cyclones (France Diplomatie). Carnet : « l’un des rares beach breaks
  du pays » → « l’une des rares plages du pays propices au surf » (mots de Wikipédia).
- `ansesdarlet` : desc « accueillent souvent des tortues vertes » → « abritent des tortues vertes » (pas de
  fréquence dans la source). Règle des 5 m attribuée à Snorkeling Report comme un conseil (tip, danger 🐢, carnet),
  pas comme une règle officielle (aucun texte officiel trouvé, voir réserves).
- `ansemichel` : desc « vent surtout « onshore » » → « vent surtout de mer ». Danger 🪸 réécrit « Près de la
  barrière de corail, des patates de corail peuvent dépasser » (Bateaux.com rouvert : « jusqu’à proximité de la
  barrière de corail […] patates de corail qui peuvent dépasser » ; « surtout » retiré). Danger 🌀 « mieux vaut
  l’éviter » gardé (Bateaux.com : « qu’il vaut mieux éviter »). Carnet « respecte les zones de navigation » →
  « renseigne-toi sur place sur les zones de navigation autorisées » (Bateaux.com, recommandations). Niveau
  `intermediaire` gardé (Air Caraïbes ; version la plus prudente face à Bateaux.com).
- `epavesstpierre` : desc « Rade profonde au pied de la montagne Pelée » → « Rade profonde au sud-ouest de la
  montagne Pelée » (Wikipédia rouverte : « La rade de Saint-Pierre est profonde », ville « au sud-ouest de la
  montagne Pelée ») ; « haut lieu de la plongée » → attribué à Lonely Planet (« haut lieu du tourisme
  subaquatique », page rouverte) ; « coulé volontairement en 1993 pour la plongée » confirmé (Lonely Planet).
  Carnet « au pied de » → « au sud-ouest de ».
- `boisjolan` : desc et tip « beaucoup de Guadeloupéens », « attire beaucoup de monde » retirés → « rendez-vous du
  dimanche » (mots de RCI). Danger 🦠 : consigne de l’ARS datée de 2018 (« En 2018, l’ARS conseillait… ») et
  « vérifie les bulletins du moment ». Niveau déjà `variable` ; le texte ne dit pas « débutant ».
- `iletgosier` : carnet « à quelques minutes de navette » → « accessible en navette ». Distance : 600 m (Lonely
  Planet) et 500 m (office de tourisme des îles de Guadeloupe, page rouverte) donnés tous les deux. Baignade
  confirmée (« attracts swimmers »). Danger 🌀 ajouté : courants « trompeurs » pour la traversée à la nage ou en
  kayak (même page). Danger 👥 passé dans le tip (citation Lonely Planet gardée) ; danger 🏊 étendu à la
  traversée à la nage. Carnet `respect` : méfiance des courants en traversée. Kayak gardé (accès en kayak attesté).
- `crashboat` : desc « marchent rarement et souvent plats » → « ne marchent pas très souvent et sont souvent
  plates l’été » (Surf-Forecast) ; « beach break » et « reef » remplacés par « vagues abritées, sur sable et sur
  récif ». Dangers : 👥 passé dans le carnet `respect` ; ajout de 🏊 (aucune source sur la surveillance) et de 🌪
  (France Diplomatie, Porto Rico) ; France Diplomatie ajoutée au `sourceLabel` ; `season` complétée.
- `lamonserrate` : traductions en/es « le long de » → « au bout de » la route côtière (le français n’a pas changé).
  Danger La Pared : 🌊 → ⚠ (aucune cause nommée), « balneario » expliqué (la plage publique aménagée). Danger 🏊
  réécrit avec réserve : « ToPuertoRico, un guide ancien, cite des maîtres-nageurs sans donner d’horaires : demande
  à l’entrée s’ils sont en poste ». Carnet « Baigne-toi près des maîtres-nageurs » → « Demande à l’entrée si les
  maîtres-nageurs sont en poste ». Tip : phrase sur les maîtres-nageurs retirée (redite du danger). Danger 🌪 et
  `season` (France Diplomatie, Porto Rico) ; France Diplomatie ajoutée au `sourceLabel`. Niveau déjà `variable`.
- `tugboatcur` : danger 🚫 « même sans bateau » retiré (absent de Snorkeling Report). Niveau `intermediaire` →
  `variable` : Snorkeling Report donne « Intermediate » pour le snorkeling seulement et la fiche couvre aussi la
  plongée (même raisonnement que le coordinateur pour `kleincuracao`) ; la desc le dit en citant Snorkeling Report.
- `kleincuracao` : niveau `debutant` → `variable` (décision du coordinateur) ; desc : niveau débutant attribué à
  Snorkeling Report pour le snorkeling près de la plage ; récif « trop profond pour le masque, selon la même
  source » ; « viennent se nourrir » → « avec des tortues vertes » (carnet : « brouter » retiré).
- `frenchmanscove` : desc « où l’on marche » retiré (la NEPA dit seulement « rivière peu profonde »). Danger 🚤
  ajouté : France Diplomatie conseille de passer par des partenaires fiables des hôtels pour la plongée et les
  sorties en mer (tableau France Diplomatie, Jamaïque).

### Noms ajustés pour Poulpy (2026-12-14)

- `crashboat` : nom « Crash Boat Beach — Aguadilla ».
- `lamonserrate` : nom « Balneario La Monserrate — Luquillo ».
- `frenchmanscove` : nom « Frenchman’s Cove — Portland ».
- `ansemichel` : nom « Anse Michel (Cap Chevalier) ».

Poulpy fait un mot-clé de chaque partie de nom autour d’un tiret : un tiret quand la partie est un vrai nom de lieu, des parenthèses quand elle ferait un mot courant (Michel, raie, domino).
