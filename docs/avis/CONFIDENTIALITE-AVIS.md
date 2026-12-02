# Avis des utilisateurs : texte proposé pour la politique de confidentialité et étiquette App Store

Préparé le 2 déc. 2026 pour la phase 1 du plan `Ocean-Buddy-orga-docs/prochaine-version/AVIS-ET-COMMUNAUTE.md` (§ 5.2 et 5.6). Ce fichier ne modifie rien : `privacy.html` reste inchangé tant que Thomas n'a pas validé ce texte.

**Appliqué le 2 déc. dans `privacy.html` (section `#avis`, FR, EN, ES)**, relu contre le code, avec ces écarts au texte ci-dessous : variante A gardée (Cloudflare) ; mention ajoutée du numéro tiré au hasard et du temps passé dans le formulaire (envoyés, le temps n'est pas enregistré) ; « Ni compte ni adresse IP » au lieu de « Ce qui ne part pas » (l'adresse IP arrive bien au serveur, elle n'est pas gardée) ; copies Gmail « supprimées chaque trimestre dès qu'elles ont plus de 12 mois » (rituel trimestriel, donc pas « au plus tard après 12 mois ») ; paragraphe « Sur ton appareil » (clés `ob_demandes_v1` et `ob_note_app_v1`, effacées par « Effacer toutes mes données ») ; libellés en deux-points comme le reste de la page, pour la traduction. La phrase Instagram est dans « Hébergement et liens externes ». Le texte publié reste à valider par Thomas avec le reste de l'envoi direct.

Ce que fait réellement le serveur, d'après le code (`server/ob-api/src/avis.js`, `src/notify.js`, `migrations/0002_avis.sql`) :

| Donnée | Où | Durée | Source dans le code |
|---|---|---|---|
| Note, type, message, choix de la question rapide | D1 `ob-comptes`, table `avis` | effacés par la tâche de nuit après 365 jours | `avisNuit`, `DUREE_AVIS_MS` |
| E-mail facultatif | même ligne | effacé à l'état « repondu » ou « spam », et au plus tard après 90 jours | `avisNuit`, `DUREE_EMAIL_MS`, `npm run avis:etat` |
| Contexte : version, plateforme (`ios` ou `web`), langue, écran, spot | même ligne | 365 jours | `validerAvis` ; un spot personnel (`custom-…`) est enregistré `custom`, sans son nom |
| Adresse IP | jamais enregistrée ; empreinte HMAC dans le compteur de débit (Durable Object Guard) | fenêtre la plus longue : 24 h, puis effacement automatique | `limit(ctx, "avis", ctx.ip, [[3, 10 min], [10, 1 jour]])` |
| Identifiant de compte | jamais lu ni enregistré, même si la personne est connectée | sans objet | aucune colonne, test `ob-api-avis.test.mjs` |
| Copie de la notification (message, e-mail en « Répondre à ») | boîte Gmail de contact ; selon le canal choisi : service d'e-mail de Cloudflare ou Resend | Gmail : Thomas supprime les fils de plus de 12 mois (rituel trimestriel) ; Resend : 30 jours (resend.com/pricing, lu le 2 déc.) | `envoyerMail` |
| Journal du Worker | Cloudflare | selon Cloudflare | `{evt, status, reason}` seulement, jamais le texte, l'e-mail, l'IP ni l'identifiant de l'avis |

À vérifier par Thomas avant de publier ce texte :
1. Le canal d'e-mail retenu (variante A ou B ci-dessous) : garder une seule des deux phrases.
2. Avec Resend : la région du domaine `oceanbuddy.app` dans le tableau de bord de Resend. La politique actuelle écrit déjà « Resend (région Union européenne) » pour les codes de connexion, mais le plan note que ce n'est pas confirmé (`comptes/A-FAIRE-FONDATEUR.md:45`).
3. La base légale est une proposition (notre lecture, pas celle d'un juriste).
4. La juridiction Union européenne de la base D1 : `npx wrangler d1 info ob-comptes` (lecture seule), avant de publier. `Ocean-Buddy-orga-docs/comptes/PLAN-MISE-EN-LIGNE.md` (« Manques », point 1) note qu'elle n'est pas confirmée : elle se fixe à la création de la base et `wrangler.toml` ne la contient pas. Si elle n'est pas confirmée, retirer « (juridiction Union européenne) » des deux sections de `privacy.html` (« Compte et sauvegarde » et « Tes avis ») et de leurs traductions dans `locales/translations/en.json` et `es.json`.

---

## Français (section à ajouter après « Compte et sauvegarde »)

### Tes avis

Tu peux nous donner ton avis dans l'app et sur oceanbuddy.app, avec « Donne ton avis » ou la question rapide. C'est facultatif.

**Ce qui part.** Ta note, le type d'avis, ton message, ta réponse à la question rapide et, seulement si tu l'écris, ton adresse e-mail. Avec ton message partent aussi la version de l'app, la plateforme (app iPhone ou site), ta langue, l'écran d'où tu écris et, si tu écris depuis une fiche, le spot concerné. Le nom d'un spot que tu as créé toi-même ne part jamais.

**Ce qui ne part pas.** Ton avis n'est pas rattaché à ton compte, même si tu es connecté. Ton adresse IP n'est pas enregistrée. Pour limiter les abus, un compteur temporaire utilise une empreinte irréversible de ton adresse IP. Il s'efface automatiquement, au plus tard après environ un jour.

**Pourquoi.** Pour améliorer Ocean Buddy et, si tu as laissé ton e-mail, pour te répondre. Ton e-mail ne sert à rien d'autre : pas de lettre d'information, pas de publicité.

**Base légale.** Notre intérêt légitime à améliorer l'app, pour ton avis. Pour ton e-mail, ton choix de le donner afin de recevoir une réponse.

**Qui le lit.** Thomas, le créateur d'Ocean Buddy, et personne d'autre.

**Où.** Ton avis passe par un Worker Cloudflare sur oceanbuddy.app. Il est enregistré dans une base Cloudflare D1 (juridiction Union européenne). Une copie arrive par e-mail dans la boîte de contact d'Ocean Buddy, chez Gmail (Google).
- Variante A : Cet e-mail est envoyé par le service d'e-mail de Cloudflare.
- Variante B : Cet e-mail est envoyé par Resend (région [à vérifier]), qui garde les e-mails envoyés pendant 30 jours.

**Combien de temps.** Ton avis est effacé automatiquement après 12 mois. Ton adresse e-mail est effacée de la base dès que Thomas t'a répondu, et au plus tard après 90 jours. La copie reçue dans la boîte de contact est supprimée au plus tard après 12 mois. Une copie technique de restauration de la base peut subsister jusqu'à 7 jours chez Cloudflare.

**Effacer ton avis.** Écris à oceanbuddy.contact@gmail.com depuis l'adresse que tu avais donnée. Sans adresse, dis-nous ce que tu avais écrit et quand. On efface ton avis et nos échanges.

**Un conseil.** N'écris pas d'informations personnelles dans ton message. Si tu as moins de 15 ans, laisse l'e-mail vide.

À ajouter aussi dans « Hébergement et liens externes », si la phase 0 ne l'a pas déjà fait (plan § 4.7) : « Les liens vers Instagram ouvrent un service de Meta, qui applique sa propre politique de confidentialité. Ocean Buddy ne transmet rien à Instagram. »

---

## English

### Your feedback

You can send us feedback in the app and on oceanbuddy.app, with "Give your feedback" or the quick question. It is optional.

**What is sent.** Your rating, the type of feedback, your message, your answer to the quick question and, only if you type it, your e-mail address. Your message also comes with the app version, the platform (iPhone app or website), your language, the screen you write from and, if you write from a spot page, that spot. The name of a spot you created yourself is never sent.

**What is not sent.** Your feedback is not linked to your account, even if you are signed in. Your IP address is not stored. To limit abuse, a temporary counter uses an irreversible fingerprint of your IP address. It is deleted automatically, at the latest after about one day.

**Why.** To improve Ocean Buddy and, if you left your e-mail, to reply to you. Your e-mail is used for nothing else: no newsletter, no advertising.

**Legal basis.** Our legitimate interest in improving the app, for your feedback. For your e-mail, your choice to give it so you can get a reply.

**Who reads it.** Thomas, the creator of Ocean Buddy, and nobody else.

**Where.** Your feedback goes through a Cloudflare Worker on oceanbuddy.app. It is stored in a Cloudflare D1 database (European Union jurisdiction). A copy arrives by e-mail in the Ocean Buddy contact inbox, at Gmail (Google).
- Option A: This e-mail is sent by Cloudflare's e-mail service.
- Option B: This e-mail is sent by Resend (region [to be checked]), which keeps sent e-mails for 30 days.

**How long.** Your feedback is deleted automatically after 12 months. Your e-mail address is deleted from the database as soon as Thomas has replied, and after 90 days at the latest. The copy received in the contact inbox is deleted after 12 months at the latest. A technical restore copy of the database may remain for up to 7 days at Cloudflare.

**Deleting your feedback.** Write to oceanbuddy.contact@gmail.com from the address you gave. If you gave no address, tell us what you wrote and when. We delete your feedback and our messages.

**A tip.** Do not put personal information in your message. If you are under 15, leave the e-mail empty.

For "Hosting and external links", if phase 0 has not added it yet: "Links to Instagram open a Meta service, which applies its own privacy policy. Ocean Buddy sends nothing to Instagram."

---

## Español

### Tus opiniones

Puedes darnos tu opinión en la app y en oceanbuddy.app, con «Danos tu opinión» o con la pregunta rápida. Es opcional.

**Qué se envía.** Tu nota, el tipo de opinión, tu mensaje, tu respuesta a la pregunta rápida y, solo si lo escribes, tu correo electrónico. Con tu mensaje se envían también la versión de la app, la plataforma (app de iPhone o web), tu idioma, la pantalla desde la que escribes y, si escribes desde una ficha, el spot correspondiente. El nombre de un spot que hayas creado tú nunca se envía.

**Qué no se envía.** Tu opinión no está vinculada a tu cuenta, aunque hayas iniciado sesión. Tu dirección IP no se guarda. Para limitar los abusos, un contador temporal usa una huella irreversible de tu dirección IP. Se borra automáticamente, como máximo después de un día aproximadamente.

**Para qué.** Para mejorar Ocean Buddy y, si nos dejaste tu correo, para responderte. Tu correo no sirve para nada más: ni boletín, ni publicidad.

**Base legal.** Nuestro interés legítimo en mejorar la app, para tu opinión. Para tu correo, tu decisión de darlo para recibir una respuesta.

**Quién lo lee.** Thomas, el creador de Ocean Buddy, y nadie más.

**Dónde.** Tu opinión pasa por un Worker de Cloudflare en oceanbuddy.app. Se guarda en una base de datos Cloudflare D1 (jurisdicción de la Unión Europea). Una copia llega por correo al buzón de contacto de Ocean Buddy, en Gmail (Google).
- Variante A: Este correo lo envía el servicio de correo de Cloudflare.
- Variante B: Este correo lo envía Resend (región [por comprobar]), que guarda los correos enviados durante 30 días.

**Cuánto tiempo.** Tu opinión se borra automáticamente después de 12 meses. Tu correo se borra de la base de datos en cuanto Thomas te ha respondido, y como máximo después de 90 días. La copia recibida en el buzón de contacto se borra como máximo después de 12 meses. Una copia técnica de restauración de la base de datos puede conservarse hasta 7 días en Cloudflare.

**Borrar tu opinión.** Escribe a oceanbuddy.contact@gmail.com desde la dirección que nos diste. Si no diste ninguna, dinos qué escribiste y cuándo. Borramos tu opinión y nuestros mensajes.

**Un consejo.** No pongas información personal en tu mensaje. Si tienes menos de 15 años, deja el correo vacío.

Para «Alojamiento y enlaces externos», si la fase 0 aún no lo ha añadido: «Los enlaces a Instagram abren un servicio de Meta, que aplica su propia política de privacidad. Ocean Buddy no envía nada a Instagram.»

Note pour l'intégration : les libellés « Give your feedback » et « Danos tu opinión » doivent reprendre exactement ceux que la session de l'app a choisis dans `locales/translations/en.json` et `es.json` pour « Donne ton avis ». `privacy.html` passe par i18n (`locales/source/fr.json`, puis `node scripts/i18n-extract.cjs` et `node scripts/i18n-build.cjs`) : les phrases anglaises et espagnoles ci-dessus servent de traductions à la main.

---

## Étiquette de confidentialité App Store (App Store Connect)

À faire par Thomas **avant** tout envoi direct qui contient le formulaire (règle de `comptes/APP-1.5.0-COMPTE.md:35`). Apple : « You may update your answers at any time, and you do not need to submit an app update » (page « App privacy details », lue le 2 déc.).

Chemin : App Store Connect, l'app Ocean Buddy, « Confidentialité de l'app », « Modifier ».

| Case | Réponse | Pourquoi |
|---|---|---|
| Contenu de l'utilisateur, **Assistance client** (« Customer Support ») | cocher | « Data generated by the user during a customer support request » : note, type, message, choix, contexte de la demande |
| Finalité | **Fonctionnalités de l'app** (« App Functionality ») seulement | elle inclut « perform customer support » ; aucune analyse, aucune publicité |
| Liée à l'utilisateur | **Oui** | par prudence : l'e-mail facultatif permet de savoir qui écrit (l'avis n'est pourtant pas rattaché au compte) |
| Utilisée pour le suivi | **Non** | aucune donnée partagée avec des tiers à des fins publicitaires |
| Coordonnées, **Adresse e-mail** | déjà déclarée pour le compte : la garder, finalité Fonctionnalités de l'app, liée, pas de suivi | l'e-mail de l'avis sert uniquement à répondre |
| Interaction avec le produit, Autres données de diagnostic, Autre contenu de l'utilisateur | **ne pas cocher** | notre lecture : le contexte (version, plateforme, langue, écran, spot) fait partie de la demande d'assistance ; aucun compteur d'usage |

Pas d'exemption « optional disclosure » : elle exige notamment que « the user's name or account name is prominently displayed in the submission form », ce qui n'est pas le cas ici (plan § 5.6).

Puis « Publier ». Au prochain build (1.6.0 si elle n'est pas partie), la session de l'app ajoute le même type dans `ios/App/App/PrivacyInfo.xcprivacy` : `NSPrivacyCollectedDataTypeCustomerSupport`, `NSPrivacyCollectedDataTypeLinked` vrai, `NSPrivacyCollectedDataTypeTracking` faux, finalité `NSPrivacyCollectedDataTypePurposeAppFunctionality`. Ce fichier n'appartient pas à la partie serveur.

Registre RGPD (plan § 5.6) : une ligne dans la fiche des traitements de `comptes/` : « Avis des utilisateurs : finalité améliorer l'app et répondre ; données ci-dessus ; destinataire Thomas ; durées 12 mois et 90 jours ; hébergement Cloudflare D1 UE, Gmail, canal d'e-mail retenu. »
