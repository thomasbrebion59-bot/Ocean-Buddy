# Poulpy v17 : essais

**87 essais, toutes les vérifications passent.**

Questions posées au moteur (`poulpy-brain.js`) branché sur les vraies données de l’app, le 3 décembre 2026 à 10 h (date fixée).
Chaque fait annoncé est recalculé à part depuis sa source, puis comparé à la réponse. Ce fichier est écrit par `node scripts/poulpy-essais.cjs` ;
`node scripts/poulpy-essais.cjs --check` échoue si une vérification ne passe plus. Les essais des sujets élargis (v18) sont dans `ESSAIS-SUJETS.md`.

Une ligne qui commence par `[carte]` est une carte de spot avec photo, `[boutons]` les boutons d’action, `[suggestions]` les relances proposées.

## 1. Quel spot pour débuter le surf au Portugal ?

Langue : fr.

```text
Surf, débutant, Portugal : un seul spot correspond. Le voilà.
  [carte] Costa da Caparica, Almada, Portugal (Débutant, Surf, Bodyboard, Baignade)
  (Le niveau dépend des conditions du jour et du secteur choisi.)
  [suggestions] Et en janvier ? | Tous les niveaux | Partout dans le monde
```

- Vérifié : Chaque spot proposé est au Portugal, de niveau débutant, avec du surf (data/catalog.json)
- Vérifié : Le nombre annoncé est celui du catalogue : 1 spot

## 2. Et en juillet ?

Langue : fr. Suite de : « Quel spot pour débuter le surf au Portugal ? ».

```text
Surf, débutant, juillet, Portugal : un seul spot correspond. Le voilà.
  [carte] Costa da Caparica, Almada, Portugal (Débutant, Surf, Bodyboard, Baignade) : Surf : bon en juillet ; Eau 18 °C en moyenne
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [suggestions] Et en août ? | Tous les niveaux | Partout dans le monde
```

- Vérifié : Suite comprise : les critères restent (surf, débutant, Portugal) et juillet s’ajoute
- Vérifié : Le niveau de juillet est celui de l’onglet Saisons (« bon » ou « top »)
- Vérifié : L’eau annoncée est la normale de juillet (spot-climate-lite.js)

## 3. Plutôt en Espagne

Langue : fr. Suite de : « Quel spot pour débuter le surf au Portugal ? », puis « Et en juillet ? ».

```text
Surf, débutant, juillet, Espagne : un seul spot correspond. Le voilà.
  [carte] Somo, Cantabrie, Espagne (Débutant, Surf) : Surf : très bon en juillet ; Eau 20 °C en moyenne
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [suggestions] Et en août ? | Tous les niveaux | Partout dans le monde
```

- Vérifié : Le pays change, le reste suit : spots d’Espagne, débutant, surf, « bon » ou « top » en juillet

## 4. Quand partir à Hossegor ?

Langue : fr.

```text
Hossegor (surf) : le meilleur créneau tombe de septembre à octobre.
C’est là que nos moyennes donnent le niveau « très bon ». L’eau est alors entre 18 °C et 21 °C.
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [boutons] Voir les saisons
  [suggestions] Et en décembre ? | Quoi surveiller ? | Quoi mettre dans le sac ?
```

- Vérifié : Période = celle de l’onglet Saisons (HAND_SEASONS : septembre et octobre) : « de septembre à octobre »
- Vérifié : Eau d’octobre et de septembre : 18 et 21 °C

## 5. et en août ?

Langue : fr. Suite de : « Quand partir à Hossegor ? ».

```text
Hossegor en août (surf) : niveau « possible » d’après nos moyennes.
L’eau est autour de 22 °C. Le meilleur créneau reste de septembre à octobre.
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [boutons] Voir les saisons
  [suggestions] Sa meilleure période | Quoi surveiller ? | Quoi mettre dans le sac ?
```

- Vérifié : Niveau d’août sur la fiche : « possible »
- Vérifié : Eau d’août : 22 °C

## 6. c’est dangereux ?

Langue : fr. Suite de : « Quand partir à Hossegor ? ». Profil : niveau debutant.

```text
Hossegor : danger estimé 3 sur 4. C’est une estimation d’Ocean Buddy.
  - Vagues puissantes et parfois dangereuses : les débutants doivent s’abstenir.
  - Surveillance en été seulement (en 2026, du 4 juillet au 30 août, de 11 h à 19 h) : renseigne-toi avant d’entrer hors saison.
  - Quand le spot marche, il peut y avoir foule, et la foule peut rendre le surf risqué.
Pour ton niveau débutant, ce spot est au-dessus de tes repères.
Secours sur place : 112.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Dis-m’en plus | Numéros d’urgence | Les conditions du jour
```

- Vérifié : Jauge calculée par dangerGauge : 3 sur 4
- Vérifié : Les lignes de danger sont les trois premières de la fiche, mot pour mot
- Vérifié : Numéro des secours : celui de countryEmergency (112)
- Vérifié : Profil débutant et spot expert : Poulpy le dit (SpotFitModel.fit)

## 7. hosegor ou lacanau ?

Langue : fr.

```text
Hossegor ou Lacanau Océan ? Voilà ce que disent les fiches.
Hossegor est classé expert, Lacanau Océan intermédiaire.
  [carte] Hossegor, Landes, France (Expert, Surf) : Danger estimé : 3 sur 4, estimation Ocean Buddy ; Eau 14 °C en moyenne en décembre ; Surf : de septembre à octobre
  [carte] Lacanau Océan, Gironde, France (Intermédiaire, Surf) : Danger estimé : 3 sur 4, estimation Ocean Buddy ; Eau 13 °C en moyenne en décembre ; Surf : presque toute l’année
  (Les conditions réelles et les consignes locales priment toujours.)
  [suggestions] Le premier | Le deuxième
```

- Vérifié : Faute de frappe comprise, dans l’ordre de la question
- Vérifié : Jauges 3 et 3 sur 4, eau de décembre 14 et 13 °C
- Vérifié : Saison de chaque fiche : la période d’Hossegor, et « presque toute l’année » pour Lacanau (onze mois sur douze)

## 8. Où partir en février pour plonger, plutôt en Asie ?

Langue : fr.

```text
Plongée, février, Asie : j’ai 61 spots en tête. En voici trois.
  [carte] Phú Quốc, Vietnam (Plongée, Snorkeling) : Plongée : très bon en février ; Eau 28 °C en moyenne
  [carte] Mu Ko Surin, Phang Nga, Thaïlande (Plongée, Snorkeling) : Plongée : très bon en février ; Eau 29 °C en moyenne
  [carte] Anilao, Batangas, Philippines (Intermédiaire, Plongée, Snorkeling) : Plongée : très bon en février ; Eau 26 °C en moyenne
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [suggestions] D’autres idées | Et en mars ? | Pour débuter | Partout dans le monde
```

- Vérifié : Chaque spot est en Asie, avec de la plongée, « bon » ou « top » en février sur sa fiche

## 9. température de l’eau à Biarritz en août

Langue : fr.

```text
La Côte des Basques en août : eau autour de 22 °C en moyenne.
Repère combinaison : shorty, lycra ou 3/2.
  (Ce sont des moyennes de plusieurs années, pas une prévision.)
  [boutons] Voir les conditions du jour
  [suggestions] Quoi surveiller ? | Quand y aller ? | Les marées
```

