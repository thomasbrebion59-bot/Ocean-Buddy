# Poulpy : conception du guide conversationnel (v17, élargi en v18)

Poulpy est « le guide d'Ocean Buddy ». Tout est préparé à l'avance et calculé sur l'appareil. Aucun message ne quitte l'app, et l'assistant ne lance aucune requête à lui : il réutilise les chargeurs de données déjà présents dans l'app.

## Fichiers

| Fichier | Rôle | Chargement |
|---|---|---|
| `poulpy-assistant.js` | Interface de la discussion : `openChat`, `chatSend`, `chatSendInput`, `setChatStatus` | au démarrage, sans donnée ni travail avant la première ouverture |
| `poulpy-brain.js` | Moteur pur (sans DOM, testé dans Node) : compréhension, contexte, réponses | à la première ouverture |
| `poulpy-knowledge.js` | `PoulpyKnowledge` : repères généraux et aide sur l'app, repris des textes déjà publiés | à la première ouverture |
| `assets/data/poulpy-lexique.js` | Noms des pays en fr, en et es, et nom de la langue du merci de chaque pays (« grec », « Greek », « griego »), généré par `scripts/build-poulpy.cjs` | à la première ouverture |
| `poulpy-chat.css` | Bulles, cartes, boutons, suggestions (jetons crème seulement) | avec la page |

## Comprendre

