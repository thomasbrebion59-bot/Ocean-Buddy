# Connecteur Ocean Buddy pour les agents (Claude, ChatGPT…)

Préparé le 8 déc. 2026 (branche `tribu`). Étape 3 de la vision (`Ocean-Buddy-orga-docs/ecosysteme/VISION-ECOSYSTEME.md`) : quand quelqu'un prépare un voyage avec son assistant, l'assistant lit Ocean Buddy, cite Ocean Buddy et donne le lien du spot. **Lecture seule**, sans compte.

État au départ : code prêt et testé, **rien n'est déployé**, l'interrupteur est **fermé** (`MCP_OUVERT = "0"` dans `server/ob-api/wrangler.toml`). Même déployé, le Worker répond `503 {"error":"mcp_ferme"}` et ne lit rien.

## 1. Ce que c'est

- Adresse : `https://oceanbuddy.app/api/v1/mcp` (Worker `ob-api`, même domaine que le site).
- Protocole : serveur MCP distant, transport « Streamable HTTP ». Spécification vérifiée le 8 déc. 2026 sur modelcontextprotocol.io : version actuelle `2026-07-28` (sans état, `server/discover`, en-têtes `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name` vérifiés contre le corps), plus les versions `2025-11-25`, `2025-06-18` et `2025-03-26` (poignée de main `initialize`) pour les clients d'aujourd'hui. Pas de session, pas de flux SSE : une requête JSON-RPC par `POST`, réponse JSON. `GET` et `DELETE` : `405`.
- Code : `server/ob-api/src/mcp.js`. Index public : `server/ob-api/src/mcp-index.js`, produit par `node server/ob-api/scripts/build-mcp-index.mjs` depuis `data/catalog.json`, `data/seasons.json`, `data/spot-guides*.json` et `data/country-guide.json` (les mêmes données que le site). Tests : `tests/ob-api-mcp.test.mjs` (dans `npm test`).
- Pourquoi un index construit plutôt qu'un appel à `oceanbuddy.app/data/*.json` : aucune dépendance réseau, rien à analyser au démarrage (1,7 Mo), testable hors ligne, même voie que `src/spots-retours.js`. Environ 1,2 Mo (400 Ko compressé) dans le Worker, gardé en mémoire.

## 2. Les quatre outils

| Outil | Rôle | Arguments |
|---|---|---|
| `search_spots` | chercher des spots | `query` (nom, ville, île), `country` (fr, en, es ou code ISO), `activity` (surf, kitesurf, plongee, snorkeling, baignade, kayak, paddle, windsurf, bodyboard ; noms anglais acceptés), `month` (1 à 12), `level` (debutant, intermediaire, expert), `limit` (20 au plus), `lang` |
| `get_spot` | fiche courte d'un spot | `spot` (identifiant ou nom), `lang` |
| `spot_reports` | « ce que disent ceux qui y étaient » | `spot`, `level` (retours des membres de ce niveau), `lang` |
| `country_guide` | guide d'un pays | `country`, `activity` (facultatif), `lang` |

`lang` : `fr` (par défaut), `en` ou `es` pour les libellés ; les descriptions des spots restent en français (le catalogue est en français), l'assistant traduit.

