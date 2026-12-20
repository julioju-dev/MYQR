# DEVLOG — MyQr

## Décisions
- 17/12/2026 : projet venu d'AI Studio, cloné dans `~/myqr` sur le VPS ; Dockerfile (Node 22, `server.ts` mis en un seul `server.mjs` par esbuild), compose (`myqr-web`, réseau `web`, aucun port publié), site Caddy `myqr.caddy`. Commit `01cde1c` resté sur le VPS : pas de clé d'écriture GitHub pour ce dépôt, à rapatrier depuis le PC.
- 20/12/2026 (v0.1.0) : route interne `GET /api/interne/qr.png` pour TV Boucherie (l'éditeur d'affiches crée un QR « fabriqué par MyQr »). Fichier `server/qrInterne.ts`.
  - Le dessin stylé reste dans le navigateur (`src/utils/qrRenderer.ts`, canvas) : la route ne fait qu'un QR simple, `QRCode.toBuffer` (dépendance `qrcode` déjà là). Pas de canvas côté serveur, pas de nouvelle dépendance.
  - Relecture avant envoi : le PNG est décodé avec `pngjs` (déjà installé avec `qrcode`, types déclarés dans `server/pngjs.d.ts`) puis lu par `jsqr`. Le texte relu doit être identique (ou les mêmes octets UTF-8).
  - Clé `MYQR_CLE_INTERNE` (en-tête `X-Cle-Interne`) : empreintes SHA-256 comparées par `crypto.timingSafeEqual` (longueurs égales). Pas de clé configurée → 503, pour qu'une erreur de configuration se voie.
  - Schémas refusés : `javascript:`, `data:`, `vbscript:`, `file:`, `blob:`, `intent:` ; caractères de contrôle refusés (sauf tabulation et retour à la ligne). Le reste passe comme « texte simple » (un texte comme « Prix: 12 € » doit rester possible).
  - Test : `npm test` construit `server.mjs` comme le Dockerfile et lance le vrai serveur dans un dossier temporaire (le `.env` du projet n'est pas lu).
- 20/12/2026 (v0.2.0) : demande du propriétaire, « qu'un QR créé [dans TV Boucherie] soit directement enregistré », précisé : « garder dans MyQr ».
  - La route interne accepte `garder=1`, `ref`, `nom`. Elle écrit dans l'historique existant (`historyStore.upsertUserHistoryItem`) du compte `MYQR_COMPTE_DISCORD`, sans nouveau fichier ni nouvelle route : l'entrée apparaît dans l'onglet Historique une fois connecté avec ce compte.
  - Une entrée par affiche (`tvb-<ref>`) : refaire le QR la remplace, pour ne pas remplir l'historique (60 entrées au plus, les plus vieilles partent).
  - Entrée minimale (contenu `url` ou `text`, couleurs, niveau, aperçu = le PNG) : le studio complète le reste à l'ouverture (`normalizeProjectConfig`).
  - Échec de l'écriture : le QR est quand même renvoyé, avec `X-Myqr-Garde: non`.
- 20/12/2026 (v0.2.1) : contact julioju.com, balise `contact.js` telle que donnée par le propriétaire (bouton flottant par défaut), dans `index.html`. Aucune CSP côté serveur, rien d’autre à ouvrir.

## Routes
| Route | Accès | Rôle |
|---|---|---|
| `GET /api/auth/url`, `GET /auth/callback`, `GET /api/auth/status`, `POST /api/auth/logout` | libre | connexion Discord |
| `GET/POST /api/history`, `POST /api/history/sync`, `DELETE /api/history/:id` | session Discord | historique des QR |
| `GET /api/interne/qr.png` | clé `X-Cle-Interne` | QR simple en PNG (v0.1.0) ; avec `garder=1`, gardé dans l'historique du propriétaire (v0.2.0) |

## Reste à faire
- v0.2.1 : en ligne depuis le 20/12 ; vérifier que le bouton flottant « Me contacter » ne gêne pas le studio au téléphone.
- v0.2.0 : en ligne depuis le 20/12 vers 20 h 28 (déployée par le propriétaire). À voir : une entrée « TV Boucherie · … » dans l'Historique après un vrai QR.
- Rapatrier depuis le PC les commits faits sur le VPS (pas de clé d'écriture ici).
- v0.1.0 en ligne depuis le 20/12 (clé en place, 403 sans clé vu depuis Internet). Attention : après un changement de `.env`, c'est « Déployer » qui reconstruit l'image ; « appliquer » recrée seulement le conteneur.
- Numéro de version dans le pied de page (règle commune aux sites) : pas encore fait.
