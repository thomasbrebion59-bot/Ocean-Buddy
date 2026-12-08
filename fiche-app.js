/* Fiche d'un spot : rendu de #detail (pages, héros, activités, faune et gestes pour préserver, source). Sorti d'app.js
   le 8 déc. 2026 sans changer le comportement (lot 0a, DIRECTION.md § 9.1) ; propriétaire ensuite : lot D.
   Script classique chargé juste AVANT app.js : ses fonctions restent globales, aux mêmes noms (onclick d'index.html,
   navigation.js, replis.js, spot-*.js…). Elles lisent l'état d'app.js (SPOTS, currentSpot, favs, sportIcon…) seulement
   quand on les appelle, jamais au chargement : au chargement, ce fichier ne pose que des tables de données et des
   déclarations. Les écoutes (clic, clavier, parallaxe, arrivée sur la fiche) sont posées par ficheAppEcoutes(), qu'app.js
   appelle à l'endroit exact où elles étaient posées avant : l'ordre des écoutes et des appels est inchangé.
   Événement ajouté : « ocean:fiche » {id} à l'ouverture d'une fiche (openSpot), sur document, avec propagation vers window. */
/* ================= FAUNE & FLORE ================= */
var BIOZONE={"manche_bzh":{"l":"Manche, mer du Nord & Bretagne","s":"Eaux fraîches à fort marnage, fonds de sable et de roche couverts d'algues.","sp":[["Bar européen","Dicentrarchus labrax","p","","Chasse dans l'écume et les courants de marée : les surfeurs le croisent souvent au lever du jour."],["Lieu jaune","Pollachius pollachius","p","","Poisson de roche curieux, fréquent autour des épaves et des tombants bretons."],["Vieille commune","Labrus bergylta","p","","Grosse labre colorée des champs de laminaires, chacune tient un territoire."],["Phoque veau-marin","Phoca vitulina","m","*","Colonies en baie de Somme et dans les Sept-Îles ; à observer de loin, sans l'approcher."],["Grand dauphin","Tursiops truncatus","m","*","Groupes sédentaires en Normandie et autour des Glénan."],["Araignée de mer","Maja squinado","i","","Migre vers la côte au printemps pour muer ; emblème des casiers bretons."],["Méduse boussole","Chrysaora hysoscella","i","!","Reconnaissable à ses 16 rayons bruns : urticante, on ne la touche pas."],["Laminaire digitée","Laminaria digitata","a","","Forme les forêts sous-marines découvertes aux grandes marées."],["Fucus vésiculeux","Fucus vesiculosus","a","","L'algue à vésicules qui craque sous le pied sur les rochers de l'estran."]]},"atl_iber":{"l":"Golfe de Gascogne & côtes ibériques","s":"Océan ouvert et remontées d'eau froide riches en plancton : beaucoup de vie au large.","sp":[["Bar européen","Dicentrarchus labrax","p","","Suit les bancs de sable et les baïnes, là où la vague brasse la nourriture."],["Sardine","Sardina pilchardus","p","","Les bancs argentés attirent dauphins, thons et oiseaux plongeurs."],["Maigre","Argyrosomus regius","p","","Grand poisson des estuaires landais, capable de grogner avec sa vessie natatoire."],["Dauphin commun","Delphinus delphis","m","*","Le plus fréquent du golfe ; on le voit chasser en groupes serrés."],["Poisson-lune","Mola mola","p","","Vient se chauffer à plat en surface les jours calmes : impressionnant mais inoffensif."],["Vive","Echiichthys vipera","p","!","Enfouie dans le sable, son épine dorsale est très douloureuse : traîne les pieds en entrant."],["Physalie","Physalia physalis","i","!","La « galère portugaise » arrive avec le vent d'ouest : brûlure sévère, ne jamais toucher."],["Oyat","Ammophila arenaria","a","*","L'herbe des dunes qui fixe le sable : marcher dessus détruit la dune."]]},"medit":{"l":"Méditerranée","s":"Mer chaude et claire, pauvre en plancton mais riche en espèces, autour des herbiers.","sp":[["Mérou brun","Epinephelus marginatus","p","*","Sauvé par la protection depuis 1980 ; curieux, il vient souvent voir les plongeurs."],["Saupe","Sarpa salpa","p","","Bancs dorés qui broutent l'herbier de posidonie en plein jour."],["Girelle","Coris julis","p","","Change de sexe et de couleur en grandissant : les mâles sont bleu-orange."],["Rascasse rouge","Scorpaena scrofa","p","!","Immobile et parfaitement camouflée sur la roche : ses épines sont venimeuses."],["Tortue caouanne","Caretta caretta","r","*","Pond de plus en plus souvent sur les plages du nord-ouest méditerranéen."],["Poulpe commun","Octopus vulgaris","i","","Change de couleur et de texture en une seconde ; il bouche son trou avec des coquilles."],["Grande nacre","Pinna nobilis","i","*","Le plus grand coquillage de Méditerranée, décimé depuis 2016 par un parasite."],["Posidonie","Posidonia oceanica","a","*","Ce n'est pas une algue mais une plante à fleurs : ses herbiers abritent 25 % des espèces."]]},"macaro":{"l":"Canaries & Macaronésie","s":"Îles volcaniques en plein Atlantique : eaux tièdes et tombants noirs.","sp":[["Ange de mer","Squatina squatina","p","*","Requin plat en danger critique ailleurs, encore régulier sur les fonds sableux canariens."],["Mérou des Canaries","Mycteroperca fusca","p","","Endémique de Macaronésie, souvent posé à l'entrée des grottes."],["Poisson-perroquet","Sparisoma cretense","p","","Broute la roche et fabrique du sable en la digérant."],["Tortue caouanne","Caretta caretta","r","*","Les juvéniles traversent l'Atlantique et grandissent autour des îles."],["Raie pastenague","Taeniura grabata","p","!","Posée dans le sable ; son dard est défensif, on la contourne sans la survoler."],["Dauphin tacheté","Stenella frontalis","m","*","Groupes joueurs au large, souvent visibles depuis les spots exposés."],["Cystoseire","Gongolaria abies-marina","a","","Petites forêts brunes des zones battues, en fort déclin aux Canaries."]]},"atl_nord":{"l":"Atlantique nord froid","s":"Eau froide et très oxygénée : peu d'espèces, mais des forêts d'algues et de grands animaux.","sp":[["Phoque gris","Halichoerus grypus","m","*","Colonies bruyantes sur les îlots ; curieux, il suit parfois les surfeurs."],["Requin pèlerin","Cetorhinus maximus","p","*","Deuxième plus grand poisson du monde : il filtre le plancton, bouche grande ouverte."],["Macareux moine","Fratercula arctica","o","*","Niche en terrier sur les falaises d'avril à août."],["Lompe","Cyclopterus lumpus","p","","Se colle aux rochers par une ventouse ; le mâle garde les œufs."],["Orque","Orcinus orca","m","*","Populations résidentes en Norvège, qui suivent les bancs de harengs en hiver."],["Laminaire hyperboréenne","Laminaria hyperborea","a","","Bâtit de vraies forêts sous-marines, refuge de milliers de juvéniles."],["Anémone dahlia","Urticina felina","i","","Fixée dans les cuvettes, elle se couvre de graviers pour se camoufler."]]},"redsea":{"l":"Mer Rouge","s":"Mer chaude et très salée, bordée d'un récif corallien presque continu.","sp":[["Poisson-clown à trois bandes","Amphiprion bicinctus","p","","Endémique de mer Rouge, il vit dans une anémone qui ne le pique pas."],["Napoléon","Cheilinus undulatus","p","*","Peut dépasser 2 m ; espèce menacée, protégée en Égypte."],["Poisson-lion","Pterois volitans","p","!","Magnifique et immobile : ses rayons sont venimeux, on garde ses distances."],["Requin-baleine","Rhincodon typus","p","*","Filtreur inoffensif, de passage au printemps."],["Tortue verte","Chelonia mydas","r","*","Broute les herbiers ; ne jamais la toucher ni lui barrer la remontée."],["Murène géante","Gymnothorax javanicus","p","!","Bouche ouverte pour respirer, pas pour menacer — mais elle mord si on l'approche."],["Corail de feu","Millepora dichotoma","c","!","Ce n'est pas un vrai corail : le frôler provoque une brûlure durable."],["Acropore de table","Acropora spp.","c","*","Bâtisseur du récif, très sensible au réchauffement de l'eau."]]},"carib":{"l":"Caraïbes","s":"Eaux tièdes et transparentes : récifs, herbiers et mangroves imbriqués.","sp":[["Poisson-perroquet feu","Sparisoma viride","p","*","Un seul individu produit des centaines de kilos de sable blanc par an."],["Raie pastenague américaine","Hypanus americanus","p","!","Se pose dans le sable des lagons ; on entre en traînant les pieds."],["Tarpon","Megalops atlanticus","p","","Argenté et massif, il remonte respirer à la surface."],["Poisson-lion","Pterois volitans","p","!","Espèce invasive venue du Pacifique, chassée pour protéger le récif."],["Tortue imbriquée","Eretmochelys imbricata","r","*","Broute les éponges du récif ; en danger critique."],["Lambi","Lobatus gigas","i","*","Grand coquillage rose, surexploité et désormais réglementé."],["Corail corne d'élan","Acropora palmata","c","*","Bâtisseur des crêtes récifales, décimé depuis les années 1980."],["Herbier de thalassie","Thalassia testudinum","a","","Nurserie des juvéniles et garde-manger des tortues vertes."]]},"bresil":{"l":"Côtes du Brésil","s":"Longue façade tropicale : plages de sable, récifs bas et mangroves.","sp":[["Mérou géant","Epinephelus itajara","p","*","Peut atteindre 400 kg ; pêche interdite au Brésil depuis 2002."],["Poisson-chirurgien bleu","Acanthurus coeruleus","p","","Porte un scalpel articulé à la base de la queue."],["Tortue olivâtre","Lepidochelys olivacea","r","*","Pond en masse sur les plages du nord-est."],["Dauphin de Guyane","Sotalia guianensis","m","*","Petit dauphin côtier discret, sensible au dérangement."],["Baleine à bosse","Megaptera novaeangliae","m","*","Vient mettre bas d'août à novembre au large d'Abrolhos."],["Crabe violoniste","Leptuca spp.","i","","Le mâle agite une pince démesurée sur la vase des mangroves."],["Palétuvier rouge","Rhizophora mangle","a","*","Ses racines en arceaux servent de nurserie à tout le récif."]]},"pac_trop":{"l":"Pacifique tropical","s":"Îles volcaniques cernées de récifs frangeants, en pleine eau chaude.","sp":[["Tortue verte","Chelonia mydas","r","*","La honu hawaïenne se repose sur le sable : garder 3 m de distance est la règle."],["Poisson-cocher","Zanclus cornutus","p","","Museau long et nageoire en fouet, il picore le corail par deux."],["Baliste Picasso","Rhinecanthus rectangulus","p","","Poisson-emblème d'Hawaï (humuhumunukunukuāpuaʻa), il défend son coin de récif sur les platiers du Pacifique."],["Requin à pointes noires","Carcharhinus melanopterus","p","!","Timide et commun dans les lagons ; on sort calmement de l'eau s'il insiste."],["Raie manta","Mobula alfredi","p","*","Filtre le plancton ; ses taches ventrales identifient chaque individu."],["Phoque moine d'Hawaï","Neomonachus schauinslandi","m","*","Moins de 1 500 individus : l'approcher est interdit par la loi."],["Corail corne de cerf","Pocillopora spp.","c","*","Premier bâtisseur des récifs jeunes, très sensible au blanchissement."]]},"indo_pac":{"l":"Triangle de corail","s":"La zone la plus riche du monde : plus de 600 espèces de coraux à elle seule.","sp":[["Poisson-clown","Amphiprion ocellaris","p","","Toujours dans son anémone ; le plus gros du groupe devient femelle."],["Poisson-ange empereur","Pomacanthus imperator","p","","Le juvénile, bleu à spirales blanches, ne ressemble pas à l'adulte."],["Napoléon","Cheilinus undulatus","p","*","Espèce menacée par la pêche pour l'aquarium et la restauration."],["Requin de récif à pointes blanches","Triaenodon obesus","p","!","Se repose sous les patates de corail la journée ; inoffensif si on le laisse."],["Tortue imbriquée","Eretmochelys imbricata","r","*","Bec en bec d'aigle pour extraire les éponges du récif."],["Bénitier géant","Tridacna gigas","i","*","Jusqu'à 200 kg ; sa chair colorée abrite des algues symbiotiques."],["Nudibranche","Nembrotha spp.","i","","Limace de mer fluo : ses couleurs préviennent qu'elle est toxique."],["Acropore branchu","Acropora spp.","c","*","Construit la charpente du récif ; blanchit dès +1 °C prolongé."]]},"oc_indien":{"l":"Océan Indien occidental","s":"Atolls et lagons peu profonds, sur fond de sable corallien blanc.","sp":[["Raie manta océanique","Mobula birostris","p","*","Jusqu'à 7 m d'envergure ; se rassemble sur les stations de nettoyage."],["Requin-baleine","Rhincodon typus","p","*","Filtreur pacifique ; nager devant lui est interdit aux Maldives."],["Poisson-papillon","Chaetodon spp.","p","","Vit en couple fidèle, indicateur de la santé du récif."],["Tortue verte","Chelonia mydas","r","*","Vient brouter les herbiers du lagon à marée haute."],["Murène ruban","Rhinomuraena quaesita","p","","Naît mâle noir, devient bleu puis femelle jaune."],["Poisson-pierre","Synanceia verrucosa","p","!","Le poisson le plus venimeux du monde, invisible sur le fond : ne jamais poser le pied nu."],["Corail cerveau","Platygyra spp.","c","*","Colonies massives dont les sillons évoquent un cerveau."]]},"pac_est":{"l":"Pacifique est tropical","s":"Côtes chaudes bordées de mangroves, balayées par des remontées d'eau riche.","sp":[["Raie mobula","Mobula munkiana","p","*","Saute hors de l'eau en groupes de plusieurs centaines."],["Tortue olivâtre","Lepidochelys olivacea","r","*","Pontes massives (arribadas) sur quelques plages seulement."],["Requin-marteau halicorne","Sphyrna lewini","p","!","Se rassemble en bancs au large ; espèce en danger critique."],["Dauphin tacheté pantropical","Stenella attenuata","m","*","Suit les bancs de thons, souvent en groupes de plusieurs centaines."],["Baleine à bosse","Megaptera novaeangliae","m","*","Deux populations s'y croisent, l'une du nord, l'autre du sud."],["Crocodile américain","Crocodylus acutus","r","!","Présent dans certains estuaires : se renseigner localement avant de se baigner."],["Palétuvier","Rhizophora mangle","a","*","La mangrove filtre l'eau et sert de nurserie au récif voisin."]]},"galapagos":{"l":"Galápagos","s":"Trois courants s'y rencontrent : une faune unique au monde, très protégée.","sp":[["Iguane marin","Amblyrhynchus cristatus","r","*","Le seul lézard au monde qui broute des algues en plongée."],["Otarie des Galápagos","Zalophus wollebaeki","m","*","Joueuse sous l'eau ; les mâles territoriaux se tiennent à distance."],["Manchot des Galápagos","Spheniscus mendiculus","o","*","Le seul manchot vivant au nord de l'équateur."],["Requin-marteau halicorne","Sphyrna lewini","p","!","Bancs de plusieurs centaines à Darwin et Wolf."],["Tortue verte du Pacifique","Chelonia mydas agassizii","r","*","Se nourrit dans les baies peu profondes de l'archipel."],["Poisson-lune à tête de mouton","Mola alexandrini","p","","Remonte des eaux froides pour se faire nettoyer en surface."],["Cormoran aptère","Phalacrocorax harrisi","o","*","A perdu l'usage du vol : il chasse uniquement en plongée."]]},"humboldt":{"l":"Courant de Humboldt","s":"Une des mers les plus productives du globe : eau froide, vie foisonnante.","sp":[["Anchois du Pérou","Engraulis ringens","p","","Le poisson le plus pêché de la planète ; base de toute la chaîne."],["Otarie à crinière","Otaria flavescens","m","*","Colonies bruyantes sur les rochers ; les mâles pèsent 300 kg."],["Manchot de Humboldt","Spheniscus humboldti","o","*","Niche dans le guano des îles ; population en déclin."],["Dauphin obscur","Lagenorhynchus obscurus","m","*","Acrobate, il enchaîne les sauts en groupes serrés."],["Poisson-lune","Mola mola","p","","Attiré par les eaux riches en méduses."],["Chinchorro géant","Macrocystis pyrifera","a","*","Le kelp géant pousse jusqu'à 50 cm par jour et abrite tout l'écosystème."],["Loutre de mer du Chili","Lontra felina","m","*","Le « chungungo », plus petite loutre marine du monde, très menacée."]]},"benguela":{"l":"Afrique australe","s":"Remontées d'eau glacée du Benguela : forêts de kelp et gros prédateurs.","sp":[["Otarie à fourrure du Cap","Arctocephalus pusillus","m","*","Colonies de dizaines de milliers d'individus le long de la côte."],["Grand requin blanc","Carcharodon carcharias","p","!","Présent au large ; se renseigner sur les consignes locales et les shark spotters."],["Baleine franche australe","Eubalaena australis","m","*","Vient mettre bas près du bord de juin à novembre."],["Manchot du Cap","Spheniscus demersus","o","*","En danger : la population a chuté de plus de 95 % en un siècle."],["Dauphin commun à long bec","Delphinus capensis","m","*","Suit la « sardine run », l'une des plus grandes migrations du monde."],["Kelp du Cap","Ecklonia maxima","a","","Ses stipes flottants forment des forêts denses le long des côtes rocheuses."],["Homard du Cap","Jasus lalandii","i","","Vit dans le kelp ; sa pêche est strictement encadrée."]]},"cal_kelp":{"l":"Californie","s":"Eau froide et forêts de kelp géant, parmi les habitats les plus riches du Pacifique.","sp":[["Loutre de mer","Enhydra lutris","m","*","Casse les oursins sur son ventre ; sans elle, le kelp disparaît."],["Otarie de Californie","Zalophus californianus","m","*","Bruyante sur les pontons, très rapide sous l'eau."],["Garibaldi","Hypsypops rubicundus","p","*","Poisson orange vif, emblème marin de Californie et protégé."],["Grand requin blanc","Carcharodon carcharias","p","!","Les juvéniles fréquentent les eaux peu profondes en été."],["Baleine grise","Eschrichtius robustus","m","*","Passe deux fois par an le long de la côte lors de sa migration."],["Kelp géant","Macrocystis pyrifera","a","*","Peut dépasser 30 m et pousser 50 cm par jour."],["Oursin violet","Strongylocentrotus purpuratus","i","","En surnombre, il rase les forêts de kelp et crée des « déserts d'oursins »."]]},"aus_nz":{"l":"Australie & Nouvelle-Zélande","s":"Des récifs tropicaux au nord aux forêts d'algues tempérées au sud.","sp":[["Dragon de mer feuillu","Phycodurus eques","p","*","Endémique du sud australien ; camouflé en algue, c'est le mâle qui porte les œufs."],["Requin-baleine","Rhincodon typus","p","*","Rassemblement de mars à juillet à Ningaloo."],["Dauphin de Nouvelle-Zélande","Cephalorhynchus hectori","m","*","Le plus petit dauphin marin du monde, en danger."],["Requin bouledogue","Carcharhinus leucas","p","!","Remonte dans les estuaires troubles : on évite de s'y baigner à l'aube."],["Cuboméduse","Chironex fleckeri","i","!","Au nord tropical d'octobre à mai : combinaison anti-méduse obligatoire."],["Otarie à fourrure","Arctocephalus forsteri","m","*","Recolonise peu à peu les côtes néo-zélandaises."],["Kelp taureau","Durvillaea antarctica","a","","Lanières coriaces qui encaissent les houles les plus violentes."]]},"japon":{"l":"Japon","s":"Rencontre du courant chaud Kuroshio et du courant froid Oyashio.","sp":[["Sériole du Japon","Seriola quinqueradiata","p","","Prédateur rapide qui longe les caps et les pointes exposées."],["Tortue caouanne","Caretta caretta","r","*","Le Japon accueille les principales pontes du Pacifique nord."],["Dauphin d'Indo-Pacifique","Tursiops aduncus","m","*","Groupes résidents autour des îles du sud."],["Poisson-lune","Mola mola","p","","Le Kuroshio en amène régulièrement près des côtes."],["Crabe-araignée géant","Macrocheira kaempferi","i","","Jusqu'à 3,8 m d'envergure : le plus grand arthropode vivant."],["Wakamé","Undaria pinnatifida","a","","Algue cultivée depuis des siècles, devenue invasive ailleurs dans le monde."]]},"atl_sud":{"l":"Patagonie atlantique","s":"Plateau continental froid et venteux, riche en mammifères marins.","sp":[["Baleine franche australe","Eubalaena australis","m","*","Vient se reproduire dans le golfe Nuevo de juin à décembre."],["Orque","Orcinus orca","m","*","Célèbre pour s'échouer volontairement pour attraper les jeunes otaries."],["Manchot de Magellan","Spheniscus magellanicus","o","*","Colonies de plusieurs centaines de milliers de couples."],["Otarie à crinière","Otaria flavescens","m","*","Présente toute l'année sur les plages de galets."],["Dauphin de Commerson","Cephalorhynchus commersonii","m","*","Noir et blanc, il joue volontiers dans les vagues d'étrave."],["Kelp géant","Macrocystis pyrifera","a","*","Forme des forêts jusqu'au détroit de Magellan."]]},"lac_alpin":{"l":"Lac d'eau douce","s":"Eau douce, froide et claire : rien à voir avec la mer, une faune bien à elle.","sp":[["Omble chevalier","Salvelinus alpinus","p","*","Poisson des lacs profonds et froids, indicateur d'une eau de qualité."],["Perche commune","Perca fluviatilis","p","","Chasse en bandes près des pontons et des herbiers."],["Brochet","Esox lucius","p","","Embusqué dans les roselières, c'est le grand prédateur du lac."],["Corégone","Coregonus lavaretus","p","","La « féra » des lacs alpins, pêchée depuis toujours."],["Écrevisse à pattes blanches","Austropotamobius pallipes","i","*","Espèce protégée, très sensible à la pollution."],["Roseau commun","Phragmites australis","a","*","La roselière filtre l'eau et abrite les nichées : on ne la piétine pas."],["Characée","Chara spp.","a","","Tapis d'herbiers immergés qui signalent une eau pauvre en nutriments."]]},"cenote":{"l":"Cénote (eau douce souterraine)","s":"Puits calcaire alimenté par une rivière souterraine : eau douce, claire et fraîche.","sp":[["Tétra aveugle","Astyanax mexicanus","p","*","La forme cavernicole a perdu les yeux et la pigmentation."],["Poisson-chat des cénotes","Rhamdia guatemalensis","p","","Se repère aux barbillons dans l'obscurité totale."],["Crevette de cénote","Typhlatya spp.","i","*","Translucide et minuscule, endémique du Yucatán."],["Molly du Yucatán","Poecilia velifera","p","","Vit dans la couche d'eau douce, au-dessus de l'eau salée."],["Racines aériennes","Ficus spp.","a","","Descendent parfois de 20 m pour atteindre l'eau."]]},"riviere":{"l":"Fleuve (eau douce)","s":"Eau douce courante, avec des poissons migrateurs qui font l'aller-retour vers l'océan.","sp":[["Saumon quinnat","Oncorhynchus tshawytscha","p","*","Le plus grand saumon du Pacifique ; remonte le fleuve pour se reproduire."],["Esturgeon blanc","Acipenser transmontanus","p","*","Peut vivre plus de 100 ans et dépasser 6 m."],["Truite arc-en-ciel","Oncorhynchus mykiss","p","","La forme migratrice, la steelhead, descend jusqu'à la mer."],["Pygargue à tête blanche","Haliaeetus leucocephalus","o","*","Pêche au-dessus des rapides, surtout en hiver."],["Loutre de rivière","Lontra canadensis","m","","Discrète, elle chasse dans les bras calmes."]]}};
var SPOT_ZONE={"imsouane":"atl_iber","safi":"atl_iber","sidikaouki":"atl_iber","ngor":"macaro","ouakam":"macaro","elandsbay":"benguela","muizenberg":"benguela","dahab":"redsea","nosybe":"oc_indien","watamu":"oc_indien","keramas":"indo_pac","nias":"indo_pac","gland":"indo_pac","komodo":"indo_pac","bunaken":"indo_pac","similan":"indo_pac","weligama":"indo_pac","ichinomiya":"japon","kerama":"japon","rincon":"carib","pavones":"pac_est","tamarindo":"pac_est","sayulita":"pac_est","todossantos":"cal_kelp","islamujeres":"carib","tofino":"cal_kelp","newsmyrna":"carib","montauk":"atl_nord","mancora":"pac_est","huanchaco":"humboldt","iquique":"humboldt","praiadorosa":"bresil","noronha":"bresil","ilhabela":"bresil","puntadeleste":"atl_sud","ayampe":"pac_est","burleigh":"aus_nz","byronbay":"aus_nz","manly":"aus_nz","ningaloo":"aus_nz","piha":"aus_nz","shipwreck":"aus_nz","restaurants":"pac_trop","borabora":"pac_trop","jardimdomar":"macaro","santabarbara":"macaro","capomannu":"medit","isolabella":"medit","zlatnirat":"medit","naxos":"medit","hossegor":"atl_iber","lacanau":"atl_iber","latorche":"manche_bzh","biarritz":"atl_iber","anglet":"atl_iber","quiberon":"manche_bzh","seignosse":"atl_iber","capbreton":"atl_iber","lafitenia":"atl_iber","guethary":"atl_iber","sauveterre":"atl_iber","latranche":"atl_iber","lapalue":"manche_bzh","penhors":"manche_bzh","lapalmyre":"atl_iber","mimizan":"atl_iber","capferret":"atl_iber","bidart":"atl_iber","nazare":"atl_iber","supertubos":"atl_iber","ericeira":"atl_iber","mundaka":"atl_iber","thurso":"atl_nord","bundoran":"atl_nord","rodiles":"atl_iber","somo":"atl_iber","zarautz":"atl_iber","pantin":"atl_iber","lasanta":"macaro","anchorpoint":"atl_iber","pipeline":"pac_trop","mavericks":"cal_kelp","trestles":"cal_kelp","malibu":"cal_kelp","puerto":"pac_est","santateresa":"pac_est","chicama":"humboldt","puntadelobos":"humboldt","jbay":"benguela","bells":"aus_nz","snapper":"aus_nz","margaret":"aus_nz","uluwatu":"indo_pac","padang":"indo_pac","cloudbreak":"pac_trop","teahupoo":"pac_trop","floripa":"bresil","puntaroca":"pac_est","raglan":"aus_nz","saquarema":"bresil","montanita":"pac_est","lobitos":"humboldt","mardelplata":"atl_sud","arica":"humboldt","itacare":"bresil","shonan":"japon","arugam":"indo_pac","cloud9":"indo_pac","waikiki":"pac_trop","unstad":"atl_nord","skeletonbay":"benguela","mentawai":"indo_pac","dungeons":"benguela","bluehole_belize":"carib","sipadan":"indo_pac","rasmohammed":"redsea","thistlegorm":"redsea","tulamben":"indo_pac","greatbarrier":"aus_nz","cenote_dosojos":"cenote","medes":"medit","portcros":"medit","calanques":"medit","richelieu":"indo_pac","rajaampat":"indo_pac","galapagos":"galapagos","maldives":"oc_indien","hanauma":"pac_trop","bonaire":"carib","tarifa":"medit","dakhla":"atl_iber","cabarete":"carib","lemorne":"oc_indien","cumbuco":"bresil","essaouira":"atl_iber","lafranqui":"medit","jericoacoara":"bresil","hookipa":"pac_trop","pozo":"macaro","gardalake":"lac_alpin","hoodriver":"riviere","annecy":"lac_alpin","verdon":"lac_alpin","glenan":"manche_bzh","capri":"medit","palombaggia":"medit","praia_marinha":"atl_iber","navagio":"medit","anse_source":"oc_indien","whitehaven":"aus_nz","wissant":"manche_bzh","letouquet":"manche_bzh","hardelot":"manche_bzh","wimereux":"manche_bzh","berck":"manche_bzh","malolesbains":"manche_bzh","lehavre":"manche_bzh","etretat":"manche_bzh","dieppe":"manche_bzh","siouville":"manche_bzh","vauville":"manche_bzh","hauteville":"manche_bzh","granville":"manche_bzh","saintmalo":"manche_bzh","saintlunaire":"manche_bzh","erquy":"manche_bzh","perros":"manche_bzh"};
var BIOCAT={
  p:['bpoisson','var(--k-blue)','var(--k-blue-ink)','Poisson'], m:['mammifere','var(--k-navy)','var(--k-navy-ink)','Mammifère'],
  r:['reptile','var(--k-green)','var(--k-green-ink)','Reptile'],  i:['invertebre','var(--k-violet)','var(--k-violet-ink)','Invertébré'],
  o:['oiseau','var(--k-sand)','var(--k-sand-ink)','Oiseau'],    a:['algue','var(--k-green)','var(--k-green-ink)','Flore'],
  c:['corail','var(--k-coral)','var(--k-coral-ink)','Corail']
};
var BIO_ORDER={m:0,r:1,p:2,i:3,o:4,c:5,a:6};
/* les photos sont embarquees (WebP en data-URI) : elles s'affichent partout,
   y compris hors connexion ; l'icone vectorielle reste dessous en secours */
