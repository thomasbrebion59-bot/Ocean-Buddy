# Guide des pays : six phrases de classement sans source reformulées (15 décembre 2026)

`data/country-guide.json` a été modifié directement : le dossier des fiches relues d’où `scripts/assemble-country-guide.cjs` l’assemble n’est pas sur ce poste.
Si ce dossier refait surface, reporter ces six phrases (fr, en, es) dans les fiches avant tout nouvel assemblage, sinon les anciennes reviendraient.
Aucune chaîne automatique n’appelle le script d’assemblage ; seul `tests/guide-pays.test.js` l’utilise, sur un dossier temporaire.
Les phrases qui nomment leur source (« selon… », « l’office du tourisme… », « classée par la PADI… ») ou parlent d’une période (« meilleure saison ») sont gardées.

## Canada (vent, récit)

- fr — avant : « Le vent prévisible les jours chauds et ensoleillés fait du Squamish Spit l'un des meilleurs spots de kiteboarding de l'ouest du Canada. »
  après : « Les jours chauds et ensoleillés, le vent est prévisible au Squamish Spit, où l'on pratique le kiteboarding. »
- en — avant : « Predictable wind on warm sunny days makes the Squamish Spit a top kiteboarding location in western Canada. »
  après : « On warm sunny days the wind is predictable at the Squamish Spit, where people kiteboard. »
- es — avant : « El viento previsible en los días cálidos y soleados hace del Squamish Spit uno de los mejores lugares de kiteboarding del oeste de Canadá. »
  après : « En los días cálidos y soleados, el viento es previsible en el Squamish Spit, donde se practica kiteboarding. »

## Équateur (surf, conseil 1)

- fr — avant : « Montañita est l'un des meilleurs spots : de janvier à mars, les vagues atteignent jusqu'à 2 mètres. »
  après : « À Montañita, de janvier à mars, les vagues atteignent jusqu'à 2 mètres. »
- en — avant : « Montañita is one of the better spots: from January to March, the waves reach up to 2 metres. »
  après : « At Montañita, from January to March, the waves reach up to 2 metres. »
- es — avant : « Montañita es uno de los mejores spots: de enero a marzo, las olas llegan a medir hasta 2 metros. »
  après : « En Montañita, de enero a marzo, las olas llegan a medir hasta 2 metros. »

## Sainte-Lucie (sous l’eau, récit)

- fr — avant : « le récif commence juste au large, ce qui en fait l'un des meilleurs spots de snorkeling de l'île. »
  après : « le récif commence juste au large. »
- en — avant : « the coral reef begins just offshore, making it one of the island's best spots for snorkelling. »
  après : « the coral reef begins just offshore. »
- es — avant : « el arrecife de coral empieza justo frente a la costa, lo que lo convierte en uno de los mejores lugares de snorkel de la isla. »
  après : « el arrecife de coral empieza justo frente a la costa. »

## Samoa (sous l’eau, récit)

- fr — avant : « La plupart des meilleurs spots de snorkeling de Samoa s'atteignent directement depuis une plage. »
  après : « Beaucoup de spots de snorkeling de Samoa s'atteignent directement depuis une plage. »
- en — avant : « Most of the best snorkelling spots in Samoa are reached straight off a beach. »
  après : « Many snorkelling spots in Samoa are reached straight off a beach. »
- es — avant : « La mayoría de los mejores lugares de snorkel de Samoa se alcanzan directamente desde una playa. »
  après : « Muchos lugares de snorkel de Samoa se alcanzan directamente desde una playa. »

## Îles Cook (vent, conseil 3)

- fr — avant : « transferts vers les meilleurs spots, et au lagon de Muri »
  après : « transferts vers les spots, et au lagon de Muri »
- en — avant : « transfers to the best spots, and at Muri Lagoon »
  après : « transfers to the spots, and at Muri Lagoon »
- es — avant : « traslados a los mejores spots, y en la laguna de Muri »
  après : « traslados a los spots, y en la laguna de Muri »

## Madagascar (surf, conseil 3)

- fr — avant : « Selon des sociétés de surf, certains des meilleurs spots, et des plus isolés, se trouvent sur des atolls »
  après : « Selon des sociétés de surf, des spots très isolés se trouvent sur des atolls »
- en — avant : « According to surf companies, some of the best and most remote surfing is found on atolls »
  après : « According to surf companies, some very remote surfing is found on atolls »
- es — avant : « Según empresas de surf, algunos de los mejores spots, y de los más remotos, están en atolones »
  après : « Según empresas de surf, hay spots muy remotos en atolones »
