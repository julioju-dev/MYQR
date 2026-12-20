# DEVLOG — MyQr

## Décisions
- 17/12/2026 : projet venu d'AI Studio, cloné dans `~/myqr` sur le VPS ; Dockerfile (Node 22, `server.ts` mis en un seul `server.mjs` par esbuild), compose (`myqr-web`, réseau `web`, aucun port publié), site Caddy `myqr.caddy`. Commit `01cde1c` resté sur le VPS : pas de clé d'écriture GitHub pour ce dépôt, à rapatrier depuis le PC.
- 20/12/2026 (v0.1.0) : route interne `GET /api/interne/qr.png` pour TV Boucherie (l'éditeur d'affiches crée un QR « fabriqué par MyQr »). Fichier `server/qrInterne.ts`.
  - Le dessin stylé reste dans le navigateur (`src/utils/qrRenderer.ts`, canvas) : la route ne fait qu'un QR simple, `QRCode.toBuffer` (dépendance `qrcode` déjà là). Pas de canvas côté serveur, pas de nouvelle dépendance.
  - Relecture avant envoi : le PNG est décodé avec `pngjs` (déjà installé avec `qrcode`, types déclarés dans `server/pngjs.d.ts`) puis lu par `jsqr`. Le texte relu doit être identique (ou les mêmes octets UTF-8).
  - Clé `MYQR_CLE_INTERNE` (en-tête `X-Cle-Interne`) : empreintes SHA-256 comparées par `crypto.timingSafeEqual` (longueurs égales). Pas de clé configurée → 503, pour qu'une erreur de configuration se voie.
  - Schémas refusés : `javascript:`, `data:`, `vbscript:`, `file:`, `blob:`, `intent:` ; caractères de contrôle refusés (sauf tabulation et retour à la ligne). Le reste passe comme « texte simple » (un texte comme « Prix: 12 € » doit rester possible).
  - Test : `npm test` construit `server.mjs` comme le Dockerfile et lance le vrai serveur dans un dossier temporaire (le `.env` du projet n'est pas lu).

## Routes
| Route | Accès | Rôle |
|---|---|---|
| `GET /api/auth/url`, `GET /auth/callback`, `GET /api/auth/status`, `POST /api/auth/logout` | libre | connexion Discord |
| `GET/POST /api/history`, `POST /api/history/sync`, `DELETE /api/history/:id` | session Discord | historique des QR |
| `GET /api/interne/qr.png` | clé `X-Cle-Interne` | QR simple en PNG (v0.1.0) |

## Reste à faire
- Rapatrier depuis le PC les commits faits sur le VPS (pas de clé d'écriture ici).
- v0.1.0 en ligne depuis le 20/12 (clé en place, 403 sans clé vu depuis Internet). Attention : après un changement de `.env`, c'est « Déployer » qui reconstruit l'image ; « appliquer » recrée seulement le conteneur.
- Numéro de version dans le pied de page (règle commune aux sites) : pas encore fait.