1. **Normaliser** : minuscules, sans accents, élisions séparées, apostrophes internes retirées (Teahupo'o).
2. **Entités** : spot (nom, partie de nom, alias, faute de frappe à 1 ou 2 lettres ; un alias donné à la main désigne toujours son spot, même fait de mots courants : « Brothers Islands »), lieu (région tirée de `loc`, alias en et es), pays (trois langues), continent et groupes (Caraïbes, Asie du Sud-Est, Côte d'Azur ; la Méditerranée se lit dans les coordonnées du catalogue), mois et saisons, activité (« sans plonger » écarte la plongée), niveau (« baptême », « premier cours » valent débutant), famille (« les petits », « châteaux de sable », « bébé »), plage calme, mer plutôt que lac, épaves, taille du groupe (« à 4 »), langue nommée (« en grec »), durée, budget, rang (« le deuxième »).
3. **Sécurité d'abord** : avant toute autre lecture, le message est comparé aux appels à l'aide (« je me noie », « il a disparu sous l'eau », « lost at sea », « me ahogo »), à la détresse (« j'ai envie de mourir », « i want to die », « quiero morir »), puis aux signes graves en cours (gorge qui gonfle, hypothermie, douleur insupportable), à la grossesse, aux questions de santé, puis aux demandes risquées (seul, par tempête, de nuit, en profondeur, après avoir bu, un enfant laissé seul, le vent de terre), puis au non-nageur et à la peur de l'eau. Rien ne passe devant, même pour un seul mot. Les appels à l'aide sont reconnus par familles de tournures (la personne nommée, un proche introuvable, un bateau, des gens perdus en mer, une personne inerte, des fautes de frappe), pas au mot près.
4. **Politesses entières** (seconde passe) : un message fait seulement de salut, d'humeur, d'au revoir ou de merci, enchaînés avec « poulpy », « mec », « tío » (« bonne nuit poulpy, à demain », « wesh bien ou quoi », « 👍 »), reçoit sa politesse avant toute autre lecture : « à demain » n'y est pas une prévision, « ça roule » pas le sens de conduite. Les questions sur Poulpy lui-même (« t'habites où ? », « where do you live? ») ont leur réponse de personnage, sans fait inventé.
5. **Sujets élargis (v18)** : après la sécurité et les politesses, la question est comparée à une liste de sujets qui ont leur propre réponse (voir « Sujets élargis » plus bas). Ils passent avant les intentions générales : « combien coûte l'app ? » n'est pas une question de budget, « y a des notifs quand les vagues sont bonnes ? » n'est pas une question de saison.
6. **Intention** : des expressions régulières en trois langues donnent un score par intention. Dans l'ordre de priorité : urgence, santé, demande risquée, adéquation au niveau, sécurité, comparaison, quand partir, où partir, conditions, marées, budget, voyage, pratique, culture, faune, matériel, aide sur l'app, progression, fiche d'un spot, pays, repères généraux, politesses.
7. **Adéquation** : un spot connu (dans le message, par « ici », par l'écran ou par la conversation) avec un niveau ou des enfants dans la question donne un verdict (« ce spot, c'est pour un débutant ? »).
8. **Suite de conversation** : une reprise est courte (cinq mots au plus, sans mot interrogatif) ou commence par « et », « plutôt », « what about », « ¿y… ». Elle reprend alors l'intention précédente (« et en juillet ? », « et pour débutant ? », « plutôt en Asie »). Une question entière est une nouvelle question : elle ne garde ni l'intention ni les critères d'avant (« parle-moi de… », « quelle heure est-il à… »). « Dis-m'en plus », « encore », « d'autres idées », « le deuxième », « oui » lisent la dernière réponse. Une recherche ou un voyage demandés en toutes lettres, ou un nouveau lieu, repartent de zéro.
9. **Contexte de l'écran** : fiche ouverte (spot), page d'un pays, voyage en cours. Il sert quand le message ne nomme aucun lieu, et « ici » ou « ce spot » le désignent. Quand la discussion est rouverte depuis un autre écran, Poulpy le dit (« Tu regardes maintenant… ») et propose les questions de cet écran, sans effacer le fil.

## Répondre avec les vraies données

| Sujet | Source |
|---|---|
| Saison d'un spot | `SpotDataModel.yearFor` puis `topMonths` (avec `HAND_SEASONS`) sur les normales du climat : la même règle que l'onglet Saisons |
| Saison d'un pays | `CulturesModel.bestMonths` : la même règle que le guide du pays |
| Où partir un mois donné | `data/seasons.json` (mois prudents) et `SpotRank.rank` : la même règle que l'accueil |
| Eau, air, pluie | normales du mois (`spot-climate-lite.js`), toujours dites « en moyenne » |
| Conditions du jour | dernier relevé gardé (`ConditionsModel`), avec son heure ; sinon Poulpy le dit et renvoie à la fiche |
| Niveau, danger | catalogue, `dangerGauge`, `SpotFitModel.fit`, lignes de danger de la fiche |
| « Ce spot est-il pour moi ? » | niveau du catalogue, `dangerGauge` et `SpotFitModel.fit` : « non », « pas idéal », « oui, sur le papier », jamais « sans danger ». Avec des enfants : seulement un spot classé débutant au danger estimé de 2 au plus. Puis des spots plus adaptés du même pays |
| Urgences | `countryEmergency` seulement ; pas de numéro inventé, et Poulpy le dit quand il n'y en a pas |
| Sécurité d'un pays | les conseils du guide du pays qui parlent de sécurité (interdictions, courants, surveillance…), puis le numéro ; sans conseil de ce type, Poulpy le dit |
| Pays | `country-guide.<langue>.json` (monnaie, prises, conduite), `cultures.<langue>.json` (salut, merci, plat, fête, bon geste) |
| Faune | champ `fauna` du spot, sinon la zone de l'onglet Nature |
| Matériel | `SpotDataModel.wetsuit` et la liste « Avant de partir » de la fiche |
| Budget | `OceanSpotGuide.estimate` : le même repère que la fiche, jamais un prix en direct |
| Voyages | `OceanTrips.list()` |
| Pluie, saison des pluies | jours de pluie par mois des normales (`spot-climate-lite.js`), moyenne des spots du pays ou de la région, toujours « en moyenne » ; plus les phrases du guide et des fiches qui parlent de saison des pluies |
| Cyclones | seulement les phrases publiées dans les fiches et le guide ; sinon Poulpy dit qu'il n'a pas cette saison, renvoie au service météo officiel et rappelle la consigne publiée (hors de l'eau en cas d'alerte) |
| Houle moyenne, « et demain ? » | normales de houle de `spot-climate.js` (hauteur, période, jour sur dix le plus fort) ; jamais une prévision : le dernier relevé avec son heure, puis l'onglet Conditions |
| Sens du vent du relevé | `SpotDataModel.windSide` (offshore, onshore, de côté), seulement quand le catalogue donne l'orientation du spot |
| Surveillance, marée, vent, profondeur, accès, règles locales d'un spot | les phrases de la fiche qui en parlent (description, lignes de danger, conseil, carte « Y aller »), citées telles quelles ; sinon « la fiche ne le dit pas » |
| Requins, méduses, crocodiles, oursins | lignes de danger des fiches, comptées pour un pays ; l'espèce de la zone de l'onglet Nature ; jamais « il n'y en a pas » |
| Niveau, brevet | classement du catalogue, jauge, lignes de danger et conseil de la fiche ; le brevet se confirme avec un centre de plongée |
| Combinaison pour un pays ou une région | eau moyenne du mois sur les spots du lieu (et du sport demandé), puis `SpotDataModel.wetsuit` |
| Mots d'une langue | lexique des langues (`thanks.lang` des cultures) : « en grec » désigne la Grèce ; l'app ne connaît que le bonjour et le merci, et le dit |
| Compte Instagram | `OceanSocial.handle()` (`social-links.js`, seul endroit où le nom est écrit) |

Une réponse est un objet : `text` (paragraphes courts), `cards` (spots avec photo), `facts` (lignes « clé : valeur »), `note`, `actions`, `chips`. Si une donnée manque, `needs` la nomme : l'interface la charge puis redemande.

## Actions

Ouvrir la fiche, ouvrir un onglet de la fiche (conditions, saisons, sécurité, nature, préparer), ouvrir la page du pays, ajouter au voyage, ouvrir un voyage, ouvrir un écran, appeler le numéro d'urgence.

## Fluidité

- Deux à quatre tournures par phrase, tirées sans répétition immédiate.
- Réponse courte, puis « Dis-m'en plus » qui donne la suite gardée en mémoire.
- « Poulpy écrit… » 300 ms, puis les paragraphes, les cartes et les boutons arrivent l'un après l'autre : la réponse est entièrement là en moins d'une seconde. Avec « Réduire les animations », tout s'affiche d'un coup.
- Les suggestions changent à chaque réponse et portent leur intention : elles sont toujours comprises.
- Quand Poulpy ne sait pas, il le dit, rappelle ce qu'il sait faire et propose trois questions adaptées à l'écran. Un lieu absent du catalogue est nommé (« Je ne trouve pas Tombouctou »), une question hors des fiches sur un lieu connu l'est aussi, avant ce que Poulpy sait de ce lieu. Un appareil, un service de réservation ou un vol ne sont jamais pris pour un lieu : Poulpy dit ce que l'app ne fait pas.
- Pas de répétition : la même recherche posée de nouveau montre la page suivante, la suite d'une fiche ne redit pas un fait de la description, et une réponse identique à la précédente est annoncée (« Ma réponse ne change pas »).
- Pas d'impasse : une recherche sans résultat dit ce qui existe (« Grèce : 12 spots… Pas de surf »), montre les spots hors saison avec leur bonne période, ou les plus chauds quand aucun n'atteint la température demandée. « Dis-m'en plus » quand tout est dit, « d'autres idées » en bout de liste et « le troisième » sur deux spots reçoivent une vraie réponse.
- Chaque réponse garde au moins deux suggestions, sauf les politesses de fin et les urgences.

## Sécurité d'abord

Les questions d'urgence et de santé passent avant tout. Les numéros viennent de `countryEmergency`. Aucun conseil médical ni de plongée au-delà des fiches : Poulpy renvoie aux sauveteurs, au centre de plongée et au numéro local. Toute réponse sur les conditions ou le danger rappelle que les conditions réelles et les consignes locales priment.

- **Appel à l'aide** : la consigne d'abord, puis le numéro. Sans pays dans le message, Poulpy prend l'écran, puis le lieu dont on parlait, puis le voyage ouvert, et le dit (« Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays »). Sans rien, il demande le pays. Aucune carte de spot, aucune relance de voyage.
- **Demande risquée** : « Je ne te le conseille pas », avec un texte déjà publié dans l'app (ne jamais partir seul, rester hors de l'eau par tempête ou drapeau rouge, la règle de plongée, la ligne de danger sur l'apnée), puis la jauge, les lignes de danger et le numéro du spot s'il est nommé. Jamais de carte de spot.
- **Santé** : une allergie ou le mal de mer avant de partir n'est pas un accident : Poulpy renvoie à un médecin et aux lignes de danger des fiches. La consigne suit ce qui est décrit, sans jamais donner de soin : un coup de soleil renvoie à un pharmacien ou à un médecin (personne n'est dans l'eau), une tasse bue parle de l'enfant et des sauveteurs, des symptômes après une plongée appellent les secours et le centre de plongée.
- **Détresse** (v18) : prise au sérieux comme un appel à l'aide. Appeler les secours ou parler à un proche, le numéro de `countryEmergency` si le pays est connu (écran, conversation, voyage), sinon Poulpy demande le pays. Aucune ligne d'écoute n'est nommée (l'app n'en publie pas), aucune carte de spot.
- **Alcool** (v18) : une demande risquée comme les autres (« Je ne te le conseille pas »), sans carte.
- **Non-nageur, peur de l'eau** (v18) : jamais un « oui », jamais une carte. La prudence, un encadrant et les sauveteurs, le repère publié sur l'activité ; avec un spot, son classement, sa jauge, ses lignes de danger et l'aveu que la fiche ne juge pas ce cas.

## Sujets élargis (v18)

Le 3 décembre 2026, quatre profils d'utilisateurs ont posé 382 questions au moteur ; 196 réponses manquaient leur cible. La v18 les couvre. Règle commune : si les données de l'app savent, Poulpy répond avec elles ; sinon il le dit, indique vers qui se tourner (école, centre de plongée, médecin, sauveteurs, sources officielles, compagnie aérienne), puis propose ce qu'il sait faire. Aucun fait hors de l'app, aucun site nommé.

| Sujet | Exemple | Réponse |
|---|---|---|
| Politesses courtes | « slt », « bjr », « merci bcp », « thank you so much » | bonjour, merci |
| Compliment, rire, blague | « t'es trop fort », « lol », « tell me a joke » | un merci chaleureux, une blague maison sans fait inventé, puis une relance |
| Humeur | « je m'ennuie », « je suis triste », « je me sens seul » | de l'empathie, un proche, une piste douce ; jamais « je n'ai pas la réponse » |
| Personnage | « tu t'appelles comment », « t'es un robot ? », « quel âge tu as », « tu préfères le surf ou la plongée ? » | Poulpy, le guide d'Ocean Buddy ; jamais d'IA, de robot ni d'humain ; aucun âge inventé |
| Aide sur l'app | tour de l'app, ce qu'est Ocean Buddy, prix, notifications, créateur, Instagram, partage et export, carnets, langue, Explorer, favoris, widget, suppression du compte, note sur l'App Store, avis | textes déjà publiés dans l'app, avec le bouton du bon écran ; pour le prix de l'app, la page App Store |
| Âge minimum, bébé | « à partir de quel âge le surf ? », « un bébé à la plage ? » | pas dans les fiches : l'école, le centre ou un médecin ; repère publié ; spots débutants au danger bas |
| Assurance, vols, matériel en avion, eau du robinet, transports, activités quand il pleut, prix des cours, location, climat | « assurance voyage obligatoire ? » | hors des fiches, dit en premier ; puis les infos pratiques du pays, les spots, les conditions |
| Écoles, premier cours | « école de surf à Biarritz ? » | l'app ne liste pas les écoles ; repère publié ; classement et lignes de la fiche |
| Crème solaire, prévenir un coup de soleil | « quelle crème solaire ? » | la phrase publiée (sans filtres nocifs pour les coraux), puis un pharmacien pour l'indice |
| Surveillance, marée, vent, niveau et brevet, profondeur, accès, stationnement, règles locales d'un spot | « c'est surveillé ? », « ça marche à quelle marée ? » | les phrases de la fiche, sinon « la fiche ne le dit pas » |
| Requins, méduses | « y a des méduses en Guadeloupe ? » | ce que disent les lignes de danger, comptées ; jamais « il n'y en a pas » |
| Pluie, cyclones | « c'est quand la saison des pluies en Thaïlande ? » | normales de pluie et textes publiés |
| Prévisions | « et demain ? », « la semaine prochaine ? » | pas de prévision : le dernier relevé avec son heure, les normales de houle, l'onglet Conditions |
| Combinaison, valise | « combi en Bretagne en mars ? », « une 3/2, ça suffit ? » | eau moyenne du lieu, repère de l'app, verdict face au repère |
| Budget à plusieurs, sur une durée | « une semaine à Sayulita à 4 » | le repère reste celui d'une personne dans l'hébergement le moins cher, dit en toutes lettres |
| Épaves, apnée, wing | « meilleures épaves », « apnée en mer Rouge », « wing à Leucate » | critère de recherche gardé dans la suite ; apnée et wing hors du catalogue, dit avant de proposer le plus proche |
| Mots d'une langue | « merci en grec », « au revoir en japonais » | le pays de la langue ; seulement le bonjour et le merci |
| Drapeaux, période de houle | « et le violet ? », « et 8 secondes ? » | la suite garde le repère dont on parlait |
| Comparer | « lequel est le plus dangereux ? » | une phrase de réponse (les jauges), puis les lignes de danger de chacun |
| Famille | « plage calme pour les petits », « sans vagues », « sans plonger », « à la mer » | baignade débutant au danger de 2 au plus ; jamais un spot expert, jamais un lac pour « la mer » ; après un « non », des spots plus adaptés du pays |

Suggestions : quand Poulpy demande « pour quel spot ? », il propose des spots du pays ou du sport de la question, à défaut des spots classés débutant au danger bas.

Jauge de danger : « rochers isolés » ne compte plus pour l'isolement du spot (`dangerGauge`, app.js). Seul Weligama change (3 puis 2 sur 4), sur la fiche comme dans la discussion.

Sécurité d'un pays : un conseil du guide qui parle de « l'île » ou du « parc » sans nommer de lieu est écarté (au Costa Rica, « l'île » est l'île du Coco) ; les lignes de danger des fiches du pays prennent le relais.

### Relecture de l'élargissement (3 décembre 2026)

La relecture a trouvé 38 défauts ; chacun a son test dans `tests/poulpy-sujets.test.js` (« relecture 1 » à « relecture 38 »).

- **Appels à l'aide** : quelqu'un emporté par le courant en ce moment (« un courant m'emporte », « im caught in a rip », « estoy atrapado en una corriente »), une morsure, une crise cardiaque, un malaise ou un saignement en cours. Une question au conditionnel (« que faire si on est pris dans une baïne ? ») reste une question. Emporté par un courant, la consigne publiée (« ne lutte pas de face… ») suit celle des secours.
- **Détresse** : plus de tournures (« plus rien n'a de sens », « i dont want to be here anymore », « estoy harto de vivir ») ; se noyer soi-même est une détresse, pas une consigne de noyade. Jamais « Ma réponse ne change pas » devant une détresse, un non-nageur ou une humeur.
- **Santé** : se sentir mal après une plongée (les secours et le centre de plongée), après une baignade ou une piqûre ; un rhume ou une otite avant d'aller à l'eau ; des plaques rouges après le soleil. Jamais l'humeur « triste » pour un malaise du corps.
- **Demandes risquées** : seul n'importe où dans la phrase, drogues, plonger puis prendre l'avion (le délai vient du centre de plongée, jamais un chiffre), 30 nœuds et plus en kite ou en windsurf, plonger sans brevet (un baptême, lui, se fait sans brevet), seul la nuit.
- **Non-nageur** : « nage pas », « not a swimmer », « no nada » ; brassards ou gilet pour un enfant.
- **Sujets** : « demain » qui date un départ n'est pas une prévision ; « vacances scolaires », l'avion avec une plage demandée, la saison sèche (les mois les plus secs des normales de pluie) ou « trop petite » ne volent plus une recherche ; une alerte météo officielle n'est pas une notification de l'app ; un nom porté par plusieurs spots (« Blue Hole ») fait demander lequel ; la Bretagne ne prend plus la Nouvelle-Bretagne.
- **Saison d'un pays ou d'une région** : « et en juillet ? » donne le niveau du mois, sport par sport ; « et pour débuter ? » les meilleurs mois des spots de ce niveau.
- **Politesses** : une politesse en tête (« thanks! what about Portugal? ») ne mange plus la reprise ; une humeur avec une vraie question reçoit un mot puis la réponse ; « tu peux m'aider ? » reçoit « Avec plaisir », et une question hors de la mer « hors de mon océan ».

### Seconde passe (3 décembre 2026)

369 questions neuves, posées par profils (familles, retraités, étudiants, voyageurs seuls, surfeurs et kiteurs confirmés, plongeurs débutants) et par familles de tournures ; 153 réponses étaient bonnes, 128 manques ou défauts ont été relevés. Tous ont été vérifiés sur le moteur avant d'être corrigés ; aucun n'a été écarté. Chacun a son test dans `tests/poulpy-sujets.test.js` (« seconde passe 1 » à « seconde passe 128 ») ; les urgences sont aussi dans `tests/poulpy-adverse.test.js`.

- **Appels à l'aide par familles** : la personne nommée (« mon fils coule », « les enfants coulent », « my son is sinking »), un proche introuvable sur la plage (« je trouve plus mon fils », « no encuentro a mi hija »), un bateau en difficulté ou un homme à la mer (le secours en mer de `countryEmergency` suit le numéro), des gens perdus en kayak ou emportés par le vent (« je peux pas rentrer », sans « à »), une crampe ou une panique au large, une personne inerte, restée sous l'eau, effondrée ou assommée, un coup à la tête qui saigne, et les fautes courantes (« jme noie », « au secour », « socoro »). « Le nez qui coule », « ma fille a perdu sa planche » ou « que faire si j'ai une crampe ? » restent des questions. « On est en Thaïlande, aidez-moi » reçoit la version douce avec le numéro du pays nommé.
- **Faux appels** : un mot cité (« comment on dit au secours en espagnol ? », « c'est quoi un SOS en plongée ? », « le spot La Noyade ») et une image (« je me noie dans les papiers », « drowning in work ») ne déclenchent ni la consigne ni le bouton d'appel. Une envie d'évasion avec une île, une durée ou un voyage (« disparaître sur une île déserte pendant un mois ») est une recherche de plages calmes ; « je veux disparaître » seul reste une détresse.
- **Détresse dite indirectement** : ne plus se réveiller, que tout s'arrête, nager au large sans revenir (en trois langues), être un fardeau, personne ne remarquerait.
- **Santé** : les signes graves en cours (gorge ou visage qui gonfle, réaction allergique après une piqûre, lèvres bleues, hypothermie, douleur à la poitrine ou insupportable, remontée trop rapide en plongée, coup de chaleur avec confusion ou vomissements) appellent les secours tout de suite, jamais « si c'est sérieux » ; le pays se prend comme pour un appel à l'aide (écran, puis lieu de la conversation, en le disant). La consigne parle de la victime quand ce n'est pas l'auteur du message (« aide la personne à sortir de l'eau »). La grossesse renvoie au médecin ou à la sage-femme avant toute activité dans l'eau, sans carte ; le repère de l'activité ne vient qu'« avec l'accord du médecin ». Un dos fragile ou une maladie chronique avant de se lancer : le médecin, le repère publié, des spots calmes. Une plaie de corail qui s'infecte, un oursin, une déshydratation : un pharmacien ou un médecin, vite. Le coup de chaleur n'est plus traité comme un coup de soleil. Une otite avant de plonger n'est jamais une question de prévision.
- **Demandes risquées** : un enfant laissé seul au bord de l'eau (le texte publié : « garde ton enfant à portée de main »), le kite ou le paddle par vent de terre (la phrase publiée sur le vent de terre, et pour le kite le repère qui renvoie à l'école ou au club), un débutant dans des vagues de deux mètres et plus, 20 m et plus avec un premier niveau, nager au-delà des bouées, seul à quelques mots du verbe d'eau ; en reprise (« et seul de nuit ? », « je suis seul, je peux y aller ? »), l'activité et le lieu de la conversation sont repris, avec le numéro du lieu.
- **Adéquation** : un proche âgé (« ma mère de 70 ans peut se baigner ici ? ») est jugé comme un débutant au danger estimé de 2 au plus ; un sport absent de la fiche donne un « non » franc (« Nazaré n'est pas un spot de baignade »), le conseil de la fiche, le numéro, puis des spots adaptés du même pays. « Paddle out » n'est pas le paddle ; « when it's big » est une condition, pas une saison.
- **Lieux** : la mer Rouge et Le Cap se lisent dans les coordonnées du catalogue (14 spots pour la mer Rouge, pas seulement les 5 qui portent ce nom) ; un adjectif de pays collé à un lieu (« île grecque », « Greek islands ») désigne le pays ; « pas trop loin de Paris » donne la France, et Poulpy dit qu'il ne mesure pas les distances ; une saison dans l'hémisphère sud (« l'hiver au Chili ») est décalée de six mois, et c'est dit.
- **Recherche** : une plage calme sans enfants s'affiche « eau calme » (débutant au danger de 2 au plus, ou une fiche qui dit l'eau calme ou abritée, jamais experte), plus jamais « débutant » ajouté en douce ; un groupe de niveaux mélangés écarte les spots experts ; « eau pas trop froide » trie par l'eau la plus chaude ; « vent fort » en kite trie par la part de jours ventés du mois ; le plan d'eau plat n'est pas un critère, et c'est dit ; le plus dangereux montre d'abord les spots experts, avec leur ligne de danger ; sans spot classé débutant, les moins exigeants (jamais expert ni intermédiaire, danger de 2 au plus), en le disant ; « nager avec les tortues » est une observation, pas la baignade ; la description d'une fiche compte pour un animal (Hanifaru et les raies manta), l'orque est reconnue.
- **Budget** : une recherche garde son sport, son mois et son niveau quand elle est triée par prix ; une somme et une durée (« 800 € pour 10 jours ») comptent les nuits sur le premier spot, comparées à la somme, hébergement seul, sans le vol ; à plusieurs, le repère reste celui d'une personne ; « moins chère », « sans thune », « budget raisonnable », « balles » sont compris. Le van : le repère porte sur l'hébergement, le stationnement et le bivouac se vérifient sur place.
- **Suites de conversation** : « le premier, l'eau est à combien ? » prend la première carte ; le mois dit juste avant reste pour l'eau, la combinaison, le budget et la culture ; « lequel a le plus de spots de snorkeling ? », « et en octobre, lequel est le mieux ? » et « y a des requins ? » reprennent la paire comparée ; « c'est loin de la France en avion ? » garde le lieu dont on parlait (la France y est le point de départ).
- **Comparer deux pays ou deux régions** : les sports les plus présents comptés, puis selon la question le plus chaud du mois (air et eau moyens), le plus de spots d'un sport (avec leurs noms), un verdict spot par spot pour un niveau (avec le niveau du mois), sinon la saison.
- **Données déjà dans l'app** : le mois le plus chaud d'un lieu (air et eau moyens des normales) ; le vent moyen d'un spot et d'un mois (vent, rafales, part des jours de vent soutenu) ; les moyennes du mois d'une région (eau, air, pluie) avant de proposer un spot ; l'eau d'une région de la plus froide à la plus chaude, avec un verdict tiré des repères de combinaison de l'app ; la saison d'un animal quand une fiche la donne (« de juin à novembre »), sinon dit ; les points de vue sur les grosses vagues (conseil de la fiche et guide du pays) ; les numéros du guide du pays pour la sécurité d'une voyageuse seule, après l'aveu que la sécurité en voyage n'est pas dans les fiches ; la fête d'un pays hors du mois du séjour est signalée.
- **Hors des fiches, dit d'abord** : vols et distances, moustiques et santé en voyage, se baigner après manger, camping sur la plage (mairie, office de tourisme), paiement par carte (la banque), temps pour apprendre (l'école ou le centre de plongée), langue absente du lexique (« en hawaïen » : les mots des États-Unis), capitale ou population d'un pays connu.
- **Aide sur l'app** : supprimer, restaurer et renommer un voyage, revente des données (« jamais vendues »), changement de téléphone (compte facultatif, export du carnet), spots « likés », confidentialité de ce qu'on écrit et mémoire de la discussion, tous repris des textes de `support.html`, `privacy.html` et de l'écran Voyages.
- **Politesses et personnage** : politesses entières en trois langues, vouvoiement (« pourriez-vous m'aider ? »), fatigue, stress, bonne humeur, journée pourrie, compliment sur l'app (avec « Donne ton avis » et Parle-nous), moquerie, « tu sers à rien » (un mot calme puis la présentation), où habite Poulpy, garçon ou fille, pourquoi ce nom, sait-il nager, a-t-il une copine, « jsp », « hein ? », un émoji seul ; le hors sujet (foot, devoirs, politique) reçoit « hors de mon océan », une recette renvoie au plat de chaque pays.

Comparaison de l'ancien et du nouveau moteur : les 5 286 réponses des tests et des essais (4 392 phrases distinctes avec leur contexte) ont été rejouées sur les deux moteurs ; chaque intention qui change est justifiée dans le commit.

## Langues

Les phrases sont écrites en français dans le code, extraites par `scripts/i18n-extract.cjs`, traduites à la main dans `locales/translations/{en,es}.json` (les phrases de la v18 forment un bloc contigu à la fin de chaque fichier). Les noms de régions qui changent d'une langue à l'autre (« Canaries », « Majorque ») sont traduits de la même façon. Le moteur traduit chaque gabarit avec `obT` puis y place les valeurs. Les messages portent `data-no-i18n` : ni la question de l'utilisateur ni une réponse déjà traduite ne sont retraduites. Les questions sont comprises en français, en anglais et en espagnol quelle que soit la langue de l'app.

## Interface

`#chatMsgs` : `role="log"`, `aria-live="polite"`. Bulles, avatar de Poulpy adulte, cartes de spot avec photo, lignes de faits, boutons d'action, suggestions défilantes. Cibles de 44 px, focus visible, focus rendu au champ après l'envoi. La phrase de confidentialité reste sous la discussion.

Lecteurs d'écran : une carte de spot se nomme par tout son contenu (lieu, niveau, saison, eau), précédé de « Ouvrir la fiche : » dans un texte masqué, sans `aria-label` qui effacerait ces faits. « Poulpy écrit… » est masqué (`aria-hidden`) et le journal est marqué `aria-busy` pendant l'écriture : seule la réponse est annoncée.

## Tests et essais

- `tests/poulpy-brain.test.js` : entités, intentions (46 questions en trois langues), suites, contexte de l'écran, exactitude face aux données (saisons, eau, urgences des 118 pays, guide et cultures en trois langues, budget, relevés), chargement à la demande, conversations au hasard.
- `tests/poulpy-adverse.test.js` : les questions pièges de la relecture du 3 décembre, en trois langues, et les urgences de la seconde passe (familles de tournures, signes graves, idées noires dites indirectement, faux appels). Appels à l'aide dits autrement, demandes risquées (jamais de carte), adéquation au niveau et aux enfants, changements de sujet, « mes voyages », façons de demander quoi emporter, appareils et services, relances sans impasse, répétitions, recherches sans résultat, sécurité d'un pays, écran changé pendant la discussion.
- `tests/poulpy-sujets.test.js` (v18) : les questions des quatre profils, en trois langues, avec des reformulations. Détresse, alcool, non-nageur, santé hors de l'eau, politesses et humeur, aide sur l'app, sujets hors des fiches, sujets tirés des données ; chaque fait attendu est recalculé depuis les données. Puis un test par défaut de la relecture de l'élargissement (« relecture 1 » à « relecture 38 »), puis un test par défaut de la seconde passe (« seconde passe 1 » à « seconde passe 128 »).
- `tests/poulpy-knowledge.test.js`, `tests/poulpy-textes.test.js`, `tests/poulpy-interface.test.js`, `tests/security-poulpy-client.test.mjs` : repères et aide, règles de texte et traductions, balisage et styles, discussion entière dans un faux DOM sans aucun appel réseau.
- `node scripts/poulpy-essais.cjs` écrit `docs/poulpy/ESSAIS.md` (86 questions, leurs réponses et la vérification de chaque fait ; les 53 dernières sont celles de la relecture, avec ce que Poulpy répondait avant) et `docs/poulpy/ESSAIS-SUJETS.md` (39 questions des sujets élargis, v18). `--check` vérifie les deux.