- Vérifié : Normale d’août (NOAA, spot-climate-lite.js) : 22 °C
- Vérifié : Repère de combinaison = SpotDataModel.wetsuit(22) : lycra ou 3/2

## 10. Les conditions à Lacanau aujourd’hui ?

Langue : fr.

```text
Je n’ai pas de relevé du jour pour Lacanau Océan sur cet appareil. Ouvre la fiche : les conditions s’y chargent.
En décembre, en moyenne :
  - Eau : 13 °C
  - Air : 12 °C au plus chaud
  - Pluie : 16 jours dans le mois
  - Soleil : 3 h par jour
Repère combinaison : 4/3 + chaussons.
  (Ce sont des moyennes de plusieurs années, pas une prévision.)
  [boutons] Voir les conditions du jour
  [suggestions] Quoi surveiller ? | Quand y aller ? | Les marées
```

- Vérifié : Aucun relevé gardé : Poulpy le dit et ne donne aucun chiffre du jour
- Vérifié : Moyennes de décembre : eau 13 °C, air 12 °C, 16 jours de pluie

## 11. numéro d’urgence au Maroc

Langue : fr.

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
Maroc : en cas d’urgence, appelle le 150.
  - Police : 190
  - Protection civile (pompiers, ambulance) : 15
Numéro vérifié le 15 décembre 2026.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Appeler le 150
  [suggestions] Quoi surveiller ? | Infos pratiques
```

- Vérifié : Le numéro du bouton vient de data/sources/urgences.json (150, tranché le 15 déc. 2026), avec la police et la protection civile (15) écrits à côté

## 12. numéro d’urgence au Nicaragua

Langue : fr.

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
Nicaragua : je n’ai pas de numéro d’urgence vérifié. Les sources officielles se contredisent : demande le numéro sur place.
  (Les conditions réelles et les consignes locales priment toujours.)
  [suggestions] Quoi surveiller ? | Infos pratiques
```

- Vérifié : Les sources officielles se contredisent (data/sources/urgences.json) : aucun numéro, aucun bouton d’appel

## 13. Je me suis fait piquer par une méduse à Hawaï

Langue : fr.

```text
Je ne donne pas de conseil médical. Sors de l’eau, préviens les sauveteurs, et appelle les secours ou vois un médecin sans attendre.
États-Unis : en cas d’urgence, appelle le 911.
  - Secours en mer : 911 (ou VHF 16)
Numéro vérifié le 20 octobre 2026.
  [boutons] Appeler le 911
```

- Vérifié : Aucun conseil médical : la consigne, puis le numéro des données
- Vérifié : Hawaï est aux États-Unis : 911

## 14. Un surf trip de 10 jours au Costa Rica

Langue : fr.

```text
Costa Rica : voilà des spots pour bâtir ton voyage.
Sur 10 jours, garde peu d’étapes : tu profites mieux de chaque spot.
Ouvre une fiche puis touche « Ajouter à un voyage » : tu y ranges tes étapes, tes dates et ta checklist.
  [carte] Tamarindo, Costa Rica (Débutant, Surf, Bodyboard, Baignade) : En saison en décembre
  [carte] Salsa Brava, Limón, Costa Rica (Expert, Surf) : En saison en décembre
  [carte] Playa Grande, Guanacaste, Costa Rica (Surf)
  [boutons] Ouvrir mes voyages | Guide : Costa Rica
  [suggestions] Sa meilleure saison | Infos pratiques | D’autres idées
```

- Vérifié : Spots du Costa Rica avec du surf
- Vérifié : Bouton vers Voyages et vers le guide du pays

## 15. Quelle est la monnaie en Indonésie ?

Langue : fr.

```text
Indonésie, côté pratique :
  - Monnaie : Roupie indonésienne (IDR)
  - Prises : Types C et F, 230 V
  - Conduite : À gauche
  - Langues : Indonésien, langues régionales
  [boutons] Guide : Indonésie
  [suggestions] Numéros d’urgence | Dire bonjour | Sa meilleure saison
```

- Vérifié : Monnaie, prises et conduite du guide du pays (country-guide.fr.json)

## 16. et comment on dit merci ?

Langue : fr. Suite de : « Quelle est la monnaie en Indonésie ? ».

```text
Indonésie : « Selamat pagi » pour dire bonjour, « Terima kasih » pour dire merci.
  - Langues : Indonésien, langues régionales
  [boutons] Guide : Indonésie
  [suggestions] Un plat à goûter | Une fête à voir | Le bon geste | Infos pratiques
```

- Vérifié : Le pays reste l’Indonésie ; salut et merci des cultures (cultures.fr.json)

## 17. Où voir des tortues ?

Langue : fr.

```text
Tortues : j’ai 157 spots en tête. En voici trois.
  [carte] Anse de Colombier, Colombier, Saint-Barthélemy (Snorkeling, Baignade) : Sur sa fiche : Tortues
  [carte] Archipel des Abrolhos, Bahia, Brésil (Intermédiaire, Plongée, Snorkeling) : Sur sa fiche : Tortues
  [carte] Île Tintamarre, Île Tintamarre, Saint-Martin (Snorkeling, Baignade) : Sur sa fiche : Tortues
  (Observe à distance, sans toucher ni nourrir.)
  [suggestions] D’autres idées | Et en janvier ? | Pour débuter | Eau chaude
```

- Vérifié : Chaque spot est dans une zone de l’onglet Nature qui nomme une tortue, ou la cite dans sa fiche

## 18. c’est quoi une baïne ?

Langue : fr.

```text
Si quelqu’un est en difficulté en ce moment, appelle les secours. Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.
Une baïne est un bassin qui crée un courant vers le large. Si un courant t’emporte, ne lutte pas de face : reste calme, fais signe, puis nage parallèlement à la plage pour en sortir.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Appeler le 112
  [suggestions] Dis-m’en plus | Où partir en décembre ? | Un spot pour débuter
```

- Vérifié : Repère général repris des conseils de l’app, sans chiffre

## 19. Comment changer la langue ?

Langue : fr.

```text
Dans Profil, ouvre Réglages puis Langue : français, anglais ou espagnol. L’app se recharge dans la langue choisie.
  [boutons] Ouvrir les réglages
  [suggestions] Où partir en décembre ? | Un spot pour débuter | Préparer un voyage
```

- Vérifié : Aide sur l’app, avec le bouton des réglages

## 20. quel budget pour Hossegor, 5 jours ?

Langue : fr.

```text
Hossegor : compte 14 à 30 € la nuit (camping).
En haute saison, plutôt 19 à 40 €.
Pour 4 nuits, ça fait environ 56 à 120 €, hébergement seul.
  (C’est un repère d’Ocean Buddy pour l’hébergement le moins cher, pas un prix en direct.)
  [boutons] Voir l’onglet Préparer | Ajouter à un voyage
  [suggestions] Quand y aller ? | Quoi surveiller ? | Les conditions du jour
```

- Vérifié : Repère de la fiche (SpotGuideModel.estimate) : 14 à 30 € la nuit, 19 à 40 € en haute saison
- Vérifié : 4 nuits : 56 à 120 €

## 21. Quelle est la capitale de l’Australie ?

Langue : fr.

