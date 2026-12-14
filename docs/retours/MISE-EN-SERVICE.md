# « Ils y étaient » : mise en service du serveur, pas à pas

Préparé le 8 déc. 2026 (branche `tribu`). Contrat suivi par l'app : `server/ob-api/RETOURS-CONTRAT.md`. Conception : `Ocean-Buddy-orga-docs/prochaine-version/CONCEPTION-AVIS-SPOTS.md`. Vision : `Ocean-Buddy-orga-docs/ecosysteme/VISION-ECOSYSTEME.md`.

État au départ : le code est prêt, **rien n'est déployé**, aucune migration distante, aucun seau R2, aucun secret. Les retours sont **fermés** (`RETOURS_OUVERTS = "0"` dans `server/ob-api/wrangler.toml`) : même déployé, le Worker répond `503 retours_fermes` aux écritures et une lecture vide (`ouvert:false`) ; l'app n'affiche alors que le carnet privé. Les photos sont fermées tant que la liaison R2 reste en commentaire.

**Chaque étape demande l'accord écrit de Thomas pour cette étape précise** (`~/Projects/REGLES-SECURITE-COMPTES.md`). Une session ne crée jamais de clé, ne tape jamais de secret et ne touche jamais aux comptes de Thomas. Une commande distante (`--remote`, `deploy`, `secret put`, `r2 bucket create`) n'est lancée par une session que si Thomas l'a écrit pour ce geste-là ; sinon c'est Thomas qui la tape.

Commandes : depuis la racine du dépôt à jour (`main` après fusion), sur le Mac de Thomas, connecté à Cloudflare (`npx wrangler login` sinon). `cd server/ob-api` avant les commandes `wrangler`.

---

## Étape 0. Le code sur `main` (session principale)

1. Fusion de la branche `tribu`, `npm test` vert à la racine (tests du serveur : `tests/ob-api-retours.test.mjs`, `tests/retours-filtre.test.mjs`, plus ceux du compte et des avis).
2. Après tout changement du catalogue : `node server/ob-api/scripts/build-spot-ids.mjs` (le test vérifie que `src/spots-retours.js` suit `data/catalog.json`).
3. Essai local facultatif, sans rien en ligne : `node scripts/compte-essai.mjs` (applique les migrations en local ; dans `wrangler.essai.toml`, les retours sont ouverts et le seau R2 est simulé sur le Mac). Pour essayer la modération en local : `OWNER_SUB=<identifiant du compte d'essai>` dans `server/ob-api/.dev.vars` (jamais suivi par git).

Accord écrit : « OK fusion retours serveur ».

## Étape 1. Textes publics et Apple (Thomas, avant toute ouverture)

Rien ne s'ouvre avant ces textes (règle 1.2 d'Apple et DSA) :