var BIOPIC={"Acanthurus coeruleus":"assets/original/5e6feed239de98.webp","Acipenser transmontanus":"assets/original/a4ee4614533628.webp","Acropora palmata":"assets/original/41811e50af579d.webp","Acropora spp.":"assets/original/43d71d8ca65287.webp","Amblyrhynchus cristatus":"assets/original/4419b3be685671.webp","Ammophila arenaria":"assets/original/ed292619391a82.webp","Amphiprion bicinctus":"assets/original/0fcb817db0dbd1.webp","Amphiprion ocellaris":"assets/original/d74315d8ee556a.webp","Arctocephalus forsteri":"assets/original/2f384c7dfd5ee7.webp","Arctocephalus pusillus":"assets/original/771698c7154f19.webp","Argyrosomus regius":"assets/original/37805655c42e11.webp","Astyanax mexicanus":"assets/original/f7d89a677d17a8.webp","Austropotamobius pallipes":"assets/original/397c97a558c170.webp","Carcharhinus leucas":"assets/original/0eae18b96ef148.webp","Carcharhinus melanopterus":"assets/original/a64e7d441bbe5f.webp","Carcharodon carcharias":"assets/original/e7c472c7fa0f3d.webp","Caretta caretta":"assets/original/a768fffa041623.webp","Cephalorhynchus commersonii":"assets/original/726e5be269a7e7.webp","Cephalorhynchus hectori":"assets/original/17e1486415bf0e.webp","Cetorhinus maximus":"assets/original/63ec79bbc6c61a.webp","Chaetodon spp.":"assets/original/f3f35bdd804651.webp","Chara spp.":"assets/original/a30209b455f59e.webp","Cheilinus undulatus":"assets/original/df764014ff76e0.webp","Chelonia mydas":"assets/original/8ea4c3cf7cc8bf.webp","Chelonia mydas agassizii":"assets/original/e2b217ca99dbf6.webp","Chironex fleckeri":"assets/original/d022fc373f2792.webp","Chrysaora hysoscella":"assets/original/83088671ad6e8b.webp","Coris julis":"assets/original/8876a059f6aa64.webp","Crocodylus acutus":"assets/original/936835d0b90f7b.webp","Cyclopterus lumpus":"assets/original/a19f418c3c5537.webp","Delphinus capensis":"assets/original/5b832d026c8278.webp","Delphinus delphis":"assets/original/7537567624aac6.webp","Dicentrarchus labrax":"assets/original/c8f8e8f0d9ed6a.webp","Durvillaea antarctica":"assets/original/62d04f96ae1e4a.webp","Echiichthys vipera":"assets/original/2a4b35c644ac2a.webp","Ecklonia maxima":"assets/original/049c27017a2c06.webp","Engraulis ringens":"assets/original/919465e8ea883d.webp","Enhydra lutris":"assets/original/d3ef83e49708a3.webp","Epinephelus itajara":"assets/original/646658f06abbf8.webp","Epinephelus marginatus":"assets/original/bd41867f0d372b.webp","Eretmochelys imbricata":"assets/original/a1fc6280b9232b.webp","Eschrichtius robustus":"assets/original/4c2bcd49c07831.webp","Esox lucius":"assets/original/0bd3dc958aee76.webp","Eubalaena australis":"assets/original/eed26ca9abc732.webp","Ficus spp.":"assets/original/984895d3734584.webp","Fratercula arctica":"assets/original/5b7501f59078e8.webp","Fucus vesiculosus":"assets/original/f0feb7082a83ff.webp","Gongolaria abies-marina":"assets/original/2e483f334a0785.webp","Gymnothorax javanicus":"assets/original/362d3734a12956.webp","Haliaeetus leucocephalus":"assets/original/66eeaa6ad39344.webp","Halichoerus grypus":"assets/original/f812d522311ab8.webp","Hypanus americanus":"assets/original/b40a525eab79a1.webp","Hypsypops rubicundus":"assets/original/bcf58ea9fcc826.webp","Jasus lalandii":"assets/original/8d6d1c64b95f43.webp","Labrus bergylta":"assets/original/45f50a19044d27.webp","Lagenorhynchus obscurus":"assets/original/a28352f73cebe1.webp","Laminaria digitata":"assets/original/036137219f61b1.webp","Laminaria hyperborea":"assets/original/a4c246345e5d5e.webp","Lepidochelys olivacea":"assets/original/e747a844c95477.webp","Leptuca spp.":"assets/original/bb69ac53a014d1.webp","Lobatus gigas":"assets/original/ea33762bbd97a2.webp","Lontra canadensis":"assets/original/02f805f3f1937f.webp","Lontra felina":"assets/original/272f3c2e580000.webp","Macrocheira kaempferi":"assets/original/91a51811a5d4bc.webp","Macrocystis pyrifera":"assets/original/1d0582ebd76e13.webp","Maja squinado":"assets/original/c5e5d313b5ffe7.webp","Megalops atlanticus":"assets/original/a2c45f0dd15014.webp","Megaptera novaeangliae":"assets/original/8a4c90f475f09e.webp","Millepora dichotoma":"assets/original/b5932106cedb37.webp","Mobula alfredi":"assets/original/2f5d59a2bafa8a.webp","Mobula birostris":"assets/original/9ecc5b14a13960.webp","Mobula munkiana":"assets/original/6a1cab89db8b68.webp","Mola alexandrini":"assets/original/53de574b04289d.webp","Mola mola":"assets/original/6c5b1262265921.webp","Mycteroperca fusca":"assets/original/03e6eddd34e75d.webp","Nembrotha spp.":"assets/original/780ecc592c4efa.webp","Neomonachus schauinslandi":"assets/original/07793f0734e973.webp","Octopus vulgaris":"assets/original/89de02324d9a55.webp","Oncorhynchus mykiss":"assets/original/fe733d2a4ded01.webp","Oncorhynchus tshawytscha":"assets/original/5f79e9f9749ead.webp","Orcinus orca":"assets/original/c2ac5cd1e341c6.webp","Otaria flavescens":"assets/original/0e3efdf71966ef.webp","Perca fluviatilis":"assets/original/a9281f688e7854.webp","Phalacrocorax harrisi":"assets/original/b7c458a3c12068.webp","Phoca vitulina":"assets/original/6e0930740169a8.webp","Phragmites australis":"assets/original/bfe8fe5b2fc0a7.webp","Phycodurus eques":"assets/original/36db8a7ce35477.webp","Physalia physalis":"assets/original/4f9ba3722d8e85.webp","Pinna nobilis":"assets/original/f08adebfe5f505.webp","Platygyra spp.":"assets/original/121d872ff7629f.webp","Pocillopora spp.":"assets/original/128cd6d9a680f5.webp","Poecilia velifera":"assets/original/9b3f6e7bc0b04d.webp","Pollachius pollachius":"assets/original/6772191619c33d.webp","Pomacanthus imperator":"assets/original/a899483213c686.webp","Posidonia oceanica":"assets/original/50dac668085b7b.webp","Pterois volitans":"assets/original/5d6b7e765a173b.webp","Rhincodon typus":"assets/original/0a7dd6b36b098d.webp","Rhinecanthus rectangulus":"assets/original/9b25a2a8635dda.webp","Rhinomuraena quaesita":"assets/original/6802ecd30c73d0.webp","Rhizophora mangle":"assets/original/78d2d138b6128a.webp","Salvelinus alpinus":"assets/original/df43e5a894a8c9.webp","Sardina pilchardus":"assets/original/4df259987b2f45.webp","Sarpa salpa":"assets/original/963d30636ce3a2.webp","Scorpaena scrofa":"assets/original/65bc631d86faa0.webp","Seriola quinqueradiata":"assets/original/c9fec44d66e5db.webp","Sotalia guianensis":"assets/original/f2bf8ed90e558b.webp","Sparisoma cretense":"assets/original/793fe77eae2977.webp","Sparisoma viride":"assets/original/39d2259a4e4a29.webp","Spheniscus demersus":"assets/original/7a9d4461c1b5b5.webp","Spheniscus humboldti":"assets/original/23e9d4f4469d93.webp","Spheniscus magellanicus":"assets/original/f47f267855608a.webp","Spheniscus mendiculus":"assets/original/c363a652b583a4.webp","Sphyrna lewini":"assets/original/886b93067fbbf3.webp","Squatina squatina":"assets/original/cf13ab2ef0fa7a.webp","Stenella attenuata":"assets/original/89afcb0a9aa5b1.webp","Stenella frontalis":"assets/original/9c470f715d6dcd.webp","Strongylocentrotus purpuratus":"assets/original/79c099a02345e1.webp","Synanceia verrucosa":"assets/original/f45f91bef4329e.webp","Taeniura grabata":"assets/original/8d9fae2488e16a.webp","Thalassia testudinum":"assets/original/3187ef6f7c5def.webp","Triaenodon obesus":"assets/original/b86dabe2195d2c.webp","Tridacna gigas":"assets/original/94f54ac6ea9547.webp","Tursiops aduncus":"assets/original/8ca096a635e8c2.webp","Tursiops truncatus":"assets/original/7ac795b43c1e73.webp","Typhlatya spp.":"assets/original/95859f45b1e91a.webp","Undaria pinnatifida":"assets/original/cd7f2019550577.webp","Urticina felina":"assets/original/30eff987f3264e.webp","Zalophus californianus":"assets/original/c894c844d421d7.webp","Zalophus wollebaeki":"assets/original/1d396847e02385.webp","Zanclus cornutus":"assets/original/6b33ea9b6468ee.webp"};
function bioPh(sp,extra){
  var cat=BIOCAT[sp[2]]||BIOCAT.p, u=BIOPIC[sp[1]];
  var h='<div class="bio-ph" style="background:'+cat[1]+';color:'+cat[2]+'">';
  h+=uic(cat[0]);
  if(u) h+='<img alt="'+sp[0]+'" src="'+u+'" onerror="this.style.display=\'none\'">';
  h+=bioTag(sp[3]);
  return h+(extra||'')+'</div>';
}
function bioTag(st){
  if(st==='*') return '<span class="bio-badge keep">À préserver</span>';
  if(st==='!') return '<span class="bio-badge warn">Prudence</span>';
  return '';
}
function bioSec(t){ return '<div class="bio-sec"><b>'+t+'</b><i></i></div>'; }
/* ====== PRÉSERVER CE SPOT ======
   L'onglet Faune disait ce qui vit ici sans jamais dire ce qu'on lui fait.
   Un enjeu propre au milieu, puis trois ou quatre gestes faisables le jour même. */