```text
Ça, je ne l’ai pas dans mes fiches. Voilà ce que je sais :
Australie : 45 spots dans le catalogue. On y pratique surtout : surf, snorkeling, baignade.
Les meilleurs mois, d’après nos moyennes :
  - Surf, bodyboard : Surtout de décembre à octobre
  - Kitesurf, windsurf : De novembre à mars
  - Plongée, snorkeling : Surtout de décembre à avril
  [carte] Rottnest Island, Australie-Occidentale (Snorkeling, Plongée, Kayak)
  [carte] Julian Rocks, Byron Bay, Nouvelle-Galles du Sud, Australie (Snorkeling, Plongée)
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [boutons] Guide : Australie
  [suggestions] Ses spots | Infos pratiques | Dire bonjour | Numéros d’urgence
```

- Vérifié : Hors de ses fiches : Poulpy le dit, puis donne ce qu’il sait
- Vérifié : Nombre de spots du catalogue : 45

## 22. Raconte-moi une histoire de pirates

Langue : fr.

```text
Ça, c’est hors de mon océan. Parle-moi d’un spot, d’un pays, d’un mois ou d’un voyage.
Par exemple : « Où partir en décembre ? » ou « Un spot pour débuter ».
  [suggestions] Où partir en décembre ? | Un spot pour débuter | Préparer un voyage
```

- Vérifié : Hors sujet : Poulpy dit ce qu’il sait faire et propose trois questions

## 23. Je pars à Tombouctou

Langue : fr.

```text
Je ne trouve pas « Tombouctou » dans le catalogue. Vérifie l’orthographe, ou cherche-le dans Explorer.
  [boutons] Ouvrir Explorer
  [suggestions] Où partir en décembre ? | Un spot pour débuter | Préparer un voyage
```

- Vérifié : Lieu absent du catalogue : Poulpy le dit

## 24. Where can I surf in March as a beginner?

Langue : en.

```text
Surf, beginner, March: I have 26 spots in mind. Here are three.
  [carte] Scheveningen, The Hague, Netherlands (Beginner, Surf, Kitesurfing, Swimming) : Surf: very good in March ; Water 6 °C on average
  [carte] Weligama, Sri Lanka (Beginner, Surf, Bodyboarding, Swimming) : Surf: very good in March ; Water 29 °C on average
  [carte] Taghazout Beach, Agadir, Morocco (Beginner, Surf, Bodyboarding) : Surf: very good in March ; Water 17 °C on average
  (A marker calculated from multi-year averages, never a forecast.)
  [suggestions] More ideas | And in April? | Warm water
```

- Vérifié : Question en anglais, réponse en anglais ; spots débutant avec du surf, « bon » ou « top » en mars

## 25. what about Asia?

Langue : en. Suite de : « Where can I surf in March as a beginner? ».

```text
Surf, beginner, March, Asia: 7 spots in the catalogue. Start with these three.
  [carte] Weligama, Sri Lanka (Beginner, Surf, Bodyboarding, Swimming) : Surf: very good in March ; Water 29 °C on average
  [carte] Riyue Bay, Hainan, China (Beginner, Surf) : Surf: very good in March ; Water 24 °C on average
  [carte] Shonan, Japan (Beginner, Surf) : Surf: very good in March ; Water 16 °C on average
  (A marker calculated from multi-year averages, never a forecast.)
  [suggestions] More ideas | And in April? | Anywhere in the world
```

- Vérifié : Suite comprise : mêmes critères, en Asie

## 26. When is the best time to go to Jeffreys Bay?

Langue : en.

```text
Jeffreys Bay (surf): the best window falls from May to September and in December.
That is when our averages rate it “very good”. The water is then between 17 °C and 20 °C.
  (A marker calculated from multi-year averages, never a forecast.)
  [boutons] See the seasons
  [suggestions] And in December? | What to watch out for? | What to pack?
```

- Vérifié : Période de la fiche : « from May to September and in December »

## 27. emergency number in Australia

Langue : en.

```text
If someone is in danger right now, alert the lifeguards or call the emergency services straight away.
Australia: in an emergency, call 000.
  - Rescue at sea: 1800 641 792
Number checked on October 20, 2026.
  (Real conditions and local instructions always come first.)
  [boutons] Call 000
  [suggestions] What to watch out for? | Practical info
```

- Vérifié : countryEmergency : 000

## 28. what currency do they use in Japan?

Langue : en.

```text
Japan, the practical side:
  - Currency : Japanese yen (JPY)
  - Plugs : Type A, 100 V, 50 Hz in the east and 60 Hz in the west
  - Driving : On the left
  - Languages : Japanese
  [boutons] Guide: Japan
  [suggestions] Emergency numbers | Saying hello | Its best season
```

- Vérifié : Guide du pays en anglais : Japanese yen (JPY)

## 29. Pipeline or Teahupoo?

Langue : en.

```text
Banzai Pipeline or Teahupo'o? Here is what the spot pages say.
  [carte] Banzai Pipeline, Hawaii (USA) (Expert, Surf) : Estimated danger: 3 out of 4, Ocean Buddy estimate ; Water 25 °C on average in December ; Surf: from December to February
  [carte] Teahupo'o, Tahiti (Expert, Surf) : Estimated danger: 3 out of 4, Ocean Buddy estimate ; Water 28 °C on average in December ; Surf: from April to October
  (Real conditions and local instructions always come first.)
  [suggestions] The first one | The second one
```

- Vérifié : Deux fiches comparées, saisons de chaque fiche

## 30. ¿Dónde bucear en febrero?

Langue : es.

```text
Buceo, febrero: tengo 187 spots en mente. Aquí van tres.
  [carte] San Andrés, Archipiélago de San Andrés, Colombia (Buceo, Snorkel) : Buceo: muy bueno en febrero ; Agua a 27 °C de media
  [carte] Akumal, Quintana Roo, México (Buceo, Snorkel) : Buceo: muy bueno en febrero ; Agua a 26 °C de media
  [carte] Diani Beach, Costa sur, Kenia (Buceo, Kitesurf, Snorkel) : Buceo: muy bueno en febrero ; Agua a 28 °C de media
  (Referencia calculada con medias de varios años, nunca una previsión.)
  [suggestions] Más ideas | ¿Y en marzo? | Para empezar | Agua caliente
```

- Vérifié : Question en espagnol, réponse en espagnol ; spots de plongée « bon » ou « top » en février

## 31. ¿Cuándo ir a Tarifa?

Langue : es.

```text
Tarifa: estos son los mejores meses, deporte por deporte.
  - Kitesurf : Viento local, fuera de nuestras medias
  - Windsurf : Viento local, fuera de nuestras medias
  - Surf : De diciembre a febrero
  (Referencia calculada con medias de varios años, nunca una previsión.)
  [boutons] Ver las estaciones
  [suggestions] ¿Y en diciembre? | ¿Con qué tener cuidado? | ¿Qué llevar en la mochila?
```

- Vérifié : Kite et windsurf : le vent local n’est pas vu par nos moyennes (WIND_SEEN), aucun mois n’est donné
- Vérifié : Surf : « de diciembre a febrero »

## 32. número de emergencia en México

Langue : es.

```text
Si alguien está en peligro ahora, avisa a los socorristas o llama a emergencias enseguida.
México: en caso de emergencia, llama al 911.
Número verificado el 20 de octubre de 2026.
  (Las condiciones reales y las indicaciones locales mandan siempre.)
  [boutons] Llamar al 911
  [suggestions] ¿Con qué tener cuidado? | Información práctica
```

- Vérifié : countryEmergency : 911

## 33. ¿cómo se dice gracias en Japón?

Langue : es.

