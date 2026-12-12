# Ocean Buddy

> **Reprise du projet : lire d’abord `docs/REPRISE.md`** (état au 12 décembre 2026, ce que veut le fondateur, ce qui reste à faire). Depuis décembre 2026, le fondateur demande un accord écrit avant chaque mise en ligne : la section ci-dessous décrit la procédure, pas une permission d’office.

## Autorisation permanente de publication

L’utilisateur demande que chaque modification terminée et vérifiée de cette application soit publiée sur GitHub, puis mise en ligne. Cette consigne s’applique aux prochaines tâches, sauf instruction explicite contraire. Une simple mise à jour de l’application ne nécessite pas de redemander l’autorisation de publier.

- Dépôt : `https://github.com/thomasbrebion59-bot/Ocean-Buddy.git`
- Branche publiée : `main`
- Site : `https://thomasbrebion59-bot.github.io/Ocean-Buddy/`
- GitHub Pages utilise la racine de `main` ; conserver `.nojekyll`.

## Application mobile

Les apps iOS installées (1.2.0 et plus) se mettent à jour depuis `app-update/` sur GitHub Pages. Quand une modification publiée concerne aussi l’app, lancer `node scripts/publish-app-update.cjs` avant le commit et inclure `app-update/` (voir `mobile/README.md`). Ne jamais publier ainsi un changement qui demande un nouveau plugin ou un réglage natif : il faut alors une version App Store.

Adresse publique : `OB_SITE_BASE` (`scripts/site-base.cjs`, https://oceanbuddy.app/ sur Cloudflare Pages, secours https://ocean-buddy.pages.dev/). Chaque mise à jour directe est publiée aux deux endroits : GitHub Pages (`git push`, lu par les apps installées) et Cloudflare (`node scripts/build-cloudflare.cjs` puis `wrangler pages deploy`). GitHub Pages doit rester actif. Voir `docs/ADRESSE-PUBLIQUE.md`.

## À la fin d’une modification

Après la dernière modification JavaScript ou CSS, exécuter `python3 scripts/version-assets.py` avant les vérifications finales et le commit. Ce script met à jour les URL des ressources dans `index.html` pour que les visiteurs reçoivent bien la nouvelle version, même si leur navigateur a conservé les anciens fichiers en cache.

1. Vérifier les changements avec les contrôles adaptés. Pour une modification fonctionnelle du modèle de voyage, lancer `node --test tests/trip-model.test.js`. Pour une modification visuelle, vérifier les écrans concernés dans le navigateur, sur mobile et sur ordinateur selon la portée.
2. Inspecter les changements et l’état Git. Préserver le travail existant de l’utilisateur ; ne pas publier une modification étrangère à la tâche ou inachevée. Ne pas inclure de secrets ou de configuration locale.
3. Enregistrer les changements terminés dans un commit. Récupérer l’état du dépôt distant et intégrer les éventuelles nouveautés sans écraser leur historique.
4. Publier sur `origin/main` par avance rapide, par exemple `git push origin HEAD:main`, après avoir vérifié que `origin/main` est un ancêtre de `HEAD`. Ne jamais forcer la publication.
5. Vérifier que le déploiement GitHub Pages correspond au commit envoyé. Lors de la publication précédente, GitHub avait conservé un ancien déploiement : si nécessaire, déclencher une construction Pages via `POST /repos/thomasbrebion59-bot/Ocean-Buddy/pages/builds` et attendre son résultat.
6. Vérifier le site public et les fichiers concernés, puis communiquer le lien. Ne pas annoncer une mise en ligne sur la seule base d’un `git push` réussi.

En cas d’échec d’authentification, de conflit ou de déploiement, expliquer le blocage exact et conserver les changements locaux. Les contrôles de sécurité et les demandes de confirmation applicables aux accès sensibles restent obligatoires.

## Stabilité du démarrage (règles permanentes)

- Un seul propriétaire de l’accueil : `home-feed.js`.
- Aucun nouveau script ne réécrit, ne réordonne ni ne remonte l’accueil ou la barre d’onglets après la levée du rideau.
- Toute nouvelle étape de démarrage passe par le signal « accueil prêt » (`OceanBoot.ready()` / `ocean:home-ready`).
- Aucune insertion qui décale l’accueil sans hauteur réservée.
- Toujours tester avec le chargeur natif et un throttle CPU, jamais seulement le site web sur Mac.
- `npm run check:boot` est obligatoire avant toute publication OTA.
