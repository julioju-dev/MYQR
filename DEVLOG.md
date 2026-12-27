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
- 22/12/2026 (v0.3.0) : demande du propriétaire, connexion avec GitHub, Google et Discord sur tous ses projets.
  - `server/fournisseurs.ts` : les trois fournisseurs (OAuth2 « code » à la main, pas de dépendance). `server/oauthHelpers.ts` garde états, sessions et page de retour.
  - Un fournisseur = un compte (comme Beamly) : pas d'e-mail demandé, donc pas de rattachement possible, et c'est dit dans l'interface.
  - Compte = (fournisseur, identifiant numérique). Un dossier par fournisseur ; `discord_history` reste tel quel, aucune migration, retour à la v0.2.1 possible (elle ignore les deux autres dossiers).
  - État à usage unique lié au navigateur ET au fournisseur, PKCE S256 pour Google et GitHub, cookies en `SameSite=Lax` (avant : `None`, utile seulement dans le cadre d'AI Studio), `Secure` dès que `APP_URL` est en https.
  - Le jeton d'accès n'est plus gardé en mémoire : il ne servait qu'à lire le profil.
  - La page de retour prévient le site par `postMessage` et par `BroadcastChannel`, au cas où un fournisseur coupe le lien entre les fenêtres. La fenêtre s'ouvre pendant le clic, avant l'appel réseau, pour ne pas être bloquée au téléphone.
  - Adresse de retour Discord et `/api/auth/url` (sans fournisseur) inchangées. Route interne inchangée.
- 27/12/2026 (v0.4.0) : forme de modules « ? » (`question`), demandée par le propriétaire.
  - Un seul tracé (`questionMarkPath`) pour le canvas (`Path2D`) et le SVG. Pas de police : même dessin partout. Le centre du module reste plein, c'est là que les lecteurs regardent.
  - Les repères d'alignement restent pleins avec cette forme (`isAlignmentModule`) : sans cela, jsQR lisait 0 code sur 16.
  - Pas de « ? » pour la pupille des coins : elle doit rester pleine pour que le QR soit trouvé.
- 27/12/2026 (v0.4.1) : repères pleins aussi pour « Points » et « Losange » (`SHAPES_WITH_SOLID_MARKS`). Lecture par jsQR : 3/16 et 0/16 avant, 16/16 après.
- 27/12/2026 (v0.4.2) : repères pleins pour toutes les formes, la liste `SHAPES_WITH_SOLID_MARKS` est retirée. « Arrondi » et « Barres » : 14/16 avant, 16/16 après.
- 27/12/2026 (v0.5.0) : pupille « ? » (`eyePupilShape: 'question'`) et `eyeQuestionColor` (facultatif, les anciens QR n'en ont pas).
  - `getEyeQuestionColor` limite l'écart de gris avec la pupille à 17 % de l'écart pupille / fond : au-delà, jsQR et ZXing ne reconnaissent plus le coin. À 20 %, ZXing perdait 1 QR sur 8.
  - Écartés, illisibles : « ? » contrasté, pupille en forme de « ? », cadre en « ? ».
- 27/12/2026 (v0.5.1) : `src/utils/qrDecoder.ts`, jsQR puis ZXing si échec. `zxing-wasm` figé en 3.1.9 ; le `.wasm` est servi par Vite (`?url`) au lieu du CDN par défaut. `verifyQRScannability` devient asynchrone, l'aperçu ignore un résultat périmé. `bun.lock` n'est pas mis à jour (l'image Docker installe avec npm, sans lui).
- 27/12/2026 (v0.6.0) : éditeur au téléphone et personnalisation.
  - `src/utils/qrShapes.ts` : un seul tracé par forme, pour le canvas, le SVG et les vignettes des boutons. Palettes et « Surprends-moi » dans `src/data/palettes.ts`.
  - Nouveaux réglages facultatifs dans `QRStyleConfig` : les anciens QR s'ouvrent sans changement.
  - Taille réglable refusée pour Barres, Colonnes, Fluide (points collés) et « ? » (2 lectures sur 3 à 85 %).
  - Section `export` : seulement au téléphone ; sur grand écran elle équivaut à `style`.
  - contact.js pose son bouton directement dans `<body>` : il est caché par `body[data-editor]` sous 1024 px.
  - `.gitignore` : `data/` devient `/data/`, sinon `src/data/` était ignoré.
- 27/12/2026 (v0.6.1) : corrections du rapport de test de Claude dans Chrome.
  - `Modal.tsx` (`<dialog>` natif) pour toutes les fenêtres.
  - `labelOutline.ts` : `opentype.js` et une police `@fontsource` (figée en 5.2.8, la 6 n'a plus de `.woff`) chargés seulement à l'export SVG d'un cadre avec texte.
  - Repères d'alignement entiers dessinés comme les coins ; entamés par un logo, ils restent en carrés.
  - `verification.level` (`ok`, `warn`, `bad`) : un QR décodé peut être `bad` si le contraste est sous 3.
  - Bouton de contact : `position: static` imposé par `index.css` sur `body > button`.
- 27/12/2026 (v0.6.2) : `pdfExport.ts`, texte retourné du chevalet placé à la main, car jsPDF ignore l'angle quand il centre.

## Routes
| Route | Accès | Rôle |
|---|---|---|
| `GET /api/auth/url/:fournisseur` (`google`, `github`, `discord` ; sans fournisseur : Discord) | libre | départ de la connexion |
| `GET /auth/callback` (Discord), `/auth/callback/google`, `/auth/callback/github` | état à usage unique | retour de la connexion |
| `GET /api/auth/status`, `POST /api/auth/logout` | libre | état de la connexion, déconnexion |
| `GET/POST /api/history`, `POST /api/history/sync`, `DELETE /api/history/:id` | session | historique des QR |
| `GET /api/interne/qr.png` | clé `X-Cle-Interne` | QR simple en PNG (v0.1.0) ; avec `garder=1`, gardé dans l'historique du propriétaire (v0.2.0) |

## Reste à faire
- v0.6.0 (en ligne le 27/12/2026) : à essayer sur un vrai téléphone (éditeur, partage, scan).
- v0.5.0 (en ligne le 27/12/2026) : scanner un QR de chaque forme avec un téléphone.
- v0.3.0 : créer les applications Google et GitHub, remplir `.env`, « Déployer », puis essayer les trois boutons en vrai (ordinateur et téléphone).
- Pas de bouton pour supprimer tout son compte d'un coup : les QR s'effacent un par un dans l'Historique.
- v0.2.0 : en ligne depuis le 20/12 vers 20 h 28 (déployée par le propriétaire). À voir : une entrée « TV Boucherie · … » dans l'Historique après un vrai QR.
- Rapatrier depuis le PC les commits faits sur le VPS (pas de clé d'écriture ici).
- v0.1.0 en ligne depuis le 20/12 (clé en place, 403 sans clé vu depuis Internet). Attention : après un changement de `.env`, c'est « Déployer » qui reconstruit l'image ; « appliquer » recrée seulement le conteneur.
- Numéro de version dans le pied de page (règle commune aux sites) : pas encore fait.

- 22/12/2026 : v0.3.1. `.env*` exclu de Git et de Docker (sauf `.env.example`) : le Panneau crée des copies `.env.bak-…` avec des secrets.