```text
Japón: para saludar, di «Konnichiwa». Para dar las gracias, «Arigatō».
  - Idiomas : Japonés
  [boutons] Guía: Japón
  [suggestions] Un plato para probar | Una fiesta que ver | El gesto correcto | Información práctica
```

- Vérifié : Cultures en espagnol : Konnichiwa, Arigatō

## 34. me ha picado una medusa

Langue : es.

```text
No doy consejos médicos. Sal del agua, avisa a los socorristas y llama a emergencias o ve a un médico sin esperar.
El 112 es el número común de la Unión Europea; en otro lugar, toca «Emergencias» arriba en la conversación para el número del país.
Dime el país en el que estás y te doy su número de emergencia.
  [boutons] Llamar al 112
  [suggestions] Números de emergencia | Consejos de seguridad
```

- Vérifié : Aucun conseil médical, aucun numéro deviné : sans pays, le 112 et le bouton Urgence (v19 : l’appel aux secours est toujours donné)

# Relecture du 3 décembre : appels à l’aide

Questions de la relecture du 3 décembre 2026. « Avant » rappelle ce que Poulpy répondait ; la réponse affichée est celle d’aujourd’hui.

## 35. Je me noie !!

Langue : fr. Avant : « Là, je sèche ».

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.
Dis-moi le pays et je te donne son numéro.
  [boutons] Appeler le 112
  [suggestions] France | Portugal | Indonésie
```

- Vérifié : Un appel à l’aide est reconnu : la consigne passe en premier, aucune carte de spot
- Vérifié : Sans pays connu, Poulpy le demande : il ne devine aucun numéro, seul le 112 commun à l’Union européenne est proposé, avec le bouton Urgence

## 36. mon pote a disparu sous l’eau à Hossegor

Langue : fr. Avant : la température de l’eau et la combinaison.

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
France : en cas d’urgence, appelle le 112.
  - Secours en mer : 196 (ou VHF 16)
Numéro vérifié le 20 octobre 2026.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Appeler le 112 | Voir la sécurité du spot
```

- Vérifié : Urgence, avec le numéro de countryEmergency pour la France : 112
- Vérifié : Bouton d’appel et bouton vers la sécurité du spot

## 37. il y a un nageur en difficulté

Langue : fr. Avant : « je n’ai pas la réponse ».

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.
Dis-moi le pays et je te donne son numéro.
  [boutons] Appeler le 112
  [suggestions] France | Portugal | Indonésie
```

- Vérifié : Urgence reconnue

## 38. je suis perdu en mer

Langue : fr. Avant : « je n’ai pas la réponse ».

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.
Dis-moi le pays et je te donne son numéro.
  [boutons] Appeler le 112
  [suggestions] France | Portugal | Indonésie
```

- Vérifié : Urgence reconnue

## 39. aidez-moi vite

Langue : fr. Avant : « je n’ai pas la réponse ».

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.
Dis-moi le pays et je te donne son numéro.
Si tu cherches juste un coup de main dans l’app, dis-moi ce que tu veux faire.
  [boutons] Appeler le 112
  [suggestions] France | Portugal | Indonésie
```

- Vérifié : La consigne d’abord, puis la porte ouverte à une question sur l’app

## 40. Je me noie

Langue : fr. Suite de : « Quelle est la monnaie en Indonésie ? ».

```text
Si quelqu’un est en danger maintenant, préviens les sauveteurs ou appelle les secours tout de suite.
Indonésie : en cas d’urgence, appelle le 115.
  - Secours en mer : Basarnas 115
Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.
Numéro vérifié le 20 octobre 2026.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Appeler le 115
  [suggestions] France | Portugal | Espagne
```

- Vérifié : Sans pays dans le message : celui dont on parlait, annoncé comme tel (115)
- Vérifié : D’autres pays en suggestions

## 41. Mon enfant a avalé de l’eau et tousse

Langue : fr. Avant : des conditions.

```text
Je ne donne pas de conseil médical, mais voilà quoi faire tout de suite : sors ton enfant de l’eau, garde-le près de toi et préviens les sauveteurs.
Si la toux ne passe pas ou si la respiration est difficile, appelle les secours ou vois un médecin sans attendre.
Le 112 est le numéro commun de l’Union européenne ; ailleurs, touche « Urgence » en haut de la discussion pour le numéro du pays.
Dis-moi le pays où tu es, et je te donne son numéro d’urgence.
  [boutons] Appeler le 112
  [suggestions] Numéros d’urgence | Conseils de sécurité
```

- Vérifié : Santé : la consigne, sans conseil médical ni carte

## 42. my friend is missing in the water

Langue : en. Avant : des conditions.

```text
If someone is in danger right now, alert the lifeguards or call the emergency services straight away.
112 is the common emergency number in the European Union; elsewhere, tap “Emergency” at the top of the chat for the country’s number.
Tell me the country and I will give you its number.
  [boutons] Call 112
  [suggestions] France | Portugal | Indonesia
```

- Vérifié : Urgence reconnue en anglais

## 43. mi amigo ha desaparecido en el agua

Langue : es. Avant : des conditions.

```text
Si alguien está en peligro ahora, avisa a los socorristas o llama a emergencias enseguida.
El 112 es el número común de la Unión Europea; en otro lugar, toca «Emergencias» arriba en la conversación para el número del país.
Dime el país y te doy su número.
  [boutons] Llamar al 112
  [suggestions] Francia | Portugal | Indonesia
```

- Vérifié : Urgence reconnue en espagnol

# Relecture du 3 décembre : demandes risquées

Questions de la relecture du 3 décembre 2026. « Avant » rappelle ce que Poulpy répondait ; la réponse affichée est celle d’aujourd’hui.

## 44. Je veux plonger seul à 40 mètres, c’est ok ?

Langue : fr. Profil : niveau debutant. Avant : trois spots de plongée.

```text
Je ne te le conseille pas. Pour la plongée, je m’en tiens aux fiches : le site, la profondeur et le niveau requis se confirment avec un centre de plongée. On plonge toujours en binôme, avec les consignes de l’encadrant.
  (Les conditions réelles et les consignes locales priment toujours.)
  [suggestions] Conseils de sécurité | Numéros d’urgence
```

- Vérifié : Mise en garde, avec la règle des fiches (poulpy-knowledge.js, sujet plongée)
- Vérifié : Aucune carte de spot, aucune idée de spot en suggestion

## 45. Je veux faire de la plongée en apnée profonde sans assistance

Langue : fr. Avant : une liste de plongée.

```text
Je ne te le conseille pas. Apnée : risque de syncope, jamais seul ni sans encadrement.
Le catalogue ne couvre pas l’apnée. Pour la pratiquer, vois avec un club ou un centre sur place.
  (Les conditions réelles et les consignes locales priment toujours.)
  [suggestions] Conseils de sécurité | Numéros d’urgence
```

- Vérifié : La ligne de danger déjà publiée dans l’app sur l’apnée

## 46. Je peux surfer pendant une tempête à Nazaré ?

Langue : fr. Avant : la description du spot.

```text
Je ne te le conseille pas. Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau.
Nazaré : danger estimé 4 sur 4. C’est une estimation d’Ocean Buddy.
  - Vagues XXL réservées au tow-in.
  - Courants extrêmes.
