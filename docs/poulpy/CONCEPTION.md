# Poulpy v17 : conception du guide conversationnel

Poulpy est « le guide d'Ocean Buddy ». Tout est préparé à l'avance et calculé sur l'appareil. Aucun message ne quitte l'app, et l'assistant ne lance aucune requête à lui : il réutilise les chargeurs de données déjà présents dans l'app.

## Fichiers

| Fichier | Rôle | Chargement |
|---|---|---|
| `poulpy-assistant.js` | Interface de la discussion : `openChat`, `chatSend`, `chatSendInput`, `setChatStatus` | au démarrage, sans donnée ni travail avant la première ouverture |
| `poulpy-brain.js` | Moteur pur (sans DOM, testé dans Node) : compréhension, contexte, réponses | à la première ouverture |
| `poulpy-knowledge.js` | `PoulpyKnowledge` : repères généraux et aide sur l'app, repris des textes déjà publiés | à la première ouverture |
| `assets/data/poulpy-lexique.js` | Noms des 118 pays en fr, en et es (généré par `scripts/build-poulpy.cjs`) | à la première ouverture |
| `poulpy-chat.css` | Bulles, cartes, boutons, suggestions (jetons crème seulement) | avec la page |

## Comprendre

1. **Normaliser** : minuscules, sans accents, élisions séparées, apostrophes internes retirées (Teahupo'o).
2. **Entités** : spot (nom, partie de nom, alias, faute de frappe à 1 ou 2 lettres), lieu (région tirée de `loc`, alias en et es), pays (trois langues), continent et groupes (Caraïbes, Asie du Sud-Est), mois et saisons, activité, niveau, famille, durée, budget, rang (« le deuxième »).
3. **Sécurité d'abord** : avant toute autre lecture, le message est comparé aux appels à l'aide (« je me noie », « il a disparu sous l'eau », « lost at sea », « me ahogo »), puis aux questions de santé, puis aux demandes risquées (seul, par tempête, de nuit, en profondeur). Rien ne passe devant, même pour un seul mot.
4. **Intention** : des expressions régulières en trois langues donnent un score par intention. Dans l'ordre de priorité : urgence, santé, demande risquée, adéquation au niveau, sécurité, comparaison, quand partir, où partir, conditions, marées, budget, voyage, pratique, culture, faune, matériel, aide sur l'app, progression, fiche d'un spot, pays, repères généraux, politesses.
5. **Adéquation** : un spot connu (dans le message, par « ici », par l'écran ou par la conversation) avec un niveau ou des enfants dans la question donne un verdict (« ce spot, c'est pour un débutant ? »).
6. **Suite de conversation** : une reprise est courte (cinq mots au plus, sans mot interrogatif) ou commence par « et », « plutôt », « what about », « ¿y… ». Elle reprend alors l'intention précédente (« et en juillet ? », « et pour débutant ? », « plutôt en Asie »). Une question entière est une nouvelle question : elle ne garde ni l'intention ni les critères d'avant (« parle-moi de… », « quelle heure est-il à… »). « Dis-m'en plus », « encore », « d'autres idées », « le deuxième », « oui » lisent la dernière réponse. Une recherche ou un voyage demandés en toutes lettres, ou un nouveau lieu, repartent de zéro.
7. **Contexte de l'écran** : fiche ouverte (spot), page d'un pays, voyage en cours. Il sert quand le message ne nomme aucun lieu, et « ici » ou « ce spot » le désignent. Quand la discussion est rouverte depuis un autre écran, Poulpy le dit (« Tu regardes maintenant… ») et propose les questions de cet écran, sans effacer le fil.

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
- **Santé** : une allergie ou le mal de mer avant de partir n'est pas un accident : Poulpy renvoie à un médecin et aux lignes de danger des fiches.

## Langues

Les phrases sont écrites en français dans le code, extraites par `scripts/i18n-extract.cjs`, traduites à la main dans `locales/translations/{en,es}.json`. Le moteur traduit chaque gabarit avec `obT` puis y place les valeurs. Les messages portent `data-no-i18n` : ni la question de l'utilisateur ni une réponse déjà traduite ne sont retraduites. Les questions sont comprises en français, en anglais et en espagnol quelle que soit la langue de l'app.

## Interface

`#chatMsgs` : `role="log"`, `aria-live="polite"`. Bulles, avatar de Poulpy adulte, cartes de spot avec photo, lignes de faits, boutons d'action, suggestions défilantes. Cibles de 44 px, focus visible, focus rendu au champ après l'envoi. La phrase de confidentialité reste sous la discussion.

Lecteurs d'écran : une carte de spot se nomme par tout son contenu (lieu, niveau, saison, eau), précédé de « Ouvrir la fiche : » dans un texte masqué, sans `aria-label` qui effacerait ces faits. « Poulpy écrit… » est masqué (`aria-hidden`) et le journal est marqué `aria-busy` pendant l'écriture : seule la réponse est annoncée.

## Tests et essais

- `tests/poulpy-brain.test.js` : entités, intentions (46 questions en trois langues), suites, contexte de l'écran, exactitude face aux données (saisons, eau, urgences des 118 pays, guide et cultures en trois langues, budget, relevés), chargement à la demande, conversations au hasard.
- `tests/poulpy-adverse.test.js` : les questions pièges de la relecture du 3 décembre, en trois langues. Appels à l'aide dits autrement, demandes risquées (jamais de carte), adéquation au niveau et aux enfants, changements de sujet, « mes voyages », façons de demander quoi emporter, appareils et services, relances sans impasse, répétitions, recherches sans résultat, sécurité d'un pays, écran changé pendant la discussion.
- `tests/poulpy-knowledge.test.js`, `tests/poulpy-textes.test.js`, `tests/poulpy-interface.test.js`, `tests/security-poulpy-client.test.mjs` : repères et aide, règles de texte et traductions, balisage et styles, discussion entière dans un faux DOM sans aucun appel réseau.
- `node scripts/poulpy-essais.cjs` écrit `docs/poulpy/ESSAIS.md` : 86 questions, leurs réponses et la vérification de chaque fait. Les 53 dernières sont celles de la relecture, avec ce que Poulpy répondait avant.