1. `privacy.html` : section « Tes retours publics » (public : pseudo si signé, niveau, activité, date et moment, choix, conseil validé, photos validées ; jamais : e-mail, identifiant, position ; durée : 24 mois ; retrait à tout moment ; suppression avec le compte ; 15 ans et plus pour publier).
2. `community-rules.html` réécrit (choix rapides publiés tout de suite, conseils et photos validés à la main, motifs de signalement, contact `oceanbuddy.contact@gmail.com`). Sa version = `RETOURS_REGLES_VERSION` (`2026-12`).
3. App Store Connect, étiquette de confidentialité : ajouter **Photos ou vidéos** (finalité « Fonctionnalités de l'app », liée à l'utilisateur, pas de suivi). Les autres types (e-mail, nom, identifiant, autre contenu de l'utilisateur) sont déjà déclarés. Toujours **pas** de position : le serveur retire la position des photos et ne la demande jamais.
4. Classification d'âge : « Contenu généré par les utilisateurs » oui ; « Réseau social » : à répondre honnêtement à l'envoi de la version (il y a un profil public et « Merci, ça m'a aidé », pas de fil global ni de messagerie) ; prudence : cocher « Messagerie et discussion » oui.
5. Notes pour la revue Apple : où sont « Signaler », « Masquer cet auteur », la suppression du compte, la modération (page du fondateur, masquage automatique), le contact.

Accord écrit : « Textes retours faits ».

## Étape 2. Base de données : migration 0003 (Thomas, ou une session sur accord écrit)

Migration **additive** : elle crée des tables, ne change rien aux comptes ni aux avis. Retour arrière : D1 Time Travel (7 jours).

```sh
cd server/ob-api
npx wrangler d1 migrations list ob-comptes --remote     # doit montrer 0003_retours.sql à appliquer
npx wrangler d1 migrations apply ob-comptes --remote
npx wrangler d1 execute ob-comptes --remote --command "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'retour%'"
```

Accord écrit : « OK migration 0003 ».

## Étape 3. Le fondateur modérateur : secret `OWNER_SUB` (Thomas)

1. Sur le site, se connecter avec le compte de Thomas.
2. Lire son identifiant de compte (une seule ligne, sans e-mail) :
   ```sh
   npx wrangler d1 execute ob-comptes --remote --command "SELECT user_id, created_at FROM accounts ORDER BY created_at LIMIT 5"
   ```
   Le bon est celui créé à la date de son premier compte ; en cas de doute, le tableau de bord Supabase (Authentication, Users) montre l'identifiant à côté de l'adresse.
3. `npx wrangler secret put OWNER_SUB` puis coller l'identifiant. Sans ce secret, personne ne modère (routes `404`) : ne jamais ouvrir sans lui.

Accord écrit : « OWNER_SUB posé ».

## Étape 4. Photos : seau R2 en Europe (Thomas, facultatif)

Sans cette étape, les retours marchent sans photo (`photos:false` dans `GET /api/v1/retours/etat`).

1. `npx wrangler r2 bucket create ob-retours-photos --jurisdiction eu` (seau **privé** : aucun accès public, aucun domaine branché ; les photos validées passent par le Worker).
2. Dire à la session : « Seau créé ». Elle décommente alors dans `server/ob-api/wrangler.toml` :
   ```toml
   [[r2_buckets]]
   binding = "RETOURS_PHOTOS"
   bucket_name = "ob-retours-photos"
   jurisdiction = "eu"
   ```
3. Coût : R2 gratuit jusqu'à 10 Go stockés et 1 million d'écritures par mois ; 2 Mo au plus par photo, 100 photos par jour au plus (`RETOURS_PHOTOS_BUDGET_JOUR`). Chiffres de l'offre à revérifier sur la page de Cloudflare le jour même.

Accord écrit : « OK photos R2 ».

## Étape 5. Déploiement fermé (Thomas, ou une session sur accord écrit)

On déploie d'abord **fermé** pour vérifier que rien ne casse pour les comptes et les avis.

```sh
cd server/ob-api
npx wrangler deploy
curl -s https://oceanbuddy.app/api/v1/health
curl -s https://oceanbuddy.app/api/v1/retours/etat          # {"ouvert":false,...}
curl -s "https://oceanbuddy.app/api/v1/retours?spot=hossegor" # {"spot":"hossegor","ouvert":false,...}
```

Puis dans l'app ou sur le site : se connecter, exporter ses données, vérifier que tout marche comme avant.

Accord écrit : « OK déploiement fermé ».

## Étape 6. Ouverture sur le site, avec les membres fondateurs (Thomas)

1. `RETOURS_OUVERTS = "1"` dans `server/ob-api/wrangler.toml`, puis `npx wrangler deploy`.
2. `OUVERTURE_PUBLIQUE` reste **vide** pendant cette période : chaque profil créé reçoit le badge « Membre fondateur » (Thomas, ses amis, les premiers membres et les sportifs contactés).
3. Thomas publie ses vrais retours. Jamais de faux retour, de faux membre ni de faux avis.
4. Modération chaque jour : `https://oceanbuddy.app/api/v1/moderation/page` (connecté sur le site). Compteur « À modérer » dans les Réglages. Moins de 5 minutes par jour visées.
5. Vacances : `RETOURS_OUVERTS = "0"` puis `deploy` coupe tout (lecture vide, l'app repasse au carnet privé seul) ; Thomas garde la modération.

Accord écrit : « OK ouverture site ».

## Étape 7. Ouverture publique et app iPhone

1. Version App Store avec les écrans (chemins ajoutés à `ACCOUNT_PATH` dans `mobile/client.js`, `PUT` permis), relue par Apple avec les textes de l'étape 1.
2. Le jour de l'ouverture publique : `OUVERTURE_PUBLIQUE = "AAAA-MM-JJ"` (ce jour-là) puis `deploy`. Les comptes créés avant gardent le badge à vie ; les nouveaux ne l'ont pas.

Accord écrit : « OK ouverture publique ».

## Étape 8. Ajouts aux fiches (« apports ») : migration 0007, `APPORTS_OUVERTS` (ajouté le 14 déc. 2026, branche `contributions`)

Contrat : `server/ob-api/APPORTS-CONTRAT.md`. Rien n'est appliqué ni déployé.

**Dépend de** : étapes 0 à 6 faites (`RETOURS_OUVERTS = "1"`, `OWNER_SUB` posé), et les migrations **0004, 0005 et 0006** appliquées avant 0007 (la 0006 apporte « Mes décisions », « Mes signalements » et le motif « illegal » : sans elle, ces écrans restent vides). Les migrations s'appliquent dans l'ordre ; `migrations list` montre celles qui manquent.

1. Textes publics : brouillons dans `docs/retours/textes-a-valider/` (`A-LIRE.md` d'abord), relus et publiés par Thomas dans `community-rules.html` (avec les ancres) et `privacy.html`. Rien ne s'ouvre avant.
2. Migration (additive, retour arrière D1 Time Travel 7 jours) :
   ```sh
   cd server/ob-api
   npx wrangler d1 migrations list ob-comptes --remote     # doit montrer 0004 à 0007 à appliquer, ou seulement 0007
   npx wrangler d1 migrations apply ob-comptes --remote
   ```
3. Déployer **fermé** (`APPORTS_OUVERTS = "0"`), vérifier `curl -s https://oceanbuddy.app/api/v1/apports/etat` → `"ouvert":false`, et que le compte, l'export et la suppression marchent comme avant.
4. Ouvrir : `APPORTS_OUVERTS = "1"` puis `npx wrangler deploy`. Relecture **chaque jour** sur la page de modération (section « Apports aux fiches ») : un apport sans décision après 30 jours est refusé tout seul.
5. App iPhone : les chemins `/apports…`, `/profil/moi`, `/decisions`, `/decisions/lues` et `/signalements` sont déjà dans `ACCOUNT_PATH` (`mobile/client.js`) ; il faut une version App Store qui les contient avant de compter sur l'iPhone.

Couper : `APPORTS_OUVERTS = "0"` puis `deploy` (l'app cache tout le service ; « Mes décisions » reste lisible pour qui a déjà contribué depuis cet appareil).

Accord écrit : « OK migration 0007 », puis « OK ouverture apports ».

## Étape 9. « Proposer un spot » : migration 0008, `PROPOSITIONS_OUVERTES` (ajouté le 14 déc. 2026)

Contrat : `server/ob-api/PROPOSITIONS-CONTRAT.md`. Rien n'est appliqué ni déployé.

**Dépend de** : étape 8 pour la migration (0008 vient après 0007 ; le service ne lit pas les apports, mais les migrations s'appliquent dans l'ordre), `RETOURS_OUVERTS = "1"`, `OWNER_SUB`.

1. Textes : mêmes brouillons (`regles-communaute.md`, section « Proposer un spot » ; `confidentialite-ajouts.md`). Étiquette App Store : décider pour **Position approximative** (position arrondie à 3 décimales, envoyée seulement au toucher de « Utiliser ma position »).
2. `npx wrangler d1 migrations apply ob-comptes --remote` (montre 0008), puis déploiement fermé, `curl -s https://oceanbuddy.app/api/v1/propositions/etat` → `"ouvert":false`.
3. Ouvrir : `PROPOSITIONS_OUVERTES = "1"` puis `deploy`. Une proposition sans réponse après 60 jours est refusée toute seule (`sans_reponse`). Une proposition retenue n'entre jamais seule dans `data/catalog.json` : la fiche se fait à la main.

Couper : `PROPOSITIONS_OUVERTES = "0"` puis `deploy`.

Accord écrit : « OK migration 0008 », puis « OK ouverture propositions ».

---

## Ce que la tâche de nuit fait (cron `17 3 * * *`, déjà en place)

- Conseil sans décision après 7 jours : retiré (motif `delai`, l'auteur le voit), le retour reste.
- Place de photo réservée et jamais remplie après 1 h : effacée.
- Photo sans décision après 30 jours : refusée (`delai`) et effacée de R2.
- Retours de plus de 24 mois : effacés avec leurs photos, mercis et signalements.
- Fichiers R2 en attente d'effacement (suppression de compte pendant une panne) : repris.
- Journal de modération de plus de 24 mois : effacé.
- Avec la migration 0007 : apport sans décision après 30 jours refusé (`delai`, avec son exposé) ; apports refusés ou masqués effacés 12 mois après la dernière décision, avec leurs « Merci » et signalements ; signalements traités d'un apport effacés 12 mois après leur dépôt.
- Avec la migration 0008 : proposition sans décision après 60 jours refusée (`sans_reponse`) ; propositions refusées ou retirées effacées 12 mois après leur dernier changement.
- Avec la migration 0006 : exposés des décisions et suivis de signalements décidés effacés 12 mois après la décision (sauf une restriction en cours).

## Retour arrière

- Couper : `RETOURS_OUVERTS = "0"` puis `deploy` (immédiat, rien n'est perdu).
- Données : D1 Time Travel (`npx wrangler d1 time-travel restore ob-comptes --timestamp=…`), 7 jours.
- Code : redéployer le commit précédent ; la migration 0003 peut rester (elle n'est lue que par ce code).

## Non vérifié

- Limites gratuites exactes de R2 et des Durable Objects le jour de la mise en service.
- Réponse exacte d'Apple à la question « Réseau social » avec un profil public et « Merci, ça m'a aidé ».
- Portée des articles 16 et 17 du DSA pour une micro-entreprise (le serveur donne déjà le motif à l'auteur et un moyen de signaler sans compte).