Chaque réponse porte un texte lisible et le même contenu en `structuredContent`. Chaque texte se termine par « Source : Ocean Buddy (https://oceanbuddy.app/) », le lien de la fiche (`https://oceanbuddy.app/spot/<id>/`) ou de la page du pays (`https://oceanbuddy.app/spots/<monde>/<pays>/`), et une ligne qui invite à rejoindre l'app.

## 3. Les règles tenues

1. **Fermé par défaut.** `MCP_OUVERT` doit valoir `"1"` exactement ; toute autre valeur : `503 mcp_ferme`.
2. **Lecture seule.** Aucun outil n'écrit. Aucun cookie ni jeton n'est lu : un compte connecté ne change rien.
3. **Prudence d'abord.** Le niveau et la jauge de danger viennent toujours du catalogue (« Danger estimé : n sur 4, estimation Ocean Buddy »). Pour `level: debutant`, `search_spots` ne renvoie jamais un spot « expert » ou « intermédiaire », ni un spot à 3 ou 4 sur 4 ; pour `intermediaire`, jamais de spot « expert » ni à 4 sur 4. Chaque réponse rappelle de vérifier sur place.
4. **Retours des membres** (`spot_reports`) : lus par la même route que l'app (`GET /api/v1/retours`), donc mêmes règles : rien tant que `RETOURS_OUVERTS` ne vaut pas `"1"` (« pas encore ouverts au public ») ; seulement les retours visibles ; conseils et photos seulement s'ils sont validés par le fondateur ; pas de moyenne sous 5 retours. **Jamais d'auteur** : ni pseudo, ni empreinte, seulement « un membre (niveau) ». La réponse rappelle que les retours ajoutent de la prudence et ne changent jamais le niveau ni la jauge, et que les alertes sont « non vérifiées ». Spot sans retour : « Sois le premier à raconter, dans l'app Ocean Buddy ».
5. **Limites** (Durable Object Guard) : 120 appels par minute et 2 000 par heure par IP sur le connecteur, plus la limite commune du Worker (300 par 5 min et par IP), plus celle de la lecture des retours (120 par minute). Au-delà : `429 rate_limited` avec `retry-after`.
6. **Origine** : une requête qui porte une `Origin` web inconnue est refusée (`403`), contre le « DNS rebinding ». Les serveurs de Claude et de ChatGPT n'envoient pas d'`Origin`.
7. **Journal** : `{evt:"mcp", outil}` seulement, jamais l'IP, ni les arguments.

À surveiller à l'ouverture : les appels de Claude et de ChatGPT partent de **leurs** serveurs, donc de quelques adresses IP partagées par tous leurs utilisateurs. Si le connecteur devient populaire, la limite par IP pourra bloquer tout le monde en même temps : regarder les `429` dans les journaux du Worker la première semaine et, au besoin, relever la règle `mcp` (dans `src/mcp.js`) et la limite commune pour cette route.

## 4. Ouvrir (Thomas, accord écrit pour chaque geste)

1. Code sur `main` (fusion de `tribu`), `npm test` vert.
2. Après tout changement du catalogue : `node server/ob-api/scripts/build-mcp-index.mjs` (le test échoue si l'index ne suit pas les données).
3. Essai local facultatif, rien en ligne : `cd server/ob-api && npx wrangler dev --config wrangler.essai.toml --var MCP_OUVERT:1`, puis l'inspecteur MCP `npx @modelcontextprotocol/inspector` sur `http://localhost:8787/api/v1/mcp` (transport « Streamable HTTP », sans authentification).
4. Dans `server/ob-api/wrangler.toml` : `MCP_OUVERT = "1"`, puis déploiement du Worker (`npx wrangler deploy`). Accord écrit : « OK ouverture connecteur ».
5. Vérifier : `curl -s https://oceanbuddy.app/api/v1/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"essai","version":"0"}}}'` doit rendre `serverInfo.name = "ocean-buddy"`.

Refermer : `MCP_OUVERT = "0"` et redéployer (effet immédiat, rien d'autre à faire).

## 5. L'ajouter dans Claude

Sur claude.ai (ou l'app Claude), compte personnel :

1. Réglages → **Connecteurs** → **Ajouter un connecteur personnalisé**.
2. Nom : `Ocean Buddy` ; adresse : `https://oceanbuddy.app/api/v1/mcp`. Pas d'identifiants OAuth : le connecteur est public, sans authentification.
3. Dans une conversation, activer « Ocean Buddy » dans le menu des outils, puis demander par exemple : « Où faire du kitesurf en juillet quand on débute ? » ou « Que disent ceux qui sont allés à Hossegor ? ».

Pour une organisation (Team, Enterprise), c'est un administrateur qui ajoute le connecteur pour tous. Claude Code : `claude mcp add --transport http ocean-buddy https://oceanbuddy.app/api/v1/mcp`.

## 6. L'ajouter dans ChatGPT

1. Réglages → **Applications et connecteurs** → **Paramètres avancés** → activer le **mode développeur** (selon l'offre du compte).
2. **Créer** une application ou un connecteur : nom `Ocean Buddy`, adresse du serveur MCP `https://oceanbuddy.app/api/v1/mcp`, authentification **Aucune**. Cocher que l'on fait confiance à cette application.
3. Dans une conversation, choisir « Ocean Buddy » parmi les outils, puis poser la question.

Les menus de Claude et de ChatGPT changent souvent : si un nom ne correspond plus, chercher « connecteur personnalisé » (Claude) ou « mode développeur » (ChatGPT) dans leur aide, l'adresse et l'absence d'authentification restent les mêmes. Pour une publication dans un répertoire public de connecteurs (Anthropic ou OpenAI), il faudra en plus une page de confidentialité qui mentionne le connecteur (aucune donnée personnelle reçue ni gardée) et une adresse de contact : à préparer avec Thomas le moment venu.

## 7. Ce qui viendra ensuite (non fait)

- Un outil « organiser mon voyage » ou « ma liste de spots » demanderait un compte (OAuth) : hors de cette étape, lecture seule seulement.
- Ressources MCP (fiches en `resources/read`) ou widgets d'interface : possibles plus tard, inutiles pour la première ouverture.
