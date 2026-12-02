# Avis des utilisateurs : mise en service du serveur (phase 1)

Préparé le 2 déc. 2026. Plan : `Ocean-Buddy-orga-docs/prochaine-version/AVIS-ET-COMMUNAUTE.md` § 5 et § 10. Texte de confidentialité et étiquette : `docs/avis/CONFIDENTIALITE-AVIS.md`.

État au départ : le code est prêt (branche `avis-parle-nous`), **rien n'est déployé**. La route `POST /api/v1/avis` est **fermée** (`AVIS_OUVERTS = "0"` dans `server/ob-api/wrangler.toml`) : même déployée, elle répond 503 `avis_plein` et n'enregistre rien. Aucune clé n'existe.

**Chaque étape demande l'accord écrit de Thomas pour cette étape précise** (règles 17 et 34 de `~/Projects/REGLES-SECURITE-COMPTES.md`, décision 14 du plan). « Qui » dit qui fait le geste. Une session ne crée jamais de clé, ne tape jamais de secret et ne touche jamais aux comptes de Thomas (règle 22). Une commande distante (`--remote`, `deploy`, `secret put`) n'est lancée par une session que si Thomas l'a écrit pour ce geste-là ; sinon c'est Thomas qui la tape.

Commandes : depuis la racine du dépôt à jour (`main` après fusion), sur le Mac de Thomas, déjà connecté à Cloudflare (`npx wrangler login` sinon).

---

## Étape 0. Le code sur `main` (session principale)

1. Fusion de la branche, `npm test` vert à la racine (les tests du serveur sont dans `tests/ob-api-avis.test.mjs`, `tests/ob-api.test.mjs`, `tests/ob-api-keepalive.test.mjs`).
2. Une fois : `npm install --prefix server/ob-api` (installe wrangler 4.157.0 dans `server/ob-api/node_modules`, téléchargement : accord de Thomas).
3. Essai local facultatif, sans rien en ligne : `node scripts/compte-essai.mjs` (applique aussi la migration 0002 en local ; les avis y sont ouverts, sans e-mail), puis un avis depuis le site d'essai et `npm run avis -- --local`.

Accord écrit : « OK fusion avis serveur ».

## Étape 1. Étiquette App Store (Thomas)

Avant toute collecte (règle de `comptes/APP-1.5.0-COMPTE.md:35`). Détail case par case : `docs/avis/CONFIDENTIALITE-AVIS.md`, partie « Étiquette ».

App Store Connect, Ocean Buddy, « Confidentialité de l'app », « Modifier » : cocher **Assistance client**, finalité **Fonctionnalités de l'app**, **liée** à l'utilisateur, **pas de suivi**. « Publier ». Aucune nouvelle version à envoyer.

Accord écrit : « Étiquette faite ».

## Étape 2. Choisir le canal d'e-mail (Thomas)

Ma recommandation : **A, l'envoi d'e-mails de Cloudflare**. Pas de clé à créer, gratuit, et il ne prend rien sur les 100 e-mails par jour de Resend qui servent aussi aux codes de connexion. Resend (B) seulement si A pose problème.

Sans aucun canal, rien ne casse : les avis restent en base, Thomas les lit avec `npm run avis`, et aucun e-mail ne part.

### A. Envoi d'e-mails de Cloudflare (Thomas, tableau de bord Cloudflare)

1. Avant tout, DNS de `oceanbuddy.app` : regarder s'il existe déjà un enregistrement MX à la racine du domaine. Le routage des e-mails en ajoute un, ainsi qu'un SPF. Les enregistrements de Resend pour les codes de connexion sont, d'habitude, sur un sous-domaine (`send.oceanbuddy.app`) et la clé DKIM `resend._domainkey` : **à vérifier**, rien ne doit être supprimé. En cas de doute, s'arrêter et passer à B.
2. Domaine `oceanbuddy.app`, « Email », « Email Routing », « Activer ».
3. « Destination addresses » : ajouter `oceanbuddy.contact@gmail.com`, puis cliquer le lien de vérification reçu dans Gmail.
4. Dire à la session : « Routage activé, adresse vérifiée ». La session décommente alors dans `server/ob-api/wrangler.toml` :
   ```toml
   [[send_email]]
   name = "AVIS_MAIL"
   destination_address = "oceanbuddy.contact@gmail.com"
   ```
   et l'ajoute au commit de l'étape 4 (le test `configuration` de `tests/ob-api-avis.test.mjs` accepte la liaison commentée ou active vers cette seule adresse).

### B. Resend (Thomas)

