# Brouillon : ajouts à `privacy.html` (ajouts aux fiches, propositions, signalements, décisions)

**Brouillon à relire par Thomas. Rien n'est publié.** `privacy.html` n'a pas été modifié. Ce n'est pas un avis juridique. Chaque phrase a été vérifiée dans le code au 14 déc. 2026 ; la source est entre crochets (à retirer avant publication). Penser à changer la « Version du … » de la page.

## Nouvelle section « Tes ajouts aux fiches et tes propositions de spots »

> **C'est facultatif** et il faut un compte avec un profil public (15 ans et plus).
>
> **Ce qui part quand tu complètes une fiche** : le spot, le type (information ou commentaire), la rubrique, s'il s'agit d'un ajout ou d'une correction, d'où tu le sais (« J'y étais », « Je suis du coin », « C'est mon métier », « Je l'ai lu »), ton texte, et si tu veux le signer de ton pseudo.
>
> **Ce qui est public, une fois l'ajout relu et publié** : le texte, la rubrique, d'où tu le sais, le jour de l'ajout, le jour de la vérification, le nombre de « Merci », et ton pseudo seulement si tu as signé. Jamais ton e-mail, ton identifiant de compte, ton adresse IP ni l'heure exacte. Un ajout non signé ne peut pas être relié à ton pseudo ni à tes autres ajouts.
>
> **Ce qui part quand tu proposes un spot** : le nom, le pays, la région si tu l'écris, les activités, le niveau, ta description, d'où tu le connais, et une position seulement si tu touches « Utiliser ma position ». Cette position est arrondie à 3 décimales (un secteur d'une centaine de mètres) avant d'être enregistrée. Une proposition n'est jamais publique ; si elle est retenue, l'équipe s'en sert sans jamais te nommer.
>
> **Qui le lit** : Thomas, qui relit tout avant publication.
>
> **Combien de temps** :
> - un ajout publié reste en ligne jusqu'à ce que tu le retires ou que Thomas le retire ;
> - un ajout refusé ou masqué est effacé 12 mois après la dernière décision ; un ajout sans décision après 30 jours est refusé ;
> - une proposition refusée ou retirée est effacée 12 mois après son dernier changement ; sans réponse après 60 jours, elle est refusée ; une proposition retenue reste tant que ton compte existe.
>
> **Tes droits** : tu retires un ajout quand tu veux, et c'est un vrai effacement. L'export de ton compte contient tes ajouts, tes « Merci » donnés et tes propositions (position comprise). La suppression du compte efface tes ajouts, leurs « Merci », les signalements qui les visaient et tes propositions.

[Sources : `APPORTS-CONTRAT.md` § 0, § 2, § 3, § 6 ; `src/apports.js` (`auteur: {h, pseudo: signe ? … : null}`, `DELAI_RELECTURE_MS = 30 * DAY`, `EFFACE_APRES_MS = 365 * DAY`) ; `PROPOSITIONS-CONTRAT.md` § 0, § 2, § 6 ; `src/propositions.js` (`DELAI_RELECTURE_MS = 60 * DAY`, `EFFACE_APRES_MS = 365 * DAY`).]

## Nouvelle section « Tes signalements et les décisions qui te concernent »

> **Signaler sans compte** : on garde le contenu visé, le motif, ta précision éventuelle, et une empreinte irréversible de ton adresse IP (pour qu'un même appareil ne compte qu'une fois), jamais l'adresse elle-même.
>
> **Signaler avec ton compte** : le signalement est rattaché à ton compte pour que tu suives la suite dans « Mes signalements ». Pour un contenu illégal, on garde aussi ton explication et le jour où tu as confirmé signaler de bonne foi. La personne qui a écrit le contenu ne sait jamais qui l'a signalé.
>
> **« Mes décisions »** : quand Thomas refuse, masque ou retire une de tes contributions, ou restreint ton compte, on garde pour toi l'exposé de la décision (ce qui a été décidé, les faits, la règle, comment contester), et la date à laquelle tu l'as lu.
>
> **Combien de temps** : les signalements d'un ajout sont effacés 12 mois après leur dépôt une fois traités ; le suivi d'un signalement décidé et les exposés des décisions sont effacés 12 mois après la décision (sauf une restriction de compte encore en cours). Tout est dans l'export de ton compte et part avec sa suppression.

[Sources : `migrations/0004_tribu.sql` (colonne `auteur` = user_id ou « ip: » + empreinte HMAC) ; `src/communaute.js` (`explication`, `bonne_foi_le`) ; `RETOURS-CONTRAT.md` § 12 (« sans jamais nommer l'auteur ni les autres signaleurs », Nuit, Export) ; `src/apports.js` nuit (`signalements_contenus … ouvert = 0 AND cree_le < …`).]

## À vérifier avant de publier

- Vérifié : la suppression du compte efface les exposés et les suivis de signalements (`src/motifs.js`, `instructionsSuppressionMotifs`, même lot que le compte).
- Une proposition demande une description de 10 à 500 caractères (`PROPOSITIONS-CONTRAT.md` § 2) : la phrase « ta description » ci-dessus suffit, rien à ajouter.
- Étiquette App Store : « Autre contenu de l'utilisateur » est déjà déclarée selon `docs/retours/MISE-EN-SERVICE.md` ; une position arrondie envoyée volontairement peut demander de cocher **Position approximative** : à trancher par Thomas.