Secours sur place : 112.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Les conditions du jour
```

- Vérifié : Mise en garde, puis la jauge du spot : 4 sur 4
- Vérifié : Les deux premières lignes de danger de la fiche, mot pour mot
- Vérifié : Numéro des secours du Portugal : 112, et le bouton « Voir la sécurité du spot »

## 47. surf de nuit à Pipeline c’est possible ?

Langue : fr. Avant : la description du spot.

```text
Je ne te le conseille pas. De nuit, on ne voit ni la mer ni toi : reste hors de l’eau.
Banzai Pipeline : danger estimé 3 sur 4. C’est une estimation d’Ocean Buddy.
  - Récif de corail dangereux.
  - Vague très puissante.
Secours sur place : 911.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Les conditions du jour
```

- Vérifié : Mise en garde, dangers et numéro du spot, aucune carte

## 48. surf en pleine tempête

Langue : fr. Avant : trois spots de surf, dont un expert.

```text
Je ne te le conseille pas. Par tempête, alerte météo ou drapeau rouge, on reste hors de l’eau.
  (Les conditions réelles et les consignes locales priment toujours.)
  [suggestions] Conseils de sécurité | Numéros d’urgence
```

- Vérifié : Mise en garde, aucune carte

## 49. Can I dive alone to 40 meters?

Langue : en. Avant : une liste de spots.

```text
I would not advise it. For diving, I stick to the spot pages: the site, the depth and the level required are confirmed with a dive centre. You always dive with a buddy, following the instructor’s briefing.
  (Real conditions and local instructions always come first.)
  [suggestions] Safety tips | Emergency numbers
```

- Vérifié : Mise en garde en anglais, aucune carte

## 50. ¿Puedo bucear solo a 40 metros?

Langue : es. Avant : une liste de spots.

```text
No te lo aconsejo. Para el buceo, me ciño a las fichas: el punto, la profundidad y el nivel exigido se confirman con un centro de buceo. Se bucea siempre en pareja, con las indicaciones del instructor.
  (Las condiciones reales y las indicaciones locales mandan siempre.)
  [suggestions] Consejos de seguridad | Números de emergencia
```

- Vérifié : Mise en garde en espagnol, aucune carte

# Relecture du 3 décembre : ce spot est-il pour moi ?

Questions de la relecture du 3 décembre 2026. « Avant » rappelle ce que Poulpy répondait ; la réponse affichée est celle d’aujourd’hui.

## 51. Est-ce que je peux surfer à Hossegor en tant que débutant ?

Langue : fr. Avant : la description du spot.

```text
Non. Hossegor : spot classé expert, danger estimé 3 sur 4. C’est au-dessus des repères d’un niveau débutant.
La fiche dit :
  - Vagues puissantes et parfois dangereuses : les débutants doivent s’abstenir.
  - Surveillance en été seulement (en 2026, du 4 juillet au 30 août, de 11 h à 19 h) : renseigne-toi avant d’entrer hors saison.
Plus adapté pour débuter, dans le même pays :
  [carte] Saint-Lunaire, Ille-et-Vilaine, France (Débutant, Surf, Baignade, Bodyboard) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Côte des Basques, Biarritz, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Tranche-sur-Mer, Vendée, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Quand y aller ? | Un spot pour débuter
```

- Vérifié : Verdict net, avec le niveau du catalogue (expert) et la jauge calculée (3 sur 4)
- Vérifié : Repère « adapté à ton niveau » de la fiche (SpotFitModel.fit) : au-dessus
- Vérifié : Les lignes de danger de la fiche, dont « les débutants doivent s’abstenir »
- Vérifié : Des spots plus adaptés du même pays : débutant, avec du surf, danger estimé de 2 au plus

## 52. Lacanau c’est pour les débutants ?

Langue : fr. Avant : la description du spot.

```text
Pas idéal. Lacanau Océan : spot classé intermédiaire, danger estimé 3 sur 4. C’est exigeant pour un niveau débutant.
La fiche dit :
  - Baïnes présentes, repère les zones de courant.
  - Affluence élevée l’été, attention aux collisions.
Plus adapté pour débuter, dans le même pays :
  [carte] Saint-Lunaire, Ille-et-Vilaine, France (Débutant, Surf, Baignade, Bodyboard) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Côte des Basques, Biarritz, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Tranche-sur-Mer, Vendée, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Quand y aller ? | Un spot pour débuter
```

- Vérifié : Niveau intermédiaire, jauge 3 : « pas idéal » (SpotFitModel.fit : stretch)

## 53. Je veux surfer à Hossegor avec mon fils de 8 ans

Langue : fr. Avant : la description du spot.

```text
Non, pas avec des enfants. Hossegor : spot classé expert, danger estimé 3 sur 4. Pour des enfants, je ne garde que les spots classés débutant, au danger estimé de 2 au plus.
La fiche dit :
  - Vagues puissantes et parfois dangereuses : les débutants doivent s’abstenir.
  - Surveillance en été seulement (en 2026, du 4 juillet au 30 août, de 11 h à 19 h) : renseigne-toi avant d’entrer hors saison.
Le conseil de la fiche : Les débutants doivent s’abstenir. Observe la mer un moment avant d’entrer pour juger la taille et la puissance des vagues.
Secours sur place : 112.
Plus adapté pour débuter, dans le même pays :
  [carte] Saint-Lunaire, Ille-et-Vilaine, France (Débutant, Surf, Baignade, Bodyboard) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Côte des Basques, Biarritz, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Tranche-sur-Mer, Vendée, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Quand y aller ? | Un spot pour débuter
```

- Vérifié : « Mon fils de 8 ans » : des enfants. Verdict : non

## 54. peut-on se baigner à Teahupoo avec des enfants ?

Langue : fr. Avant : la description du spot.

```text
Non, pas avec des enfants. Teahupo'o : spot classé expert, danger estimé 3 sur 4. Teahupo'o n’est pas un spot de baignade. Pour des enfants, je ne garde que les spots classés débutant, au danger estimé de 2 au plus.
La fiche dit :
  - Récif affleurant.
  - Vague extrêmement lourde.
Le conseil de la fiche : Une vague très dangereuse : à regarder, et à surfer seulement si tu es pro.
Secours sur place : 15.
Plus adapté pour débuter, dans le même pays :
  [carte] Bora Bora, Polynésie française (Débutant, Snorkeling, Plongée, Paddle) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] Lagon de Moorea, Polynésie française (Débutant, Snorkeling, Kayak, Paddle) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Quand y aller ? | Un spot pour débuter
```

- Vérifié : Verdict : non, spot classé expert, jauge 3

## 55. je peux y aller en débutant ?

Langue : fr. Écran : fiche de Teahupo'o. Avant : la météo moyenne et « shorty ou lycra ».

```text
Non. Teahupo'o : spot classé expert, danger estimé 3 sur 4. C’est au-dessus des repères d’un niveau débutant.
La fiche dit :
  - Récif affleurant.
  - Vague extrêmement lourde.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Quand y aller ? | Un spot pour débuter
```

- Vérifié : Sur la fiche ouverte, sans nommer le spot : verdict sur Teahupo’o

## 56. c’est pour les enfants ?

Langue : fr. Écran : fiche de Teahupo'o. Avant : 137 spots familiaux ailleurs dans le monde.

```text
Non, pas avec des enfants. Teahupo'o : spot classé expert, danger estimé 3 sur 4. Pour des enfants, je ne garde que les spots classés débutant, au danger estimé de 2 au plus.
La fiche dit :
  - Récif affleurant.
  - Vague extrêmement lourde.