1. resend.com, « API Keys », « Create API Key » : nom `ob-api-avis`, permission **Sending access** (envoi seul), domaine **oceanbuddy.app**. La clé ne s'affiche qu'une fois. Ne jamais la coller dans un message ni un fichier.
2. Domaine `oceanbuddy.app` dans Resend : noter la **région** affichée (pour la politique de confidentialité).
3. Plus tard, à l'étape 5 (après le déploiement) :
   ```
   cd server/ob-api
   npx wrangler secret put RESEND_API_KEY
   ```
   wrangler demande la valeur : la coller, rien ne s'affiche. Attention : `secret put` publie aussitôt une nouvelle version du Worker avec le code déjà en ligne.

Accord écrit : « Canal A » ou « Canal B, clé créée ».

## Étape 3. Migration de la base (Thomas, ou une session sur accord écrit)

Additive : une table `avis`, deux index, rien de changé pour les comptes.

```
cd server/ob-api
npx wrangler d1 time-travel info ob-comptes            # noter le « bookmark » : point de retour arrière
npx wrangler d1 migrations list ob-comptes --remote    # doit lister seulement 0002_avis.sql
npx wrangler d1 migrations apply ob-comptes --remote   # répondre oui
npx wrangler d1 execute ob-comptes --remote --command "SELECT COUNT(*) AS n FROM avis"   # attendu : n = 0
```

