# Composants communs de la tribu (OBUI) : À UTILISER pour l'affichage des retours

Fichiers ui-tribu.js et ui-tribu.css, faits par la session interface (branche interface, commit 384d1739). Ne pas les modifier ici : demander les changements à cette session.
Chargement : <link ui-tribu.css> après fiche.css, <script ui-tribu.js> avant spot-retours*.js.
- OBUI.retourCard(retour, { onMerci, onSignaler, onMasquer, onAuteur, maxChoix: 4 }) → <article class="obt-retour"> (après l'appel serveur, mettre à jour : classe is-on, aria-pressed, texte de .obt-merci-n)
- OBUI.emptyState({ title, text, action, onAction, compact }) → « Sois le premier à raconter »
- OBUI.founderBadge() → pastille « Fondateur »
- OBUI.slot("ils-y-etaient" | "sur-place-24h") → section masquée tant qu'elle est vide ; on rend DEDANS
- OBUI._labels.{CHOIX, VALEURS, POINTS, ALERTES} : libellés FR des clés
i18n : le texte français est la clé (window.obT), pas de clés « ui.* ».