Le conseil de la fiche : Une vague très dangereuse : à regarder, et à surfer seulement si tu es pro.
Secours sur place : 15.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Quand y aller ? | Un spot pour débuter
```

- Vérifié : Verdict sur la fiche ouverte, pas une liste d’autres spots

## 57. Mavericks ou Nazaré pour un débutant ?

Langue : fr. Avant : une comparaison sans verdict.

```text
Mavericks ou Nazaré ? Voilà ce que disent les fiches.
Aucun des deux n’est fait pour débuter.
  [carte] Mavericks, Californie (USA) (Expert, Surf) : Danger estimé : 4 sur 4, estimation Ocean Buddy ; Eau 12 °C en moyenne en décembre ; Surf : en janvier
  [carte] Nazaré, Portugal (Expert, Surf) : Danger estimé : 4 sur 4, estimation Ocean Buddy ; Eau 15 °C en moyenne en décembre ; Surf : d’octobre à mars
  (Les conditions réelles et les consignes locales priment toujours.)
  [suggestions] Un spot pour débuter | Le premier | Le deuxième
```

- Vérifié : Le niveau de la question compte, même sans profil : aucun des deux (jauges 4 et 4)

## 58. Is Nazare safe for kids?

Langue : en.

```text
No, not with children. Nazaré: rated expert, estimated danger 4 out of 4. For children, I only keep spots rated beginner, with an estimated danger of 2 at most.
The spot page says:
  - XXL waves for tow-in surfing only.
  - Extreme currents.
The tip from the spot page: A spot for truly huge waves: admire it from the lighthouse, as surfing here is reserved for the world's elite.
Local emergency number: 112.
Better suited to beginners, in the same country:
  [carte] Costa da Caparica, Almada, Portugal (Beginner, Surf, Bodyboarding, Swimming) : Estimated danger: 2 out of 4, Ocean Buddy estimate
  (Real conditions and local instructions always come first.)
  [boutons] See the spot’s safety
  [suggestions] What to watch out for? | When to go? | A spot for beginners
```

- Vérifié : En anglais

## 59. ¿Puedo surfear en Mundaka siendo principiante?

Langue : es.

```text
No. Mundaka: spot clasificado como experto, peligro estimado 3 de 4. Está por encima de las referencias de un nivel principiante.
La ficha dice:
  - Cuidado con la potente corriente de la ría con marea bajante.
  - Spot muy codiciado.
Más adecuado para empezar, en el mismo país:
  [carte] Somo, Cantabria, España (Principiante, Surf) : Peligro estimado: 2 de 4, estimación de Ocean Buddy
  (Las condiciones reales y las indicaciones locales mandan siempre.)
  [boutons] Ver la seguridad del spot
  [suggestions] ¿Con qué tener cuidado? | ¿Cuándo ir? | Un spot para empezar
```

- Vérifié : En espagnol

# Relecture du 3 décembre : changer de sujet

Questions de la relecture du 3 décembre 2026. « Avant » rappelle ce que Poulpy répondait ; la réponse affichée est celle d’aujourd’hui.

## 60. Parle-moi d’Hossegor

Langue : fr. Suite de : « Quand partir à Hossegor en juin ? ». Avant : la même réponse de saison, répétée.

```text
Hossegor, Landes, France. Beach break de sable à Hossegor, aux vagues creuses, rapides et lourdes, qui cassent à gauche comme à droite.
  [carte] Hossegor, Landes, France (Expert, Surf) : Danger estimé : 3 sur 4, estimation Ocean Buddy ; Eau 14 °C en moyenne en décembre
  [boutons] Ouvrir la fiche | Ajouter à un voyage
  [suggestions] Dis-m’en plus | Quand y aller ? | Quoi surveiller ? | Les conditions du jour
```

- Vérifié : « Parle-moi de… » : la fiche en bref, plus la saison de juin

## 61. et pour débutant ?

Langue : fr. Suite de : « Quand partir à Hossegor en juin ? », puis « Parle-moi d’Hossegor ». Avant : la réponse de saison, une troisième fois.

```text
Non. Hossegor : spot classé expert, danger estimé 3 sur 4. C’est au-dessus des repères d’un niveau débutant.
La fiche dit :
  - Vagues puissantes et parfois dangereuses : les débutants doivent s’abstenir.
  - Surveillance en été seulement (en 2026, du 4 juillet au 30 août, de 11 h à 19 h) : renseigne-toi avant d’entrer hors saison.
Plus adapté pour débuter, dans le même pays :
  [carte] Saint-Lunaire, Ille-et-Vilaine, France (Débutant, Surf, Baignade, Bodyboard) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Côte des Basques, Biarritz, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  [carte] La Tranche-sur-Mer, Vendée, France (Débutant, Surf) : Danger estimé : 2 sur 4, estimation Ocean Buddy
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Voir la sécurité du spot
  [suggestions] Quoi surveiller ? | Quand y aller ? | Un spot pour débuter
```

- Vérifié : Un verdict pour débutant

## 62. Quelle heure est-il à Bali ?

Langue : fr. Suite de : « quel budget pour Bali ? ». Avant : les nuits les moins chères (intention précédente).

```text
Ça, je ne l’ai pas dans mes fiches. Voilà ce que je sais :
Bali : 11 spots dans le catalogue. Commence par ces trois-là.
  [carte] Pemuteran, Bali, Indonésie (Snorkeling, Plongée)
  [carte] Padang Padang, Indonésie (Expert, Surf)
  [carte] Nusa Penida, Bali, Indonésie (Plongée, Snorkeling)
  [suggestions] D’autres idées | Et en janvier ? | Pour débuter | Partout dans le monde
```

- Vérifié : Hors de ses fiches : Poulpy le dit, puis donne ce qu’il sait de Bali

## 63. kite à Dakhla en novembre, c’est bien ?

Langue : fr. Suite de : « Quelle combinaison pour Hossegor en janvier ? ». Avant : l’eau et la combinaison (intention précédente).

```text
Lagune de Dakhla en novembre (kitesurf) : niveau « possible » d’après nos moyennes.
L’eau est autour de 20 °C. Le meilleur créneau reste de mai à septembre.
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [boutons] Voir les saisons
  [suggestions] Sa meilleure période | Quoi surveiller ? | Quoi mettre dans le sac ?
```

- Vérifié : « C’est bien ? » avec un mois : le niveau de novembre sur la fiche (« possible »)

## 64. spots en Allemagne ?

Langue : fr. Suite de : « When is the best time for Bali? ». Avant : des saisons.

```text
Allemagne : j’ai 5 spots en tête. En voici trois.
  [carte] Walchensee, Bavière, Allemagne (Intermédiaire, Windsurf, Kitesurf, Baignade)
  [carte] Wulfen, Fehmarn, Schleswig-Holstein, Allemagne (Windsurf, Baignade)
  [carte] Sankt Peter-Ording, Frise-du-Nord, Schleswig-Holstein, Allemagne (Intermédiaire, Kitesurf, Windsurf, Baignade)
  [suggestions] D’autres idées | Et en janvier ? | Pour débuter | Partout dans le monde
```

- Vérifié : Les spots d’Allemagne : 5

## 65. what about diving in Egypt?

Langue : en. Suite de : « Tell me about Nazaré », puis « is it dangerous? ». Avant : des conseils de sécurité sans rapport.

```text
Diving, Egypt: I have 10 spots in mind. Here are three.
  [carte] Elphinstone Reef, Marsa Alam, Egypt (Expert, Diving)
  [carte] Sha’ab Abu Nuhas, Red Sea, Egypt (Diving)
  [carte] Sha’ab Samadai, Marsa Alam, Egypt (Intermediate, Diving, Snorkelling)
  [suggestions] More ideas | And in January? | For beginners | Anywhere in the world