Retour arrière en cas de souci (efface tout ce qui a été écrit depuis, comptes compris : à n'utiliser que juste après) : `npx wrangler d1 time-travel restore ob-comptes --bookmark <bookmark>`.

Accord écrit : « OK migration avis ».

## Étape 4. Ouvrir l'interrupteur et déployer le Worker (Thomas, ou une session sur accord écrit)

Le Worker porte aussi les comptes. À une heure creuse (le soir en semaine), migration de l'étape 3 déjà faite.

1. La session passe `AVIS_OUVERTS = "0"` à `"1"` dans `server/ob-api/wrangler.toml` (et décommente la liaison de l'étape 2A si elle est choisie), fait tourner `npm test`, commit.
2. Thomas :
   ```
   cd server/ob-api
   npx wrangler deployments list        # noter l'identifiant de la version en ligne (retour arrière)
   npx wrangler deploy
   ```

Accord écrit : « OK déploiement avis ».

## Étape 5. Vérifications tout de suite après (Thomas)

1. Santé : `curl -sS https://oceanbuddy.app/api/v1/health` : attendu `{"ok":true,"mode":"production"}`.
2. Comptes : se connecter par code sur https://oceanbuddy.app (Profil, Réglages, « Mon compte et sauvegarde »), vérifier que la sauvegarde répond.
3. Avec Resend (2B) : poser le secret maintenant (commande de l'étape 2B, point 3).
4. Avis d'essai, envoyé comme l'app iPhone (sans Origin) :
   ```
   curl -sS -X POST https://oceanbuddy.app/api/v1/avis -H 'content-type: application/json' \
     --data '{"id":"a_essaithomas0000001","note":5,"genre":"autre","texte":"Avis d essai de mise en service","email":"oceanbuddy.contact@gmail.com","choix":null,"contexte":{"v":"1.6.0","p":"ios","l":"fr","e":"commu","s":null},"t":5000,"site":""}'
   ```
   Attendu : `{"ok":true}`. Dans Gmail, en moins d'une minute : « [Avis] Autre, 5/5 : Avis d essai de mise en service », expéditeur `avis@oceanbuddy.app`, « Répondre à » rempli. S'il arrive dans les spams : « Ce n'est pas du spam », puis un filtre Gmail « objet contient [Avis] », libellé « Ocean Buddy/Avis », « Ne jamais envoyer dans le spam ».
5. Lecture : `npm run avis` : l'avis d'essai apparaît. Puis l'effacer : `npm run avis:effacer -- --id a_essaithomas0000001`.
6. Journal : tableau de bord Cloudflare, Workers, `ob-api`, « Logs » : des lignes `{"evt":"avis","status":202,"reason":"enregistre"}` et `{"evt":"avis_mail",...,"reason":"ok"}`, jamais de texte ni d'adresse.

En cas de souci à l'une de ces vérifications : `npx wrangler rollback <identifiant noté à l'étape 4>` (depuis `server/ob-api`), puis prévenir la session. Pour couper seulement les avis : remettre `AVIS_OUVERTS = "0"` et redéployer (une modification faite dans le tableau de bord serait écrasée au déploiement suivant).

Accord écrit : rien à donner, mais dire à la session « Vérifications OK » ou ce qui a échoué.

## Étape 6. Politique de confidentialité et envoi direct de l'app (session de l'app, accord écrit de Thomas)

1. `privacy.html` : section « Tes avis » de `docs/avis/CONFIDENTIALITE-AVIS.md` (FR, EN, ES), variante A ou B gardée selon l'étape 2, région de Resend vérifiée.
   Déjà posé dans la branche `avis-parle-nous` (2 déc.), avec la **variante A** (service d'e-mail de Cloudflare). Si l'étape 2 retient Resend, remplacer la phrase « Cet e-mail est envoyé par le service d'e-mail de Cloudflare. » (et ses traductions dans `locales/translations/en.json` et `es.json`) par la variante B, région de Resend vérifiée. Si aucun canal d'e-mail n'est activé, retirer les phrases sur la copie par e-mail.
2. L'écran « Parle-nous » et le formulaire partent dans le même envoi direct que `privacy.html` (procédure de `AGENTS.md` : `npm run check:boot`, `python3 scripts/version-assets.py`, `node scripts/publish-app-update.cjs`, GitHub Pages puis Cloudflare Pages).
3. Prévenir la session pub (le Profil change ce que montrent ses captures).

Accord écrit : « OK envoi direct avis ».

## Étape 7. Au prochain build App Store (session de l'app)

**Condition avant d'archiver.** N'envoyer à Apple un build qui contient ce paquet web qu'après l'étape 1 (étiquette publiée) et les étapes 4 et 5 (route ouverte en production, avis d'essai reçu). Sinon, archiver la 1.6.0 sans le formulaire : seulement le plugin `OceanReview`, `review-prompt-model.js`, `review-prompt.js` et `PrivacyInfo.xcprivacy` ; le formulaire et l'écran « Parle-nous » arrivent ensuite par l'envoi direct de l'étape 6.

Pourquoi : dans l'app iPhone, le formulaire s'affiche dès que `OceanMobile.postAvis` existe (`peutEnvoyer()` dans `avis.js`), sans rien demander au serveur. Tant que la route n'est pas déployée, la production répond 404 ; tant que `AVIS_OUVERTS = "0"`, elle répond 503. Dans les deux cas, l'app affiche « Le message n'est pas parti… ». Le réviseur d'Apple qui touche « Donne ton avis » verrait cet échec : risque de refus au titre de la règle 2.1 (app complète).

`ios/App/App/PrivacyInfo.xcprivacy` : type « Assistance client » (détail dans `CONFIDENTIALITE-AVIS.md`). Déjà ajouté dans la branche `avis-parle-nous` (2 déc.), les cinq déclarations existantes gardées. Faire l'étape 1 (étiquette dans App Store Connect) avant tout build qui le déclare, pour que l'étiquette et le fichier disent la même chose.

Notes de revue pour Apple : décrire le formulaire d'avis et l'écran « Parle-nous », même s'ils arrivent plus tard par envoi direct (règle 2.5.2, plan § 5.6).

---

## Ensuite, chaque semaine (Thomas, environ 15 minutes)

- `npm run avis` (20 derniers, compte par état) ; `npm run avis -- --etat nouveau --nombre 50` pour filtrer.
- Répondre depuis Gmail (« Répondre »), puis `npm run avis:etat -- <id> repondu` : l'e-mail est effacé de la base.
- Autres états : `lu`, `fait`, `spam` (spam efface aussi l'e-mail), `nouveau`.
- Demande d'effacement : `npm run avis:effacer -- --email <adresse>` (ou `--id <id>`), puis supprimer les fils Gmail de cette personne.
- Le matin, s'il y a eu plus de 10 avis la veille ou une panne d'envoi : un e-mail « [Avis] Récapitulatif : N avis » (tâche de nuit, 3 h 17 UTC). Il contient l'adresse de chaque personne pour répondre.
- Une fois par trimestre : supprimer les fils Gmail d'avis de plus de 12 mois.
- Ces commandes lisent la base de **production** (`--remote`). Ajouter `-- --local` pour la base d'essai, `-- --montrer` pour voir la commande sans la lancer.

## Réglages (`server/ob-api/wrangler.toml`, section `[vars]`, aucune valeur secrète)

| Variable | Valeur | Rôle |
|---|---|---|
| `AVIS_OUVERTS` | `"0"` puis `"1"` | interrupteur ; toute valeur autre que `"1"` ferme (503 `avis_plein`) |
| `AVIS_BUDGET_JOUR` | `"100"` | avis enregistrés par jour pour tout le service, borné de 1 à 1000 |
| `AVIS_MAIL_BUDGET` | `"10"` | e-mails « un par avis » par jour, borné de 0 à 50 ; le reste part dans le récapitulatif |
| `AVIS_DESTINATAIRE` | `"oceanbuddy.contact@gmail.com"` | boîte qui reçoit les avis (vérifiée par la forme stricte) |
| `AVIS_EXPEDITEUR` | `"avis@oceanbuddy.app"` | expéditeur, sans boîte de réception |
| liaison `AVIS_MAIL` | commentée | canal A, à décommenter à l'étape 2A |
| secret `RESEND_API_KEY` | absent | canal B, posé par Thomas seul |

Budget Resend (canal B) : 80 codes de connexion + 10 avis + 1 récapitulatif = 91 par jour au plus, sous les 100 de l'offre gratuite (plan § 5.7).
