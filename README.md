# MyQr — studio de QR codes

Studio en ligne pour fabriquer des QR codes stylés (couleurs, logos, image de fond, cadre, export PNG / PDF, planche d'impression), avec un historique lié à un compte Discord.
En ligne sur https://myqr.julioju.com (conteneur `myqr-web`, réseau Docker `web`, derrière le Caddy partagé).

## État réel (v0.1.0, 20/12/2026)

| Fonction | État |
|---|---|
| Studio dans le navigateur (styles, logos, fond, export) | en ligne depuis le 17/12/2026 ; pas revérifié à l'écran dans cette version |
| Connexion Discord et historique sur le serveur (`data/`) | en ligne depuis le 17/12/2026 (identifiants Discord dans `.env`) ; pas revérifié dans cette version |
| Route interne `GET /api/interne/qr.png` (QR simple pour les autres applis du serveur, ex. TV Boucherie) | fonctionne en test automatique (7 tests sur le serveur construit) ; **pas encore en ligne** (il faut la clé `MYQR_CLE_INTERNE` dans `.env` puis « Déployer » depuis le panel) |

## Configuration (`.env`, jamais dans Git)
- `APP_URL`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` : connexion Discord.
- `MYQR_CLE_INTERNE` (depuis v0.1.0) : clé partagée avec les applis qui appellent la route interne. Sans elle, la route répond 503. Après l'avoir ajoutée ou changée : **« Déployer »** dans le panel (pas « Redémarrer » : Docker ne relit le `.env` qu'en recréant le conteneur).

## Route interne `GET /api/interne/qr.png`
- En-tête `X-Cle-Interne` = `MYQR_CLE_INTERNE` (comparaison en temps constant). Clé absente côté serveur : 503 ; mauvaise clé : 403.
- Paramètres : `texte` (1 à 500 caractères ; `https://`, `http://`, `tel:`, `mailto:` ou texte simple ; `javascript:`, `data:`, `file:`… refusés), `taille` (256 à 1024, 600 par défaut), `couleur` et `fond` (`#RRGGBB`, noir sur blanc par défaut), `niveau` (L, M, Q, H ; M par défaut).
- Réponse : PNG, `Cache-Control: no-store`. L'image est relue avec jsQR avant d'être envoyée ; si elle ne se relit pas : 422. Paramètre invalide : 400 avec un message clair. Rien n'est enregistré.
- Prévue pour un appel par le réseau Docker `web` (`http://myqr-web:3000`). Elle répond aussi par `myqr.julioju.com`, mais seulement avec la clé.

## Commandes
```bash
npm install
npm run lint     # types
npm run build    # site (dist/)
npm test         # construit server.mjs et teste la route interne
```
Déploiement : depuis le panel (julioju.com/panel, bouton « Déployer »), pas de `docker compose` à la main.

Versions : voir [versions/README.md](versions/README.md). Journal des décisions : [DEVLOG.md](DEVLOG.md).