var PRESERVE={"manche_bzh":{"e":"Un estran vivant : ce qui semble vide à marée basse est un garde-manger pour les oiseaux, et les phoques s'y reposent entre deux marées.","g":[["Laisse la laisse de mer","Le cordon d'algues échouées n'est pas un déchet : il abrite des puces de mer et nourrit les oiseaux du rivage."],["Repose les blocs que tu retournes","Sous chaque pierre de l'estran vit une petite communauté fixée. Retournée et laissée à l'envers, elle meurt en quelques heures."],["Garde tes distances avec les phoques","Un phoque à terre n'est pas en détresse, il se repose. S'en approcher le fait fuir à l'eau et l'épuise : reste loin et observe."],["Emporte les cordages et filets","Ce sont les déchets les plus fréquents sur ces côtes, et ceux qui piègent le plus d'oiseaux et de phoques."]]},"atl_iber":{"e":"La dune est ce qui tient la plage. Elle avance, recule, et ne se reconstitue que si sa végétation reste en place.","g":[["Passe par les accès aménagés","L'oyat fixe le sable avec ses racines. Quelques passages répétés hors sentier suffisent à ouvrir une brèche que le vent élargit ensuite tout seul."],["Remporte tes mégots","C'est l'un des déchets les plus ramassés sur les plages, et le filtre met des années à se fragmenter."],["Ne roule pas sur la plage","Les véhicules écrasent la laisse de mer et les nids d'oiseaux qui s'y installent au printemps."],["Signale un animal échoué","Dauphins et tortues s'échouent régulièrement sur cette côte. Préviens le réseau d'échouage local (en France, le Réseau national échouages). Ne le remets pas à l'eau toi-même."]]},"medit":{"e":"L'herbier de posidonie. Cette plante à fleurs marine oxygène l'eau, retient le sable et abrite des centaines d'espèces. Elle pousse d'environ un centimètre par an.","g":[["N'ancre jamais sur l'herbier","Une ancre qui laboure la posidonie ouvre une trouée qui mettra des décennies à se refermer. Mouille sur le sable clair, ou sur une bouée d'amarrage."],["Ne déblaie pas les banquettes","Les feuilles mortes accumulées sur la plage l'hiver ne sont pas des déchets : elles amortissent les tempêtes et limitent l'érosion."],["Ne touche pas la grande nacre","Ce grand coquillage dressé dans le sable est en danger critique depuis l'arrivée d'un parasite. Chaque individu encore vivant compte."],["Regarde sans nourrir","Nourrir les poissons déséquilibre les populations et les rend dépendants, même avec du pain."]]},"macaro":{"e":"Des îles volcaniques entourées d'aires marines protégées, où passent tortues et cétacés toute l'année.","g":[["Vérifie le statut de la zone","Une bonne partie du littoral est en réserve : certaines pratiques y sont réglementées, renseigne-toi avant d'entrer à l'eau."],["Ne poursuis pas les tortues","Se laisser approcher est leur choix. Nager après une tortue l'oblige à remonter respirer plus tôt que prévu."],["Ne prélève rien","Ni coquillage, ni galet de lave, ni algue : sur des îles, chaque prélèvement multiplié par le nombre de visiteurs se voit vite."]]},"atl_nord":{"e":"Des eaux froides très productives, où se concentrent oiseaux marins et grands poissons, et où le plastique dérive depuis très loin.","g":[["Ramasse ce que la mer dépose","Sur ces côtes, une grande part des déchets vient d'ailleurs, portée par les courants. Les ramasser ici, c'est les sortir du cycle."],["Approche les colonies d'oiseaux de loin","Un dérangement en période de nidification peut faire abandonner une couvée entière."],["Rince ton matériel entre deux sites","Combinaisons et planches transportent spores et larves d'une zone à l'autre."]]},"redsea":{"e":"Un récif corallien parmi les plus résistants au réchauffement, mais pas au contact physique ni aux eaux usées.","g":[["Ne pose jamais le pied sur le corail","Un appui casse en une seconde une colonie qui a mis des années à pousser. Palme au-dessus, ne te stabilise pas dessus."],["Choisis une crème solaire minérale","Certains filtres chimiques sont interdits dans plusieurs pays coralliens à cause de leur effet sur le corail. Un lycra couvrant règle la question."],["Ne touche pas, ne nourris pas","Le mucus qui protège les poissons et les coraux s'abîme au contact d'une main."],["Garde tes distances avec les raies et requins","Les approcher les fait quitter les stations de nettoyage dont ils dépendent."]]},"carib":{"e":"Des récifs qui ont déjà perdu une grande part de leurs coraux branchus, et des herbiers de tortue qui les relaient.","g":[["Ne casse pas le corail corne d'élan","Cette espèce est en danger critique : ce qui reste debout est précieux."],["Traverse les herbiers en palmant haut","Les herbiers de Thalassia nourrissent les tortues vertes et fixent le sédiment."],["Ne rapporte pas de conque","Le lambi est surexploité et son commerce est réglementé."],["Crème solaire minérale ou lycra","Le récif est déjà sous pression thermique, on lui épargne le reste."]]},"bresil":{"e":"Des mangroves et des estuaires qui servent de nurserie à presque tout ce qui vit ensuite au large.","g":[["Ne coupe pas à travers la mangrove","Les racines de palétuvier abritent les juvéniles de dizaines d'espèces et protègent la côte des houles de tempête."],["Remporte tout le plastique","Les estuaires concentrent les déchets venus des fleuves avant qu'ils ne partent au large."],["Respecte les zones de ponte","Les plages de ponte des tortues sont balisées en saison : on n'y circule pas la nuit avec une lampe."]]},"pac_trop":{"e":"Des récifs et des lagons peu profonds, très exposés au blanchissement et au moindre contact.","g":[["Ne marche pas sur le récif","Un platier corallien n'est pas un sol : chaque pas casse des colonies vivantes."],["Crème solaire minérale ou lycra","Plusieurs territoires du Pacifique interdisent certains filtres chimiques pour protéger leurs coraux."],["Ne nourris pas les poissons","Le nourrissage change les comportements et déséquilibre le récif."],["Mouille sur le sable","Une ancre dans le corail laisse une cicatrice pour des années."]]},"indo_pac":{"e":"Le Triangle de corail : la plus grande diversité marine de la planète, et aussi l'une des zones les plus touchées par le plastique.","g":[["Ne touche à rien, même du doigt","Un contact suffit à ouvrir une porte aux infections sur un corail."],["Refuse le plastique à usage unique","Dans cette région, une grande part du plastique marin arrive par les fleuves et les côtes proches."],["Contrôle ta flottabilité","La plupart des dégâts en plongée viennent des palmes de plongeurs mal lestés."],["Ne rapporte aucun souvenir vivant","Coraux, coquillages et étoiles de mer valent plus dans l'eau."]]},"oc_indien":{"e":"Des atolls bas, où le récif est à la fois l'écosystème et la digue qui protège l'île.","g":[["Le récif est la protection de l'île","Un récif vivant amortit la houle. Abîmé, c'est l'île elle-même qui s'expose."],["Distance avec les raies manta et requins-baleines","Ne nage pas devant eux et ne les touche pas : c'est interdit dans plusieurs pays de la zone."],["Palme au-dessus des platiers","À marée basse, quelques centimètres suffisent à racler le corail."],["Emporte tes déchets hors de l'atoll","Sur une île sans filière, le déchet reste sur place."]]},"pac_est":{"e":"Des remontées d'eau froide qui nourrissent une faune spectaculaire, concentrée sur quelques sites.","g":[["Observe sans encercler","Sur les sites d'agrégation, un groupe de nageurs qui entoure un animal le coupe de sa route de fuite."],["Choisis des opérateurs qui respectent les distances","La pression touristique se gère surtout par le choix du prestataire."],["Rien ne se ramasse","Coquillages et coraux morts font partie du sédiment qui reconstruit la plage."]]},"galapagos":{"e":"Un laboratoire vivant : la faune n'a pas peur de l'humain, ce qui la rend très facile à déranger.","g":[["Reste à bonne distance, même si l'animal ne fuit pas","L'absence de fuite n'est pas de la tolérance : c'est l'absence de prédateur terrestre dans leur histoire."],["N'introduis rien","Graines, insectes, terre sous les semelles : les espèces introduites sont la première menace de l'archipel."],["Suis les sentiers et les guides","La quasi-totalité de l'archipel est en parc national réglementé."]]},"humboldt":{"e":"L'un des courants les plus poissonneux du monde, dont dépendent des colonies entières d'oiseaux et d'otaries.","g":[["Ne dérange pas les colonies","Otaries et manchots se reposent à terre entre deux sorties en mer ; les faire fuir leur coûte de l'énergie qu'ils vont chercher très loin."],["Ramasse les filins et hameçons","Ce sont les déchets qui blessent le plus la faune de cette côte."],["Ne rapporte pas de coquillages","Ils servent d'abri et se dissolvent en sable."]]},"benguela":{"e":"Des forêts de laminaires et des colonies d'otaries, dans une eau froide très riche.","g":[["Traverse le kelp sans l'arracher","La forêt de laminaires est un habitat entier : elle abrite les juvéniles et amortit la houle."],["Laisse les otaries venir","Elles sont curieuses. C'est à elles de décider de la distance."],["Emporte le plastique fin","Sacs et films sont avalés par les tortues et les oiseaux de la zone."]]},"cal_kelp":{"e":"Des forêts de kelp géant qui ont beaucoup reculé, en partie faute d'étoiles de mer pour réguler les oursins.","g":[["Ne coupe pas les frondes de kelp","Chaque pied de macrocystis peut abriter des dizaines d'espèces."],["Ne déplace pas les oursins","Leur prolifération est déjà un problème ici ; les manipuler ne règle rien."],["Respecte les réserves marines","La côte est jalonnée de zones où tout prélèvement est interdit."]]},"aus_nz":{"e":"Des côtes où cohabitent récifs tempérés, forêts de laminaires et espèces endémiques qu'on ne trouve nulle part ailleurs.","g":[["Rince ton matériel entre deux sites","Les espèces introduites voyagent sur les combinaisons et les coques."],["Ne touche pas les dragons de mer","Ces poissons très lents sont protégés ; un contact peut les blesser."],["Respecte les zones interdites","Beaucoup de côtes sont en aire marine protégée avec des règles précises."]]},"japon":{"e":"Des courants chauds et froids qui se rencontrent, et un littoral très aménagé où chaque zone naturelle compte.","g":[["Ne prélève rien sur l'estran","Les estrans japonais sont très fréquentés : le prélèvement individuel se cumule vite."],["Emporte tes déchets","Les poubelles publiques sont rares : on repart avec ce qu'on a apporté."],["Garde tes distances avec la faune","Y compris avec les animaux habitués à l'humain."]]},"atl_sud":{"e":"Des côtes de Patagonie où se reproduisent baleines, manchots et otaries, sur des sites très localisés.","g":[["Respecte les distances d'approche des baleines","Elles sont réglementées dans la zone, et pour de bonnes raisons : ce sont des sites de reproduction."],["Ne traverse pas les colonies de manchots","Leurs terriers s'effondrent sous un pas."],["Emporte tout","Le vent emporte le moindre emballage vers la mer."]]},"lac_alpin":{"e":"Une eau douce froide et claire, avec des roselières qui filtrent l'eau et abritent les nichées.","g":[["Ne piétine pas la roselière","C'est la nurserie du lac et le filtre naturel de son eau."],["Nettoie et sèche ton matériel","Les espèces invasives d'un lac à l'autre voyagent dans l'eau restée dans une combinaison ou un kayak."],["Ne relâche jamais un animal d'aquarium","C'est l'une des voies d'introduction d'espèces les plus fréquentes en eau douce."]]},"cenote":{"e":"Une eau souterraine reliée à toute la nappe : ce qui entre dans un cénote circule dans le réseau entier.","g":[["Douche-toi avant d'entrer","Crèmes et produits corporels se diffusent dans une eau qui alimente la nappe. Plusieurs cénotes l'imposent."],["Ne touche ni stalactites ni stalagmites","Elles ont mis des milliers d'années à se former et le contact stoppe leur croissance."],["Ne remue pas le sédiment","La visibilité met des jours à revenir et l'écosystème est très pauvre en nutriments."]]},"riviere":{"e":"Un fleuve qui relie la montagne à l'océan, et transporte vers la mer tout ce qu'on y laisse.","g":[["Ce qui part d'ici finit à la mer","Les fleuves sont la principale voie d'arrivée du plastique dans l'océan."],["Nettoie ton matériel entre deux rivières","Les invasives remontent les bassins par le matériel nautique."],["Évite les frayères au printemps","Les zones de graviers peu profondes abritent les pontes."]]}};
function presScroll(){
  /* la pastille du bandeau Faune bascule maintenant sur l'onglet Préserver */
  try{ showDetailCat('preserver'); }catch(e){}
  return false;
}
/* Préserver (maquette « nature » du 29 nov. 2026) : un pictogramme et deux ou trois mots par geste, dans l'ordre des
   gestes de la zone (PRESERVE). Ces mots résument le geste écrit dans PRESERVE, sans rien ajouter ; le geste entier, son
   explication et « Je l'ai fait » (+15 XP, carnet écolo) s'ouvrent d'un toucher sur la tuile. Un geste absent d'ici garde
   son titre entier sur la tuile. Pictogrammes : assets/pictos/pictos/. Revue du 30 nov. : deux gestes voisins n'ont jamais
   le même pictogramme, un libellé court garde son verbe (sinon le geste entier), et VoiceOver lit le geste entier sur la
   tuile fermée (aria-label). */