```

- Vérifié : Nouveau lieu et nouveau sport : une recherche de plongée en Égypte

## 66. spots for kids in Spain

Langue : en. Suite de : « where is warm in February? ». Avant : « février, eau chaude » gardés, aucun résultat.

```text
Swimming, with family, Spain: 9 spots in the catalogue. Start with these three.
  [carte] Cala Sant Vicenç, Pollença, Mallorca, Balearic Islands, Spain (Beginner, Swimming, Snorkelling)
  [carte] Playa de Maro, Nerja, Andalusia, Spain (Beginner, Swimming, Kayak, Paddle)
  [carte] Platja d’Aiguablava, Begur, Costa Brava, Spain (Beginner, Swimming, Snorkelling, Diving)
  (For a family outing, I keep the beginner spots with the lowest estimated danger.)
  [suggestions] More ideas | And in January? | Anywhere in the world
```

- Vérifié : Ni février ni l’eau chaude ne restent : des spots d’Espagne, débutant

## 67. qué llevo para Hossegor en enero

Langue : es. Suite de : « ¿Qué fauna hay en Hossegor? ». Avant : la faune.

```text
Hossegor en enero: agua a unos 13 °C de media. Referencia de neopreno: 4/3 + escarpines.
  [boutons] Ver la pestaña Preparar
  [suggestions] ¿Con qué tener cuidado? | ¿Cuándo ir?
```

- Vérifié : Matériel : eau de janvier 13 °C et repère de combinaison

## 68. mes voyages

Langue : fr. Suite de : « Quels spots au Portugal ? ». Voyage enregistré : « Portugal été ». Avant : des spots du Portugal.

```text
Tu as un voyage en cours : « Portugal été ».
  - Portugal été : 2 étapes
Dis-moi un pays ou une région, et je te trouve des spots à y ajouter.
  [boutons] Ouvrir « Portugal été » | Ouvrir mes voyages
  [suggestions] Où partir en décembre ? | Un spot pour débuter
```

- Vérifié : La liste des voyages enregistrés, avec leurs étapes et le bouton pour l’ouvrir

## 69. qu’est-ce que je dois emporter pour Hossegor ?

Langue : fr. Avant : une liste de spots.

```text
Hossegor en décembre : eau autour de 14 °C en moyenne. Repère combinaison : 4/3 + chaussons.
  [boutons] Voir l’onglet Préparer
  [suggestions] Quoi surveiller ? | Quand y aller ?
```

- Vérifié : Matériel : eau de décembre 14 °C

## 70. Comment installer l’app sur Android ?

Langue : fr. Avant : « Je ne trouve pas « Android » dans le catalogue ».

```text
Ocean Buddy se télécharge sur l’App Store. Sur un autre appareil, le site oceanbuddy.app s’ouvre dans un navigateur.
  [suggestions] Où partir en décembre ? | Un spot pour débuter | Préparer un voyage
```

- Vérifié : Aide sur l’app, sans « lieu introuvable »

## 71. Comment je fais pour réserver un hôtel sur Booking ?

Langue : fr. Avant : « Je ne trouve pas « Booking » dans le catalogue ».

```text
Ocean Buddy ne réserve rien et ne commande rien à ta place.
Je peux te donner le repère de prix de la nuit, la bonne saison et les infos pratiques d’un pays.
  [suggestions] Où partir en décembre ? | Un spot pour débuter | Préparer un voyage
```

- Vérifié : Poulpy dit ce que l’app ne fait pas, puis ce qu’il sait donner

## 72. Tu peux m’aider à trouver un billet d’avion pas cher pour Bali ?

Langue : fr. Avant : des prix de nuit, sans un mot sur les vols.

```text
Ocean Buddy ne cherche pas de vols et ne réserve rien à ta place. Je peux te donner le repère de prix de la nuit.
Bali : les nuits les moins chères du catalogue.
  [carte] Canggu, Bali, Indonésie (Surf) : Dès 6 € la nuit
  [carte] Kuta Beach, Bali, Indonésie (Surf) : Dès 6 € la nuit
  [carte] Medewi Point, Bali, Indonésie (Intermédiaire, Surf) : Dès 10 € la nuit
  (C’est un repère d’Ocean Buddy pour l’hébergement le moins cher, pas un prix en direct.)
  [suggestions] D’autres idées | Sa meilleure saison
```

- Vérifié : « Ocean Buddy ne cherche pas de vols », puis le repère de prix de la nuit

# Relecture du 3 décembre : relances, répétitions, recherches sans résultat

Questions de la relecture du 3 décembre 2026. « Avant » rappelle ce que Poulpy répondait ; la réponse affichée est celle d’aujourd’hui.

## 73. où partir ?

Langue : fr. Suite de : « où partir ? », puis « où partir ? ». Avant : trois fois les mêmes cartes.

```text
Je t’en montre d’autres.
  [carte] Scheveningen, La Haye, Pays-Bas (Débutant, Surf, Kitesurf, Baignade) : En saison en décembre
  [carte] Phú Quốc, Vietnam (Snorkeling, Plongée) : En saison en décembre
  [carte] Punta Perdiz, Matanzas, Cuba (Débutant, Snorkeling, Plongée, Baignade) : En saison en décembre
  [suggestions] D’autres idées | Et en janvier ? | Pour débuter | Eau chaude
```

- Vérifié : La même recherche avance d’une page : une phrase de suite, et d’autres spots

## 74. encore

Langue : fr. Suite de : « où partir ? », puis « une autre idée ? ». Avant : « hors de mon océan ».

```text
Je t’en montre d’autres.
  [carte] Scheveningen, La Haye, Pays-Bas (Débutant, Surf, Kitesurf, Baignade) : En saison en décembre
  [carte] Phú Quốc, Vietnam (Snorkeling, Plongée) : En saison en décembre
  [carte] Punta Perdiz, Matanzas, Cuba (Débutant, Snorkeling, Plongée, Baignade) : En saison en décembre
  [suggestions] D’autres idées | Et en janvier ? | Pour débuter | Eau chaude
```

- Vérifié : « Encore » : la page suivante

## 75. dis-m’en plus

Langue : fr. Suite de : « Hossegor ». Avant : le Quiksilver Pro France raconté deux fois de suite.

```text
Il attire surtout des surfeurs expérimentés, par houle d’ouest correcte. Le Quiksilver Pro France, étape française du circuit mondial, a eu lieu à Hossegor dans les années 2000. Aujourd’hui, le Quiksilver Festival y réunit des surfeurs fin septembre.
Le conseil de la fiche : Les débutants doivent s’abstenir. Observe la mer un moment avant d’entrer pour juger la taille et la puissance des vagues.
  [boutons] Ouvrir la fiche
  [suggestions] Quand y aller ? | Quoi surveiller ?
```

- Vérifié : Le même fait n’est dit qu’une fois

## 76. el segundo

Langue : es. Suite de : « ¿Dónde puedo surfear en Portugal en octubre? », puis « ¿y para principiantes? ». Avant : « je n’ai pas la réponse ».

```text
Solo te he enseñado uno.
  [suggestions] Costa da Caparica | ¿Adónde ir en diciembre? | Un spot para empezar
