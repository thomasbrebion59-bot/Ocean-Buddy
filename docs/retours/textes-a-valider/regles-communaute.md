# Brouillon : ajouts à `community-rules.html` (apports, propositions, décisions)

**Brouillon à relire par Thomas. Rien n'est publié.** `community-rules.html` n'a pas été modifié. Ce n'est pas un avis juridique : relire avec les textes officiels (DSA, CNIL) avant de publier.

Chaque phrase a été vérifiée dans le code au 14 déc. 2026 ; la source est indiquée entre crochets (à retirer avant publication).

## À faire d'abord : les ancres

Le serveur envoie dans chaque exposé des motifs un lien « Lire la règle » vers `https://oceanbuddy.app/community-rules.html#…` [`server/ob-api/src/motifs.js`, `REGLES` et `recours`]. La page actuelle n'a **aucune** de ces ancres : le lien ouvre la page en haut. Il faut des `id` sur les sections :

| Ancre | Section |
|---|---|
| `encourage` | Ce que nous attendons |
| `interdit` | Ce qui est refusé |
| `moderation` | Comment on modère |
| `recours` | Contester une décision |
| `suspension` | Restriction d'un compte |
| `badges` | Gardiens et membres fondateurs |
| `secrets` | Pépites et spots secrets |

## Section « Compléter une fiche » (nouvelle, après « Avant de publier »)

> Tu peux ajouter une information à la fiche d'un spot (accès, parking, dangers, meilleure période, matériel, sur place, niveau, autre) ou laisser un commentaire. Il te faut un compte et un profil public : tu acceptes ces règles et tu confirmes avoir 15 ans ou plus.
>
> **Rien n'est publié sans relecture.** Thomas relit chaque ajout. Tant qu'il ne l'a pas relu, personne d'autre que toi ne le voit. Une fois publié, il porte la date de sa vérification.
>
> **La fiche officielle ne change pas toute seule.** Ton ajout s'affiche à part, sous la fiche. Si une correction est juste, c'est l'équipe qui met la fiche à jour.
>
> **Ton nom.** Par défaut, ton ajout n'est pas signé. Tu peux choisir d'afficher ton pseudo.
>
> **Ce qui est refusé d'office** : les liens, les adresses e-mail, les numéros de téléphone, les « @quelqu'un », les coordonnées GPS et certains mots. Le texte fait de 3 à 500 caractères.
>
> On ne répond pas à un ajout et il n'y a pas de fil de discussion : tu peux seulement dire « Merci ».

[Sources : `APPORTS-CONTRAT.md` § 0 et § 2 ; `src/apports.js` ; filtre `422 texte_refuse` avec `raison` `lien`, `email`, `telephone`, `pseudo`, `coordonnees`, `mot`.]

## Section « Proposer un spot » (nouvelle)

> Il manque un spot ? Tu peux le proposer : nom, pays, activités, et si tu veux une région, ton niveau, une description et une position. La position n'est prise que si tu touches « Utiliser ma position », et elle est arrondie à une centaine de mètres.
>
> Ta proposition n'est jamais publiée telle quelle. Thomas la relit. Si elle est retenue, l'équipe s'en sert pour préparer une vraie fiche, à la main, avec ses propres sources. Tu vois l'état de ta proposition et la raison d'un refus dans « Mes propositions ».

[Sources : `PROPOSITIONS-CONTRAT.md` § 0 et § 2 ; `src/propositions.js`.]

## Section « Comment on modère » (ajouts)

> - Un ajout à une fiche qui n'a pas été relu après 30 jours est refusé ; tu le vois dans « Mes décisions ». Une proposition de spot sans réponse après 60 jours est refusée ; tu le vois dans « Mes propositions ».
> - Quand trois membres avec un compte signalent le même ajout, il est masqué jusqu'à ce que Thomas l'examine. Un signalement sans compte ne masque jamais un ajout à lui seul.
> - Chaque refus, masquage ou restriction est expliqué dans « Mes décisions » (Parle-nous, « Tes contributions ») : ce qui a été décidé, les faits, la règle en cause, si un outil automatique y a pris part, et comment contester.

[Sources : `src/apports.js` `DELAI_RELECTURE_MS = 30 * DAY`, seuil `n >= 3` (ligne « Masquage automatique ») ; `src/propositions.js` `DELAI_RELECTURE_MS = 60 * DAY` ; `src/motifs.js` (exposé : `decision`, `faits`, `automatisation`, `regle`, `recours`). Pas d'exposé `GET /decisions` pour une proposition : `PROPOSITIONS-CONTRAT.md` § 5.]

## Section « Signaler » (ajout)

> Tu peux signaler un ajout pour : conseil dangereux, faux ou trompeur, insulte ou harcèlement, donnée personnelle, pub ou spam, contenu illégal, autre.
>
> **Contenu illégal.** Il faut un compte (pour qu'on puisse te répondre), une explication de 10 à 1 000 caractères (quelle loi ce contenu enfreint, selon toi, et pourquoi) et ta confirmation que tu signales de bonne foi, avec des informations exactes et complètes.
>
> Si tu signales avec ton compte, tu suis la suite dans « Mes signalements » : reçu, puis la décision et sa date. Les signalements faits sans compte ne sont pas suivis.

[Sources : `RETOURS-CONTRAT.md` § 12 ; `APPORTS-CONTRAT.md` § 3 ; `apports-model.js` `EXPLICATION_MIN = 10`, `EXPLICATION_MAX = 1000`.]

## Section « Contester une décision » (`#recours`, à reprendre)

> Tu peux contester une décision dans les 6 mois : écris à oceanbuddy.contact@gmail.com avec le spot concerné, la référence de la décision (elle est dans « Mes décisions ») et tes raisons. Thomas la réexamine lui-même et te répond en expliquant son choix. Tu gardes aussi le droit de saisir le juge.

[Sources : `src/motifs.js` `RECOURS_MOIS`, `CONTACT` ; `suivi-model.js`. À trancher : le serveur écrit « avec le lien ou le spot concerné », l'app « avec le spot concerné, la référence de la décision » ; choisir une seule formule.]

## À ne pas écrire tant que ce n'est pas vrai

- Aucun délai de réponse promis (« sous 48 h ») : rien dans le code ne le garantit.
- Aucun chiffre de membres, d'ajouts ou de spots proposés.
- Aucune mention d'outil « intelligent » : la relecture est humaine ; le serveur pose seulement des étiquettes d'aide (`prudence`, `pub`) que Thomas voit seul.