var PRES_SHORT={
  manche_bzh:[['Laisse de mer intacte','algue'],['Repose les blocs','rocher'],['Loin des phoques','mammifere'],['Cordages et filets','recycle']],
  atl_iber:[['Accès aménagés','pin'],['Zéro mégot','recycle'],['Pas de véhicule','interdit'],['Signale un échouage','dauphin']],
  medit:[['Pas d’ancre','algue'],['Garde les banquettes','feuille'],['Nacre intacte','invertebre'],['Sans nourrir','poisson']],
  macaro:[['Vérifie la zone','pin'],['Laisse les tortues','tortue'],['Rien ne se prend','interdit']],
  atl_nord:[['Ramasse les déchets','recycle'],['Oiseaux de loin','oiseau'],['Rince ton matériel','materiel']],
  redsea:[['Pied hors du corail','corail'],['Crème minérale','soleil'],['Sans toucher','observer'],['Garde tes distances','requin']],
  carib:[['Corail intact','corail'],['Palme haut','algue'],['Laisse les conques','invertebre'],['Crème minérale','soleil']],
  bresil:[['Mangrove intacte','feuille'],['Zéro plastique','bouteille'],['Zones de ponte','tortue']],
  pac_trop:[['Pied hors du récif','corail'],['Crème minérale','soleil'],['Sans nourrir','poisson'],['Ancre sur le sable','fond']],
  indo_pac:[['Sans toucher','observer'],['Zéro plastique','bouteille'],['Flottabilité maîtrisée','profondeur'],['Aucun souvenir','invertebre']],
  oc_indien:[['Le récif protège','corail'],['Garde tes distances','requin'],['Palme au-dessus','fond'],['Remporte tes déchets','recycle']],
  pac_est:[['Sans encercler','observer'],['Bons opérateurs','bateau'],['Rien ne se prend','interdit']],
  galapagos:[['Garde tes distances','reptile'],['N’apporte rien','interdit'],['Sentiers et guides','pin']],
  humboldt:[['Colonies en paix','oiseau'],['Filins et hameçons','recycle'],['Laisse les coquillages','invertebre']],
  benguela:[['Kelp intact','algue'],['Laisse venir les otaries','mammifere'],['Remporte le plastique','bouteille']],
  cal_kelp:[['Kelp intact','algue'],['Laisse les oursins','oursin'],['Réserves marines','pin']],
  aus_nz:[['Rince ton matériel','materiel'],['Ne touche pas les dragons de mer','poisson'],['Zones interdites','interdit']],
  japon:[['Rien ne se prend','interdit'],['Remporte tes déchets','recycle'],['Garde tes distances','observer']],
  atl_sud:[['Loin des baleines','mammifere'],['Contourne les colonies','oiseau'],['Remporte tout','recycle']],
  lac_alpin:[['Roselière intacte','feuille'],['Matériel sec','materiel'],['Aucun lâcher','poisson']],
  cenote:[['Douche avant','plan_eau'],['Sans toucher','grotte'],['Sédiment calme','fond']],
  riviere:[['Rien à l’eau','recycle'],['Rince ton matériel','materiel'],['Évite les frayères','poisson']]
};
function presGeste(g,i,z){
  /* le geste n'est plus seulement lu : on peut le cocher, il part dans le
     carnet écolo avec le nom du spot, et il rapporte 15 XP. */
  var k='z:'+z+':'+i, fait=(typeof ecoHas==='function')&&ecoHas(k);
  var sh=(PRES_SHORT[z]||[])[i]||[g[0],'feuille'];
  return '<li class="pres-g">'
       + '<button type="button" class="pres-tile" aria-expanded="false" aria-controls="presTx'+i+'" aria-label="'+String(g[0]).replace(/"/g,'&quot;')+'">'
       + '<img class="pres-pic" src="assets/pictos/pictos/'+sh[1]+'.webp" alt="" width="96" height="96" loading="lazy" decoding="async" draggable="false">'
       + '<span class="pres-k">'+sh[0]+'</span></button>'
       + '<div class="pres-tx" id="presTx'+i+'"><b>'+g[0]+'</b><p class="fx-note">'+g[1]+'</p>'
       + '<button class="pres-do fx-pill'+(fait?' done':'')+'" data-k="'+k+'" '
       + 'onclick="presDone(this,\''+k+'\','+i+',\''+z+'\')"'+(fait?' disabled':'')+'>'
       + (fait?'✓ Fait ici':'Je l\'ai fait<span class="nx-xp">+15 XP</span>')+'</button>'
       + '</div></li>';
}
function presDone(btn,k,i,z){
  if(btn.classList.contains('done'))return;
  var p=PRESERVE[z]; if(!p||!p.g[i])return;
  var s=SPOTS.find(function(x){return x.id===currentSpot;});
  btn.classList.add('done'); btn.disabled=true; btn.textContent='✓ Fait ici';
  ecoAdd(p.g[i][0], s?s.name.split(' — ')[0]:'', k);
  addXP(15,'Geste enregistré ! +15 XP');
}
function renderPreserve(s){
  var p=PRESERVE[SPOT_ZONE[s.id]]; if(!p) return '';
  var z=SPOT_ZONE[s.id];
  /* Tuiles des gestes, puis l'enjeu de la zone d'un toucher (« Pourquoi ces gestes ? »). */
  var h='<div class="pres nx-pres" id="presBlock">'
   + '<h3 class="fx-title">Préserver</h3>'
   + '<ul class="pres-l pres-tiles" style="--n:'+Math.min(4,p.g.length)+'">'
   + p.g.map(function(g,i){ return presGeste(g,i,z); }).join('')
   + '</ul><p class="fx-text nx-pres-e">'+p.e+'</p><button type="button" class="fx-more pres-more" data-fx-reveal="#presBlock">Pourquoi ces gestes ?</button></div>';
  return h;
}
/* Une tuile touchée s'ouvre sur toute la largeur (geste entier, explication, « Je l'ai fait ») ; une seule à la fois. */
function ficheEcouterGestes(){
document.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('#presBlock .pres-tile'); if(!t)return;
  var open=t.getAttribute('aria-expanded')!=='true';
  document.querySelectorAll('#presBlock .pres-tile[aria-expanded="true"]').forEach(function(x){x.setAttribute('aria-expanded','false');x.parentNode.classList.remove('is-open');});
  t.setAttribute('aria-expanded',String(open)); t.parentNode.classList.toggle('is-open',open);
});
}
function preserveTab(on){
  /* Fiche v2 : « Préserver » n'est plus un onglet, ses gestes suivent la faune dans « Nature ». Sans gestes pour la zone
     du spot, son panneau reste vide (renderPreserve), rien d'autre à masquer. */
  var host=document.getElementById('dPreserve');if(host)host.hidden=!on;
}
function renderFaune(s){
  var host=document.getElementById('dFaune'); if(!host) return;
  var z=BIOZONE[SPOT_ZONE[s.id]];
  /* Pas de zone contrôlée (silfra, eaux douces…) : pas d'onglet Préserver plutôt qu'une carte générique. */
  preserveTab(!!(z&&PRESERVE[SPOT_ZONE[s.id]]));
  if(!z){host.innerHTML='<p class="field-empty">Pour identifier les espèces de ce secteur, renseigne-toi auprès d’un centre local ou du gestionnaire de l’espace naturel.</p>';var hp0=document.getElementById('dPreserve');if(hp0)hp0.innerHTML='';return;}
  var warn=[], flore=[], faune=[];
  /* Espèces endémiques d’Hawaï : seulement sur les spots hawaïens (le phoque moine n’existe pas à Fidji ni à Bora Bora). */
  var hawaii=/hawa/i.test((s.loc||'')+' '+(s.name||''));
  var species=z.sp.filter(function(sp){return hawaii||!/d['’]Hawa/i.test(sp[0]);});
  species.forEach(function(sp){
    if(sp[3]==='!') warn.push(sp);
    else if(sp[2]==='a'||sp[2]==='c') flore.push(sp);
    else faune.push(sp);
  });
  function bioRank(c){ var r=BIO_ORDER[c]; return (r===undefined)?9:r; }
  faune.sort(function(a,b){ return bioRank(a[2])-bioRank(b[2]); });

  /* « Qui vit ici » : titre de la page quand il n'y a pas de relevés près du spot (#dWild absent, fiche.css) ; la zone et
     ses espèces typiques s'ouvrent alors d'emblée (replis.js). */
  var h='<h3 class="fx-title nx-zone-title">Qui vit ici</h3><div class="bio-head"><h5>'+uic('bpoisson')+' '+z.l+'</h5><p>'+z.s+'</p>'
       +'<span class="bio-chip">'+species.length+' espèces typiques</span><a class="bio-chip act" href="#" onclick="return presScroll()">Préserver ce spot</a></div>';

  /* Les espèces à connaître avant d'entrer (piqûres, morsures) passent juste après la zone, toujours visibles ;
     « À observer » (faune, flore et fonds, #bioObserve) est replié par replis.js quand le spot a des relevés. */
  if(warn.length){
    h+=bioSec('À connaître avant de te mettre à l\'eau')+'<div class="bio-warn">'
     + warn.map(function(sp){
         return '<div class="bio-w">'+bioPh(sp)+'<div class="bio-tx"><div class="bio-n">'+sp[0]+'</div>'
              + '<div class="bio-sci">'+sp[1]+'</div><div class="bio-t">'+sp[4]+'</div></div></div>';
       }).join('')+'</div>';
  }
  /* Revue du 30 nov. (page Nature sans relevés plus longue qu'avant) : plus d'espèce mise en avant en grand ; faune puis
     flore et fonds en une bande de cartes à faire glisser (photo et nom ; la phrase d'un toucher, fiche.css). */
  var typ=faune.concat(flore);
  if(typ.length) h+='<div id="bioObserve" class="bio-part">'+bioSec('À observer')+bioGrid(typ,' aria-label="Espèces typiques de la zone"')+'</div>';
  h+='<p class="bio-note"><b>Espèces typiques de cette zone, pas une liste garantie sur cette plage.</b> '
   + 'La faune change avec la saison, l\'heure et la météo. Observe sans toucher ni nourrir. '
   + 'Photos : Wikimedia Commons.</p>';
  host.innerHTML=h;
  /* « Préserver » a son propre onglet : Faune ne porte plus que le vivant. */
  var hp=document.getElementById('dPreserve');
  if(hp) hp.innerHTML=renderPreserve(s);
}
/* Espèces typiques (Nature, maquette du 29 nov. 2026) : la carte montre la photo et le nom ; un toucher (ou Entrée)
   l'ouvre avec sa phrase et le nom savant, un second la referme (30 nov. : la phrase aussi d'un toucher). Le texte reste
   lu par VoiceOver. */
function bioCardToggle(c){
  var open=c.getAttribute('aria-expanded')!=='true';
  c.setAttribute('aria-expanded',String(open)); c.classList.toggle('is-open',open);
}
function ficheEcouterFaune(){
document.addEventListener('click',function(e){
  var c=e.target.closest&&e.target.closest('#dFaune :is(.bio-hero,.bio-c)'); if(c) bioCardToggle(c);
});
document.addEventListener('keydown',function(e){
  if(e.key!=='Enter'&&e.key!==' ')return;
  var c=e.target.closest&&e.target.closest('#dFaune :is(.bio-hero,.bio-c)'); if(!c||c!==e.target)return;
  e.preventDefault(); bioCardToggle(c);
});
}
function bioGrid(list,attr){
  var one = list.length===1;
  return '<div class="bio-grid'+(one?' one':'')+'"'+attr+'>'
       + list.map(function(sp){ return bioCard(sp,one); }).join('') + '</div>';
}
function bioCard(sp,wide){
  return '<div role="button" tabindex="0" aria-expanded="false" class="bio-c'+(wide?' wide':'')+'">'+bioPh(sp)+'<div class="bio-in"><div class="bio-n">'+sp[0]+'</div>'
       + '<div class="bio-sci">'+sp[1]+'</div><div class="bio-t">'+sp[4]+'</div></div></div>';
}
/* Fiche v2 : sept onglets (index.html, #dTabs). « Prévisions » est une seconde vue du panneau des conditions
   (attribut data-view lu par fiche.css) ; « Nature » montre la faune puis les gestes pour préserver ; la sécurité a
   son propre onglet. Un ancien nom (« preserver ») mène à l'onglet qui porte ce contenu aujourd'hui. */
const DETAIL_TABS=['meteo','previsions','securite','infos','saisons','activites','faune'];
function detailTabOf(cat){return cat==='preserver'?'faune':DETAIL_TABS.indexOf(cat)>=0?cat:'meteo';}
/* La fiche en pages (29 nov. 2026, demande du fondateur : « dès qu'on clique sur une icône, il faut que ça ouvre
   directement une fiche spéciale que sur ça »). L'accueil de la fiche (photo, nom, niveau et sport, trois chiffres,
   « Ton voyage commence ici », six médaillons, puis « Ajouter à un voyage » et ♥) tient en un écran. Chaque médaillon
   ouvre la page de son seul sujet (#detail[data-page], #dPages) : elle glisse depuis la droite (320 ms ; mouvement réduit :
   fondu de 160 ms) et commence en haut. La barre de l'app y porte le retour (vers l'accueil de la fiche), le nom du sujet
   et celui du spot en petit (navigation.js) ; juste dessous, la rangée #dTabs des six sujets. Les panneaux .dcat gardent
   leurs nœuds et leurs id : les modules y écrivent toujours, même quand leur page est fermée (la sécurité n'attend rien).
   showDetailCat(cat) reste le point d'entrée de tous les appelants : il ouvre la page du sujet. « previsions » ouvre les
   7 jours et l'heure par heure dans Conditions ; « preserver » mène aux gestes, dans Nature.
   Historique : ouvrir une page depuis l'accueil ajoute une entrée (Retour, Échap et le retour d'Android ramènent à
   l'accueil de la fiche) ; passer d'une page à l'autre remplace l'entrée. */
const DETAIL_CHAPTERS=['meteo','infos','faune','securite','saisons','activites'];
const DETAIL_CHAPTER_TITLES={meteo:'Conditions',infos:'Le coin',faune:'Nature',securite:'Sécurité',saisons:'Saisons',activites:'Préparer'};
/* Chapitre posé par un module seulement quand il a du contenu : « Ils y étaient » (spot-retours.js), après Sécurité,
   et seulement si le serveur répond ouvert. title vide : le chapitre est retiré. Les six chapitres de base ne bougent pas. */
function detailChapterSet(cat,title,after){
  if(['meteo','infos','faune','securite','saisons','activites','previsions','preserver'].indexOf(cat)>=0)return;
  var i=DETAIL_CHAPTERS.indexOf(cat),k=DETAIL_TABS.indexOf(cat);
  if(title){
    DETAIL_CHAPTER_TITLES[cat]=String(title);
    if(i<0){var a=DETAIL_CHAPTERS.indexOf(after);DETAIL_CHAPTERS.splice(a>=0?a+1:DETAIL_CHAPTERS.length,0,cat);}
    if(k<0)DETAIL_TABS.push(cat);
  }else{
    if(i>=0)DETAIL_CHAPTERS.splice(i,1);
    if(k>=0)DETAIL_TABS.splice(k,1);
    delete DETAIL_CHAPTER_TITLES[cat];
  }
}
/* Durées : glissé d'une page (320 ms), fondu en mouvement réduit (160 ms), passage d'une page à sa voisine (220 ms). */
const DETAIL_PAGE_MS=320,DETAIL_PAGE_CALM_MS=160,DETAIL_SWAP_MS=220;
var detailJump=0,detailAnim=null;
function detailChapterOf(cat){var t=detailTabOf(cat);return t==='previsions'?'meteo':t;}
function detailReduced(){return document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}
/* Page ouverte ('' = l'accueil de la fiche). */
function detailPage(){var d=document.getElementById('detail');return d&&d.dataset.page||'';}
/* Les panneaux portent display:none dans index.html (ancienne fiche à onglets) : retiré une fois, l'affichage d'une page
   passe ensuite par fiche.css (#detail[data-page]). */
function detailPanelsMount(){
  document.querySelectorAll('#detail .dcat').forEach(function(d){
    if(d.style.display==='none')d.style.display='';
    if(d.dataset.cat==='meteo'&&d.dataset.view!=='now')d.dataset.view='now';
  });
}
function detailMarkChapter(chap){
  var detail=document.getElementById('detail');if(!detail)return;
  if(detail.dataset.tab===chap&&document.querySelector('#dTabs .dtab.active')?.dataset.cat===chap)return;
  detail.dataset.tab=chap;
  var bar=document.getElementById('dTabs');
  document.querySelectorAll('#dTabs .dtab').forEach(function(b){var on=b.dataset.cat===chap;b.classList.toggle('active',on);b.setAttribute('aria-current',on?'page':'false');});
  /* six étiquettes ne tiennent pas toujours dans 375 px : l'étiquette du sujet ouvert reste dans le champ. */
  var act=bar&&bar.querySelector('.dtab.active');
  if(bar&&act&&bar.scrollTo&&bar.getClientRects().length)bar.scrollTo({left:Math.max(0,act.offsetLeft-14),behavior:detailReduced()?'auto':'smooth'});
}
/* Hauteur prise en haut de la zone qui défile par la rangée des sujets, collée (elle se mesure depuis le bord intérieur de la zone). */
function detailBarOffset(){
  var wrap=document.getElementById('screenWrap'),bar=document.getElementById('dTabs');if(!wrap||!bar)return 0;
  return (parseFloat(getComputedStyle(wrap).paddingTop)||0)+(parseFloat(getComputedStyle(bar).top)||0)+bar.offsetHeight;
}
/* Saut vers un bloc d'une page (« Toutes les prévisions », gestes de « Préserver »), sous la rangée des sujets. */
function detailScrollTo(el){
  var wrap=document.getElementById('screenWrap');if(!wrap||!el)return;
  var top=wrap.scrollTop+el.getBoundingClientRect().top-wrap.getBoundingClientRect().top-detailBarOffset()-10;
  var jump=++detailJump,t0=Date.now(),lastY=null;
  wrap.scrollTo({top:Math.max(0,top),behavior:detailReduced()?'auto':'smooth'});
  /* Des images et des blocs arrivent pendant et après le défilement et déplacent la cible (mesuré : 20 à 60 px, parfois
     bien plus juste après l'ouverture). Pendant 2,4 s, dès que la page est immobile, la cible est recalée sous la rangée,
     sans animation. Tout s'arrête au premier geste (toucher, molette, clavier) ou au saut suivant. Pas de boucle par
     image : une vérification toutes les 120 ms, vingt au plus. */
  function done(){
    if(jump!==detailJump)return;
    detailJump++;
    wrap.removeEventListener('touchstart',done);wrap.removeEventListener('wheel',done);document.removeEventListener('keydown',done);
  }
  function check(){
    if(jump!==detailJump)return;
    if(!el.isConnected||document.body.dataset.screen!=='detail'||Date.now()-t0>2400){done();return;}
    var y=wrap.scrollTop;
    if(lastY!==null&&Math.abs(y-lastY)<.5){
      var off=el.getBoundingClientRect().top-wrap.getBoundingClientRect().top-detailBarOffset()-10;
      /* En bas de page, la cible ne peut pas toujours monter jusqu'à la rangée : on ne force rien. */
      var room=off>0?wrap.scrollHeight-wrap.clientHeight-y:y;
      if(Math.abs(off)>1.5&&room>1){wrap.scrollTo({top:Math.max(0,y+off),behavior:'auto'});y=wrap.scrollTop;}
    }
    lastY=y;
    setTimeout(check,120);
  }
  wrap.addEventListener('touchstart',done,{passive:true});wrap.addEventListener('wheel',done,{passive:true});document.addEventListener('keydown',done);
  setTimeout(check,120);
}
/* Fin immédiate d'un passage en cours (nouveau toucher, autre spot, autre écran) : chaque élément retrouve sa place. */
function detailFinish(){var a=detailAnim;detailAnim=null;if(a)a.end();}
/* Ouvre une page ('' = l'accueil de la fiche).
   o.instant : sans mouvement (ouverture d'un spot, retour restauré, appelant qui fait lui-même défiler) ;
   o.target  : bloc à montrer une fois la page posée ; o.restoreY : position de l'accueil retrouvée au retour.
   Pendant le glissé, la page qui arrive (ou qui part) passe au-dessus de l'accueil, en position absolue, là où elle
   s'affichera (ou s'affichait) : l'accueil reste en place dessous, jamais d'écran vide. Seuls transform et opacity
   bougent (Web Animations, compositeur) ; à la fin, une seule bascule, sans saut. */
function detailShowPage(page,o){
  o=o||{};
  var detail=document.getElementById('detail'),wrap=document.getElementById('screenWrap'),pages=document.getElementById('dPages');
  if(!detail||!wrap||!pages)return;
  page=DETAIL_CHAPTERS.indexOf(page)>=0?page:'';
  detailFinish();
  detailPanelsMount();
  var from=detail.dataset.page||'';
  if(page)detailMarkChapter(page);
  var live=!o.instant&&document.body.dataset.screen==='detail'&&detail.classList.contains('active')&&!wrap.classList.contains('transitioning');
  var reduce=detailReduced(),hero=document.getElementById('detailHero'),start=document.getElementById('dStart');
  function apply(){
    if(page)detail.dataset.page=page;else delete detail.dataset.page;
    document.body.classList.toggle('fx-paged',!!page);
    /* La rangée des sujets était cachée (accueil) : l'étiquette du sujet ouvert est ramenée dans le champ, sans glissé. */
    var bar=page&&document.getElementById('dTabs'),act=bar&&bar.querySelector('.dtab.active');
    /* Jamais un onglet coupé en pleine lettre à gauche (« é ●●● ») : on cale le bord gauche sur le début de l'onglet
       précédent s'il tient en entier avec l'onglet ouvert, sinon sur le début de l'onglet ouvert. */
    if(act&&bar.scrollTo&&bar.getClientRects().length){
      var br=bar.getBoundingClientRect(),pad=parseFloat(getComputedStyle(bar).paddingLeft)||0,x=function(el){return bar.scrollLeft+el.getBoundingClientRect().left-br.left-pad;};
      var prev=act.previousElementSibling,left=x(act);
      if(prev&&prev.classList.contains('dtab')&&prev.getClientRects().length&&act.getBoundingClientRect().right-prev.getBoundingClientRect().left<=bar.clientWidth-2*pad)left=x(prev);
      bar.scrollTo({left:Math.max(0,Math.round(left)),behavior:'auto'});
    }
  }
  function told(){try{window.dispatchEvent(new CustomEvent('ocean:fiche-page',{detail:page}));}catch(e){}}
  /* Lecteurs d'écran (revue du 29 nov. 2026) : la page d'un sujet est une région nommée par son titre (#dPageTitle, lu
     mais caché à l'écran : la barre du haut l'affiche déjà) ; à l'ouverture, le focus va sur ce titre ; au retour à
     l'accueil de la fiche, il revient sur le médaillon d'origine. Sans effet à l'ouverture d'un spot (o.noFocus) ou si
     le toucher vient de la rangée des sujets (le focus y reste). */
  function named(){
    var h=document.getElementById('dPageTitle');
    if(h)h.textContent=page?(DETAIL_CHAPTER_TITLES[page]||''):'';
    if(page){pages.setAttribute('role','region');pages.setAttribute('aria-labelledby','dPageTitle');}
    else{pages.removeAttribute('role');pages.removeAttribute('aria-labelledby');}
  }
  function focusAfter(){
    if(o.noFocus||document.body.dataset.screen!=='detail')return;
    try{
      if(page){var ae=document.activeElement;if(ae&&ae.closest&&ae.closest('#dTabs'))return;var h=document.getElementById('dPageTitle');if(h)h.focus({preventScroll:true});}
      else if(from){var m=document.querySelector('#dStart .px-med[data-fx-tab="'+from+'"]');if(m)m.focus({preventScroll:true});}
    }catch(e){}
  }
  if(from===page){
    if(page&&live&&!o.target)wrap.scrollTo({top:0,behavior:reduce?'auto':'smooth'});
    if(o.target)requestAnimationFrame(function(){try{detailScrollTo(o.target);}catch(e){}});
    return;
  }
  /* L'accueil quitté garde sa position pour le retour. */
  if(!from)detail.dataset.homeY=String(Math.round(wrap.scrollTop));
  named();
  if(!live){
    apply();told();focusAfter();
    if(document.body.dataset.screen==='detail'&&detail.classList.contains('active'))wrap.scrollTop=page?0:(o.restoreY!=null?o.restoreY:(+detail.dataset.homeY||0));
    if(o.target)requestAnimationFrame(function(){try{detailScrollTo(o.target);}catch(e){}});
    return;
  }
  var anims=[],timer=0,ended=false;
  var run=function(el,frames,ms,easing){if(!el||typeof el.animate!=='function')return;try{anims.push(el.animate(frames,{duration:ms,easing:easing,fill:'both'}));}catch(e){}};
  var OM=window.OceanMotion||{},snap=OM.snap||'cubic-bezier(.2,.9,.25,1)',easeOut=OM.easeOut||'cubic-bezier(.22,.8,.3,1)';
  /* D'une page à une autre (rangée des sujets, liens entre sujets) : la page arrive du côté du sujet choisi. */
  if(from&&page){
    apply();told();wrap.scrollTop=0;focusAfter();
    var dir=DETAIL_CHAPTERS.indexOf(page)>=DETAIL_CHAPTERS.indexOf(from)?1:-1,shown=pages.querySelectorAll('.dcat[data-cat="'+page+'"]'+(page==='faune'?',.dcat[data-cat="preserver"]':''));
    shown.forEach(function(el){run(el,reduce?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'translate3d('+(dir*28)+'px,0,0)'},{opacity:1,transform:'none'}],reduce?DETAIL_PAGE_CALM_MS:DETAIL_SWAP_MS,easeOut);});
    var endSwap=function(){if(ended)return;ended=true;clearTimeout(timer);anims.forEach(function(a){try{a.cancel();}catch(e){}});if(detailAnim&&detailAnim.end===endSwap)detailAnim=null;};
    detailAnim={end:endSwap};timer=setTimeout(endSwap,(reduce?DETAIL_PAGE_CALM_MS:DETAIL_SWAP_MS)+60);
    if(o.target)requestAnimationFrame(function(){try{detailScrollTo(o.target);}catch(e){}});
    return;
  }
  var opening=!!page,ms=reduce?DETAIL_PAGE_CALM_MS:DETAIL_PAGE_MS,vh=wrap.clientHeight;
  /* Où la page s'affiche au repos (ouverture) ou s'affichait (retour), en coordonnées de l'écran. */
  var restY;
  if(opening){apply();wrap.scrollTop=0;restY=pages.getBoundingClientRect().top;}
  else restY=pages.getBoundingClientRect().top;
  var y0=opening?(+detail.dataset.homeY||0):(o.restoreY!=null?o.restoreY:(+detail.dataset.homeY||0));
  if(!opening)apply();
  focusAfter();
  detail.classList.add('fx-anim',opening?'fx-push':'fx-pop');
  pages.style.minHeight=vh+'px';
  wrap.scrollTop=y0;
  pages.style.top=Math.round(restY-detail.getBoundingClientRect().top)+'px';
  told();
  var home=[hero,start],off='translate3d(-22%,0,0)';
  if(reduce){
    run(pages,opening?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],ms,'linear');
  }else{
    run(pages,opening?[{transform:'translate3d(100%,0,0)'},{transform:'none'}]:[{transform:'none'},{transform:'translate3d(100%,0,0)'}],ms,opening?snap:easeOut);
    home.forEach(function(el){run(el,opening?[{transform:'none',opacity:1},{transform:off,opacity:.55}]:[{transform:off,opacity:.55},{transform:'none',opacity:1}],ms,opening?snap:easeOut);});
  }
  var target=o.target||null;
  var end=function(){
    if(ended)return;ended=true;clearTimeout(timer);
    if(detailAnim&&detailAnim.end===end)detailAnim=null;
    detail.classList.remove('fx-anim','fx-push','fx-pop');
    pages.style.top='';pages.style.minHeight='';
    anims.forEach(function(a){try{a.cancel();}catch(e){}});
    if(opening&&document.body.dataset.screen==='detail')wrap.scrollTop=0;
    if(target)requestAnimationFrame(function(){try{detailScrollTo(target);}catch(e){}});
  };
  detailAnim={end:end};
  timer=setTimeout(end,ms+40);
}
/* Ouvre la page d'un sujet depuis un toucher : depuis l'accueil, une entrée d'historique ; d'une page à l'autre, la même entrée. */
function detailOpenPage(chap,o){
  var from=detailPage(),nav=window.OceanNavigation,onDetail=document.body.dataset.screen==='detail';
  if(!from&&onDetail&&nav&&nav.begin)nav.begin();
  detailShowPage(chap,o);
  if(from&&from!==chap&&onDetail&&nav&&nav.replace)nav.replace();
}
function showDetailCat(cat,shouldScroll=true){
  var tab=detailTabOf(cat),chap=detailChapterOf(cat);
  detailPanelsMount();
  var meteo=document.querySelector('#detail .dcat[data-cat="meteo"]');
  /* « Toutes les prévisions » : les 7 jours et l'heure par heure s'ouvrent dans la page Conditions, et y restent. */
  if(tab==='previsions'&&meteo)meteo.dataset.forecast='open';
  detailMarkChapter(chap);
  var target=!shouldScroll?null:tab==='previsions'?document.querySelector('#spotWeek .wx-week'):cat==='preserver'?document.getElementById('dPreserve'):null;
  /* Sans défilement demandé (révéler un bloc, puis l'appelant y fait défiler) : la page s'ouvre sans glissé. */
  detailOpenPage(chap,{instant:!shouldScroll,target:target});
}
/* Échap (clavier, iPad) : depuis une page, retour à l'accueil de la fiche. Une fenêtre ouverte se ferme d'abord (elle
   arrête l'événement elle-même, ou le Retour de l'app la referme : app-shell.js). */