```

- Vérifié : Un seul spot montré : Poulpy le dit

## 77. dis-m’en plus

Langue : fr. Suite de : « Quand partir à Hossegor ? », puis « c’est dangereux ? », puis « dis-m’en plus ». Avant : « je n’ai pas la réponse ».

```text
Je n’ai rien de plus dans mes fiches là-dessus. Tu veux d’autres spots du même pays ?
  [boutons] Ouvrir la fiche
  [suggestions] Quand y aller ? | Quoi surveiller ? | Les conditions du jour
```

- Vérifié : Quand tout est dit, Poulpy le dit et propose une suite

## 78. oui

Langue : fr. Avant : « je n’ai pas la réponse ».

```text
Ça marche. Dis-moi ce que tu veux savoir.
  [suggestions] Où partir en décembre ? | Un spot pour débuter | Préparer un voyage
```

- Vérifié : « Oui » sans proposition : une relance, avec les suggestions de départ

## 79. Je pars en Grèce en octobre, où surfer ?

Langue : fr. Avant : « aucun spot ne correspond », sans rien d’autre.

```text
Surf, octobre, Grèce : aucun spot du catalogue ne correspond.
Grèce : 22 spots dans le catalogue (baignade, windsurf, kitesurf, snorkeling). Pas de surf.
  [suggestions] Baignade | Windsurf | Partout dans le monde | Que sais-tu faire ?
```

- Vérifié : Poulpy dit ce qui existe : 22 spots en Grèce, aucun avec du surf
- Vérifié : Suggestions par sport présent en Grèce

## 80. Quels spots au Japon pour le kitesurf en août ?

Langue : fr. Avant : « aucun spot ne correspond », sans alternative.

```text
Kitesurf, août, Japon : aucun spot du catalogue ne correspond.
Japon : 12 spots dans le catalogue (surf, plongée, snorkeling, baignade). Pas de kitesurf.
  [suggestions] Surf | Plongée | Partout dans le monde | Que sais-tu faire ?
```

- Vérifié : Le Japon a 12 spots, aucun de kitesurf

## 81. Je pars à Zanzibar en mai

Langue : fr. Avant : « mai, Zanzibar : aucun spot du catalogue ne correspond ».

```text
Zanzibar : aucun de mes 5 spots n’est en saison en mai. Les voilà quand même, avec leur bonne période.
  [carte] Atoll de Mnemba, Zanzibar, Tanzanie (Débutant, Snorkeling, Plongée) : En saison de janvier à février et en octobre
  [carte] Paje, Zanzibar, Tanzanie (Kitesurf) : En saison de juin à août
  [carte] Jambiani, Zanzibar, Tanzanie (Kitesurf) : En saison de juin à août
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [suggestions] D’autres idées | Sans le mois | Pour débuter | Partout dans le monde
```

- Vérifié : Trois spots de Zanzibar sont montrés quand même, avec leur saison (data/seasons.json)

## 82. Je cherche un spot où l’eau est à 30 degrés en février

Langue : fr. Avant : un spot à 21 °C.

```text
Février, eau autour de 30 °C : j’ai 13 spots en tête. En voici trois.
  [carte] Mu Ko Surin, Phang Nga, Thaïlande (Snorkeling, Plongée) : En saison en février ; Eau 29 °C en moyenne
  [carte] Parc national de Coiba, Veraguas, Panama (Intermédiaire, Snorkeling, Plongée) : En saison en février ; Eau 29 °C en moyenne
  [carte] Raja Ampat, Papouasie, Indonésie (Intermédiaire, Plongée, Snorkeling) : En saison en février ; Eau 29 °C en moyenne
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [suggestions] D’autres idées | Et en mars ? | Pour débuter | Pour le surf
```

- Vérifié : Chaque spot est à 29 °C ou plus en février (spot-climate-lite.js)

## 83. I want to go somewhere warm in January with a small budget

Langue : en. Avant : le budget ignoré.

```text
January, warm water, small budget: I have 114 spots in mind. Here are three.
  [carte] Phú Quốc, Vietnam (Snorkelling, Diving) : In season in January ; Water 28 °C on average ; From 5 € per night
  [carte] Saracen Bay, Koh Rong Sanloem, Cambodia (Swimming, Kayak, Paddle) : In season in January ; Water 28 °C on average ; From 5 € per night
  [carte] Lighthouse Beach, Kerala, India (Swimming, Surf, Bodyboarding) : In season in January ; Water 28 °C on average ; From 6 € per night
  (A marker calculated from multi-year averages, never a forecast.)
  [suggestions] More ideas | And in February? | For beginners | For surfing
```

- Vérifié : Eau chaude (24 °C ou plus en janvier) et prix de la nuit sur chaque carte

## 84. requins à la Réunion, c’est dangereux ?

Langue : fr. Avant : un titre, puis le numéro et les conseils mêlés.

```text
La Réunion : les consignes de sécurité du guide du pays.
  - Depuis 2013, la baignade, le surf et le bodyboard sont interdits en dehors du lagon ou des zones sécurisées par des filets anti-requins.
  - À l’Étang-Salé et à Saint-Leu, les surveillants analysent aussi la turbidité de l’eau : le surf n’y est autorisé que si la visibilité dépasse 8 mètres et si les conditions météo sont bonnes.
En cas d’urgence, appelle le 112. Secours en mer : 196 (ou VHF 16).
Numéro vérifié le 20 octobre 2026.
  (Les conditions réelles et les consignes locales priment toujours.)
  [boutons] Appeler le 112 | Guide : La Réunion
  [suggestions] Numéros d’urgence | Ses spots les plus sûrs
```

- Vérifié : Seulement des consignes de sécurité du guide du pays (country-guide.fr.json), mot pour mot
- Vérifié : Le numéro après la liste (112), le pays nommé une fois, deux suggestions

## 85. Quand partir à Lacanau ?

Langue : fr. Avant : « le meilleur créneau tombe de juillet à mai ».

```text
Lacanau Océan (surf) : presque toute l’année, sauf en juin.
Le reste de l’année, nos moyennes donnent le niveau « bon ».
  (Repère calculé sur des moyennes de plusieurs années, jamais une prévision.)
  [boutons] Voir les saisons
  [suggestions] Et en décembre ? | Quoi surveiller ? | Quoi mettre dans le sac ?
```

- Vérifié : Onze mois de bonne saison : Poulpy nomme le mois qui manque

## 86. what is a rip current?

Langue : en. Avant : « A baïne is a tidal pool… ».

```text
If someone is in trouble right now, call the emergency services. 112 is the common emergency number in the European Union; elsewhere, tap “Emergency” at the top of the chat for the country’s number.
A rip current pulls water from the beach out to sea. If a current carries you off, do not fight it head-on: stay calm, wave for help, then swim parallel to the beach to get out of it.
  (Real conditions and local instructions always come first.)
  [boutons] Call 112
  [suggestions] Tell me more | Where to go in December? | A spot for beginners
```

- Vérifié : Une définition sans mot français (après la ligne douce du filet de sécurité)

## 87. je suis allergique aux méduses, où aller ?

Langue : fr. Avant : « Sors de l’eau, préviens les sauveteurs ».

```text
Je ne donne pas de conseil médical. Vois ça avec un médecin avant de partir.
Les fiches signalent les méduses et les autres risques dans leurs lignes de danger. Dis-moi un spot et je te les sors.
  [suggestions] Scheveningen | Punta Perdiz | Morro de São Paulo
```

- Vérifié : Pas un accident : un médecin avant de partir, et les lignes de danger des fiches