function ficheEcouterEchap(){
document.addEventListener('keydown',function(e){
  if(e.key!=='Escape'||e.defaultPrevented||document.body.dataset.screen!=='detail'||!detailPage())return;
  var t=e.target;if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable],dialog'))return;
  if(document.querySelector('dialog[open]'))return;
  if(window.OceanShell?.closeTopOverlay?.())return;
  e.preventDefault();
  window.OceanNavigation?.back?.();
});
}
function ficheEcouterPages(){
  var wrap=document.getElementById('screenWrap');if(!wrap)return;
  /* Un autre écran ou un autre spot : un passage en cours se termine tout de suite. */
  window.addEventListener('ocean:navigate',function(e){if(e.detail!=='detail')detailFinish();});
  /* Parallaxe légère de la photo : transform seulement, une écriture par image au plus, tant que la photo est à l'écran.
     Aucune en mouvement réduit. */
  var raf=0,photo=null;
  function parallax(){
    raf=0;
    if(document.body.dataset.screen!=='detail'||detailPage())return;
    photo=photo||document.getElementById('dHeroPhoto');if(!photo)return;
    var y=wrap.scrollTop,hero=photo.parentElement,h=hero?hero.offsetHeight:0;
    if(detailReduced()||y<=0){if(photo.style.transform)photo.style.transform='';return;}
    if(y>h+40)return;
    photo.style.transform='translate3d(0,'+Math.round(y*.28)+'px,0)';
  }
  wrap.addEventListener('scroll',function(){if(!raf)raf=requestAnimationFrame(parallax);},{passive:true});
  /* Arrivée sur une fiche (une fois par ouverture, environ une seconde) : zoom arrière de la photo, chiffres qui comptent,
     points de danger qui s'allument, sommaire en cascade (fiche.css, #detail.px-in). Mouvement réduit : rien ne bouge. */
  var arrived=null,counted=null;
  function count(el){
    var txt=el.textContent,m=/^([-−]?)(\d+)([.,](\d+))?$/.exec(txt.trim());if(!m)return;
    var end=parseFloat((m[1]?'-':'')+m[2]+(m[4]?'.'+m[4]:'')),dec=m[4]?m[4].length:0,sep=m[3]?m[3][0]:',',t0=performance.now(),dur=600;
    function fmt(v){var a=Math.abs(v).toFixed(dec);return (v<0?m[1]:'')+(dec?a.replace('.',sep):a);}
    function step(now){
      var k=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-k,3);
      if(!el.isConnected)return;
      el.textContent=k>=1?txt:fmt(end*e);
      if(k<1)requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  window.addEventListener('ocean:navigate',function(e){
    if(e.detail!=='detail'){arrived=null;return;}
    var detail=document.getElementById('detail'),id=typeof currentSpot!=='undefined'?currentSpot:null;if(!detail)return;
    if(photo&&photo.style.transform)photo.style.transform='';
    if(arrived===id||detailReduced()){arrived=id;return;}
    arrived=id;counted=null;
    detail.classList.remove('px-in');void detail.offsetWidth;detail.classList.add('px-in');
    setTimeout(function(){detail.classList.remove('px-in');},1100);
  });
  document.addEventListener('ocean:hero-now',function(e){
    var d=e.detail||{};if(!d.ready||counted===d.id||detailReduced())return;
    if(document.body.dataset.screen!=='detail'||wrap.scrollTop>40)return;
    counted=d.id;
    /* Le niveau de danger ne compte pas depuis zéro : il s'affiche d'emblée à sa valeur (jamais « 0 sur 4 », même un instant). */
    document.querySelectorAll('#dHeroNow .hx-chip:not(.hx-danger) [data-hx-count]').forEach(count);
  });
}
function worldLab(sid){
  if(typeof SPOT_WORLD==='undefined'||typeof WORLDS==='undefined')return '';
  var w=SPOT_WORLD[sid];
  for(var i=0;i<WORLDS.length;i++)if(WORLDS[i].id===w)return WORLDS[i].lab;
  return '';
}
function ctaLabel(act){
  return sportIcon(act,'var(--t-on-main)')+' '+(SPORT_DID[act]||"J'ai pratiqué ici")
       + '<span class="cta-xp">+40 XP</span>';
}
function setHeroPhoto(s){
  /* La photo se pose en fondu PAR-DESSUS le dessin, qui reste en place.
     Si elle n'arrive pas — spot sans photo, reseau coupe, fichier renomme —
     on ne retire jamais le dessin : le haut de la fiche n'est jamais vide. */
  var img=document.getElementById('dHeroPhoto'),
      cred=document.getElementById('dHeroCred'),
      more=document.getElementById('dHeroMore'),
      pu=spotPhotoUrl(s.id,1280);
  if(img){
    img.classList.remove('on');
    if(pu){
      img.onload=function(){img.classList.add('on');};
      img.onerror=function(){img.classList.remove('on');};
      img.src=pu;
    }
  }
  if(cred)cred.textContent=spotPhotoCredit(s.id)
    ||"Illustration Ocean Buddy — photo du lieu à venir";
  /* Les photos s'ouvrent dans la galerie de l'app (OceanGallery.update pose le bouton), plus dans Google Images. */
  if(more)more.onclick=function(){window.OceanGallery?.open(s);};
  window.OceanGallery?.update(s);
}
/* L'activite choisie ici ne vaut QUE pour la fiche ouverte : changer de sport
   sur un spot ne doit pas reconfigurer le filtre de toute l'app, qui se regle
   depuis l'accueil. */
var detailSport=null;
function detailAct(s){
  var l=spotSports(s);
  if(detailSport&&l.indexOf(detailSport)>=0)return detailSport;
  if(activeSport&&l.indexOf(activeSport)>=0)return activeSport;
  return l[0];
}
function renderDetailSports(s,act){
  var l=spotSports(s),e=document.getElementById('dSports');
  if(!e)return;
  e.className='dsports'+(l.length<2?' solo':'');
  e.innerHTML=l.map(function(id){
    var on=(id===act)?' on':'';
    return l.length<2
      ? '<span class="sp'+on+'">'+sportIcon(id)+' '+SPORTMAP[id].label+'</span>'
      : '<button type="button" class="sp'+on+'" onclick="setDetailSport(\''+id+'\')">'
        + sportIcon(id)+' '+SPORTMAP[id].label+'</button>';
  }).join('');
}
function renderGuideSub(s,act){
  var e=document.getElementById('dGuideSub'); if(!e)return;
  /* Un seul sport : pas de sous-titre (il répétait le titre « Préparer ta session. ») ; le paragraphe vide est masqué. */
  e.textContent=spotSports(s).length<2?'':'Choisis ton activité pour adapter ta préparation.';
}
function setDetailSport(id){
  var s=SPOTS.find(function(x){return x.id===currentSpot;}); if(!s)return;
  if(spotSports(s).indexOf(id)<0)return;
  detailSport=id;
  var act=detailAct(s);
  renderDetailSports(s,act);
  renderGuideSub(s,act);
  document.getElementById('dGuide').innerHTML=renderGuide(s,act);
  renderDetailFacts(s,act);
  window.OceanGallery?.update(s);
  var lb=document.getElementById('dLogBtn');
  if(lb)lb.innerHTML=ctaLabel(act);
  window.OceanExperience?.update(s,act);
  window.OceanPoulpy?.refresh();
  try{window.OceanSpotData?.sport();}catch(e){}
}
function renderDetailFacts(s,act){
  /* Trois reperes d'identite, pas de conditions : celles-ci ont leur onglet. */
  var e=document.getElementById('dFacts'); if(!e)return;
  var safeLevel=Object.prototype.hasOwnProperty.call(LVLTXT,s.level)?s.level:'variable';
  var lvl=LVLTXT[safeLevel];
  var lab=SPORTMAP[act]?SPORTMAP[act].label.replace(/\s*\(.*\)/,''):'';
  var h='';

  h+='<span class="dfact lv-'+safeLevel+'">'+levelIcon(safeLevel)+lvl+'</span>';
  if(lab)h+='<span class="dfact">'+sportIcon(act)+' '+lab+'</span>';
  e.innerHTML=h;
  window.OceanFieldGuide?.update(s,act);
  window.OceanImmersion?.update(s,act);
  window.OceanExperience?.update(s,act);
}
/* Étiquette des phrases reprises du carnet (champ « carnet » du catalogue) : elles ne sont jamais présentées comme vérifiées. */
function carnetTag(id){
  return `<small class="carnet-unverified"${id?` id="${id}"`:''} style="display:block;margin:6px 0;font-size:12px;font-weight:600;color:var(--t-ink2)">Carnet Ocean Buddy, non vérifié</small>`;
}
function openSpot(id){
  const s=SPOTS.find(x=>x.id===id);if(!s)return;
  window.OceanNavigation?.begin();
  if(id!==currentSpot)detailSport=null;   /* le choix d'activite ne suit pas d'un spot a l'autre */
  currentSpot=id;
  window.OceanProgress?.seeSpot(id);window.OceanHub?.visit(id);setTimeout(()=>{try{renderChallenges();checkBadges();}catch(e){}},600);
  const act=detailAct(s);
  var _df=document.getElementById('dFav');_df.innerHTML=favs.has(id)?FAV_ON:FAV_OFF;_df.classList.toggle('on',favs.has(id));
  /* Nom sur deux lignes (nom, puis précision en plus petit), sans le tiret décoratif : spot-name.js. */
  if(window.SpotName)SpotName.set(document.getElementById('dName'),s.name);else document.getElementById('dName').textContent=s.name;
  /* Le lieu (« Kerala, Inde ») ouvre la page du pays (cultures-boot.js, data-cult-open) ; un spot personnel garde le texte seul. */
  var _cty=!s.custom&&typeof s.country==='string'&&s.country.trim()?s.country.trim():'';
  paintSpotLoc(s,_cty);
  var _eb=document.getElementById('dEyebrow');
  if(_eb)_eb.textContent=worldLab(s.id);
  document.getElementById('detailHero').querySelectorAll('svg.scene').forEach(e=>e.remove());
  document.getElementById('detailHero').insertAdjacentHTML('afterbegin',scene(s,true));
  document.getElementById('dDesc').textContent=s.desc;
  renderSpotSource(s);
  renderDetailSports(s,act);
  const sp0=act;
  const spLab=SPORTMAP[sp0]?SPORTMAP[sp0].label.replace(/\s*\(.*\)/,'').toLowerCase():'sports nautiques';
  const cc=COORDS[s.id]||null,near=s.loc.split(',')[0];
  document.getElementById('dShop').onclick=()=>mapsSearch('magasin '+spLab+' '+near,cc);
  document.getElementById('dSchool').onclick=()=>mapsSearch('école '+spLab+' cours '+near,cc);
  setHeroPhoto(s);
  document.getElementById('dLogBtn').innerHTML=ctaLabel(sp0);
  var em=countryEmergency(s);
  document.getElementById('dEmerg').textContent=em.emergency;
  document.getElementById('dSea').textContent=isInland(s)?(em.call?'Secours : '+em.emergency:'Numéro local à confirmer avant la sortie.'):em.sea;
  /* Date de vérification du numéro (data/sources/urgences.json), seulement quand un numéro est affiché. */
  var _seaEl=document.getElementById('dSea'),_ck=document.getElementById('dEmergChecked');
  if(!_ck&&_seaEl){_ck=document.createElement('div');_ck.id='dEmergChecked';_ck.className='sc-sea';_seaEl.after(_ck);}
  var _more=document.getElementById('dEmergMore');
  if(!_more&&_seaEl){_more=document.createElement('div');_more.id='dEmergMore';_seaEl.after(_more);}
  if(_more){_more.innerHTML='';em.more.forEach(function(t){var d=document.createElement('div');d.className='sc-sea';d.textContent=t;_more.appendChild(d);});_more.hidden=!em.more.length;}
  var _shown=em.checked&&(em.call||!isInland(s));
  /* Date dans le format de la langue (20 octobre 2026, October 20, 2026, 20 de octubre de 2026). */
  var _cd=em.checked?new Date(em.checked+'T12:00:00'):null,_cds=_cd&&!isNaN(_cd)?_cd.toLocaleDateString(window.OB_LOCALE||'fr-FR',{day:'numeric',month:'long',year:'numeric'}):String(em.checked||'');
  if(/^fr/i.test(window.OB_LOCALE||'fr'))_cds=_cds.replace(/^1 /,'1er ');
  if(_ck){_ck.textContent=_shown?`Numéro vérifié le ${_cds}`:'';_ck.hidden=!_shown;}
  /* Le 112 n’est rappelé que pour un spot de l’Union européenne (régions ultrapériphériques comprises). */
  var _eu=document.getElementById('dSafeEU');if(_eu)_eu.hidden=!inEU(s);
  const callButton=document.getElementById('dCall');callButton.hidden=!em.call;
  if(em.call)callButton.href='tel:'+em.call;else callButton.removeAttribute('href');
  /* Fiche v2 : « Appeler le {numéro} », avec le numéro local réel de ce spot (jamais un numéro en dur). */
  if(em.call){var _ci=callButton.querySelector('svg');callButton.replaceChildren(...(_ci?[_ci]:[]),document.createTextNode(`Appeler le ${em.call}`));}
  document.getElementById('dRescue').onclick=function(){mapsSearch('poste de secours plage sauveteurs '+near,cc);};
  document.getElementById('dGuide').innerHTML=renderGuide(s,act);
  renderGuideSub(s,act);
  var z=ZONES[s.id],_zb=document.getElementById('dZonesBlock');
  if(_zb)_zb.style.display=z?'':'none';
  document.getElementById('dZones').innerHTML=z?('<div class="zwrap">'+z.map(function(zz){
    return '<div class="zone zl-'+zz.l+'"><div class="zh"><span class="zn">'+zz.n+'</span>'
         + '<span class="zlvl zl-'+zz.l+'">'+(LVLTXT[zz.l]||'')+'</span></div>'
         + (zz.d?('<div class="zd">'+zz.d+'</div>'):'')+'</div>';
  }).join('')+'</div>'):'';
  document.getElementById('dAnec').textContent=ANEC[s.id]||"Ce spot garde encore quelques secrets… 🐙";
  const fun=FUN[s.id];const fb=document.getElementById('dFunBlock');
  /* Pas d'anecdote ni d'histoire : on masque le bloc plutôt que d'afficher une phrase de remplissage. */
  const anecBlock=document.getElementById('dAnec').closest('.anec-block');if(anecBlock)anecBlock.style.display=(ANEC[s.id]||fun)?'':'none';
  if(fun){fb.style.display='';document.getElementById('dFun').textContent=fun;}else{fb.style.display='none';}
  /* Pas de conseil au catalogue : la phrase reprise mot pour mot du carnet, sous l'étiquette « non vérifié ».
     Sans l'une ni l'autre, on masque tout le bloc plutôt que d'afficher un titre sans texte. */
  var _hasTip=typeof s.tip==='string'&&s.tip.trim()!=='';
  var _carnetTip=!_hasTip&&s.carnet&&typeof s.carnet.tip==='string'&&s.carnet.tip.trim()!==''?s.carnet.tip:'';
  var _tipEl=document.getElementById('dTip');
  _tipEl.textContent=_hasTip?s.tip:_carnetTip;
  var _tipTag=document.getElementById('dTipCarnet');
  if(!_tipTag&&_carnetTip){_tipEl.insertAdjacentHTML('afterend',carnetTag('dTipCarnet'));_tipTag=document.getElementById('dTipCarnet');}
  if(_tipTag)_tipTag.style.display=_carnetTip?'block':'none';
  var _tipBlock=_tipEl.closest('.block');
  if(_tipBlock)_tipBlock.style.display=(_hasTip||_carnetTip)?'':'none';
  var _to=document.getElementById('dTipOcto');
  if(_to&&!_to.innerHTML)_to.innerHTML=octoTag();
  renderDetailFacts(s,act);
  try{window.OceanBefore?.update(s);}catch(e){console.warn('avant',e);}
  renderConditions(s,LIVE[s.id]?.live?LIVE[s.id]:null);fetchConditions(s);
  try{renderFaune(s);}catch(e){}
  /* Lignes du catalogue ; à défaut, celles du carnet, précédées une seule fois de l'étiquette « non vérifié ». */
  /* La première ligne est le danger principal, déjà écrit en entier en tête de l'onglet Sécurité (data-main : elle n'est
     pas répétée dans « À surveiller », fiche.css). Sans danger listé, « Danger non évalué » est déjà le titre de l’onglet :
     data-unrated ne le répète pas, la consigne reste. */
  /* 30 nov. : une ligne par danger, pictogramme et couleur de sa famille à gauche, phrase entière à droite, jamais
     repliée (dangerLine). Les tuiles d'un mot du 29 nov. cachaient la phrase et la rangeaient parfois sous un faux nom. */
  const dangerOk=d=>Array.isArray(d)&&typeof d[1]==='string'&&d[1].trim()!=='';
  const dangerRow=(d,i)=>dangerLine(d[0],d[1],i===0);
  const ownDangers=(Array.isArray(s.dangers)?s.dangers:[]).filter(dangerOk);
  const carnetDangers=!ownDangers.length&&s.carnet&&Array.isArray(s.carnet.dangers)?s.carnet.dangers.filter(dangerOk):[];
  document.getElementById('dDangers').innerHTML=ownDangers.map(dangerRow).join('')||(carnetDangers.length?carnetTag()+carnetDangers.map(dangerRow).join(''):'')||'<p data-unrated><b>Danger non évalué</b></p><p>Vérifie les consignes locales avant ta sortie.</p>';
  /* La fiche s'ouvre sur son accueil (photo, chiffres, médaillons) ; les prévisions détaillées repartent fermées. */
  document.querySelector('#detail .dcat[data-cat="meteo"]')?.removeAttribute('data-forecast');
  detailShowPage('',{instant:true,noFocus:true});
  /* Les modules annexes (communauté, guide, carte) ne doivent jamais bloquer l’ouverture de la fiche. */
  /* « Ils y étaient » (spot-retours.js) remplace l'ancien OceanCommunity.mountSpot : il pose toujours la ligne « Une info
     fausse ou qui manque », puis le chapitre des retours seulement si le serveur répond ouvert. */
  try{(window.OceanSpotRetours||window.OceanCommunity)?.mountSpot(id);}catch(e){console.warn('retours',e);}
  try{window.OceanSpotGuide?.update(s);}catch(e){console.warn('guide',e);}
  try{window.OceanSpotData?.update(s);}catch(e){console.warn('data',e);}
  go('detail');
  /* Fiche ouverte : annoncée aux lots (DIRECTION.md § 9.1). Aucun module ne l'écoute encore. */
  obAnnonce('fiche',{id:id});
}
function renderSpotSource(s){
  const host=document.getElementById('dSource');if(!host)return;
  host.replaceChildren();
  const source=s.source||window.OCEAN_SPOT_SOURCES?.[s.id];
  const checked=s.reviewed||source?.reviewed;
  if(!source?.url||!/^https:\/\//i.test(source.url)){
    host.textContent=s.custom?'Spot privé enregistré sur cet appareil, informations non vérifiées.':'Informations éditoriales à confirmer auprès de sources locales.';
    return;
  }
  host.append('Source : ');
  const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=source.label||'Consulter la source';
  host.append(link);
  if(checked){const v=document.createElement('span');v.textContent=`Vérifié le ${new Date(checked+'T12:00:00Z').toLocaleDateString('fr-FR')}`;host.append('. ',v);}
}

/* Branchement, appelé une seule fois par app.js (à la place des écoutes d'origine, dans le même ordre). */
function ficheAppEcoutes(){
  if(ficheAppEcoutes.fait)return;ficheAppEcoutes.fait=true;
  ficheEcouterGestes();ficheEcouterFaune();ficheEcouterEchap();ficheEcouterPages();
}
