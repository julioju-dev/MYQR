# MyQr — studio de QR codes

Studio en ligne pour fabriquer des QR codes stylés (couleurs, logos, image de fond, cadre, export PNG / PDF, planche d'impression), avec un historique lié à un compte Google, GitHub ou Discord.
En ligne sur https://myqr.julioju.com (conteneur `myqr-web`, réseau Docker `web`, derrière le Caddy partagé).

## État réel (code v0.6.2 ; site v0.6.1, 27/12/2026)

| Fonction | État |
|---|---|
| Studio dans le navigateur (styles, logos, fond, export) | en ligne depuis le 17/12/2026 ; pas revérifié à l'écran dans cette version |
| Forme de modules « ? » (v0.4.0) | lue 16 fois sur 16 par jsQR à 600 px, moins bien en dessous de 300 px ; en ligne le 27/12/2026, vue dans Chrome, pas essayée avec un téléphone |
| « ? » dans les coins et sa couleur (v0.5.0) | en ligne le 27/12/2026, vu dans Chrome et lu par le studio ; pas essayé avec un téléphone |
| Éditeur au téléphone : aperçu collé en haut, onglets en bas (v0.6.0) | fonctionne en essai (Chromium à la taille d’un téléphone) ; en ligne le 27/12/2026, pas essayé sur un vrai téléphone |
| Nouvelles formes, coins, ambiances, mélange de couleurs, cadres et polices (v0.6.0) | 76 combinaisons essayées, toutes lues par les deux lecteurs ; en ligne le 27/12/2026 |
| « Rendre lisible » (v0.6.0) | fonctionne en essai ; en ligne le 27/12/2026 |
| Planche PDF au téléphone, déplacement du logo, alerte couleurs pâles, texte du SVG en tracés (v0.6.1) | en ligne le 27/12/2026, vu dans Chromium ; pas essayé sur un vrai téléphone |
| Chevalet PDF, texte du verso centré (v0.6.2) | fonctionne en essai ; pas encore en ligne, pas imprimé |
| « Partager l’image » (v0.6.0) | à vérifier sur un vrai téléphone |
| Vérification par deux lecteurs, jsQR puis ZXing (v0.5.1) | fonctionne en essai, pupille ronde comprise ; en ligne le 27/12/2026 |
| Formes « Points » et « Losange » (corrigées en v0.4.1) | lues 16 fois sur 16 par la vérification du studio ; en ligne le 27/12/2026, pas essayées avec un téléphone |
| Formes « Arrondi » et « Barres » (corrigées en v0.4.2) | lues 16 fois sur 16 par la vérification du studio ; en ligne le 27/12/2026, pas essayées avec un téléphone |
| Connexion Google et GitHub (v0.3.0) | testée avec de faux fournisseurs seulement ; en ligne le 22/12/2026, pas essayée en vrai ; demande des identifiants dans `.env` |
| Connexion Discord et historique sur le serveur (`data/`) | en ligne depuis le 17/12/2026 (identifiants Discord dans `.env`) ; code revu en v0.3.0 (testé avec un faux Discord), pas réessayé en vrai |
| Route interne `GET /api/interne/qr.png` (QR simple pour les autres applis du serveur, ex. TV Boucherie) | fonctionne en test automatique (10 tests sur le serveur construit) ; en ligne depuis le 20/12 (403 sans clé vu depuis Internet) |
| QR de TV Boucherie gardés dans l’historique (v0.2.0) | fonctionne en test automatique et en essai local de bout en bout ; en ligne depuis le 20/12 ; pas encore vu dans l’onglet Historique |
| Bouton « Me contacter » (contact.js de julioju.com, v0.2.1) | en ligne depuis le 20/12 (balise vue sur la page servie) ; clic pas essayé par Claude |

## Configuration (`.env`, jamais dans Git)
- `APP_URL` : adresse publique, sert à construire les adresses de retour.
- Connexion : chaque fournisseur est facultatif. Sans ses deux valeurs, son bouton n'apparaît pas et ses routes répondent 404.

| Fournisseur | Variables | Adresse de retour à déclarer chez lui |
|---|---|---|
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `https://myqr.julioju.com/auth/callback/google` |
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | `https://myqr.julioju.com/auth/callback/github` |
| Discord | `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | `https://myqr.julioju.com/auth/callback` (inchangée) |

- `MYQR_CLE_INTERNE` (depuis v0.1.0) : clé partagée avec les applis qui appellent la route interne. Sans elle, la route répond 503. Après l'avoir ajoutée ou changée : **« Déployer »** dans le panel (pas « Redémarrer » : Docker ne relit le `.env` qu'en recréant le conteneur).
- `MYQR_COMPTE_DISCORD` (depuis v0.2.0) : identifiant Discord (chiffres) du compte dont l'historique reçoit les QR créés depuis TV Boucherie. Sans lui, les QR sont faits mais pas gardés.

## Comptes et historiques
- Un fournisseur = un compte : se connecter avec Google puis avec Discord ouvre deux historiques différents. L'e-mail n'est pas demandé, donc rien n'est rapproché automatiquement.
- À la connexion, les QR codes gardés dans le navigateur sont copiés dans le compte choisi.
- Fichiers : `data/discord_history/` (inchangé), `data/google_history/`, `data/github_history/`, un fichier par identifiant.
- Lu chez le fournisseur : identifiant, nom, image de profil. Gardé sur le serveur : l'historique seulement ; le nom et l'image restent en mémoire le temps de la session (7 jours au plus, perdue au redémarrage).
- Les QR créés depuis TV Boucherie vont dans l'historique **Discord** de `MYQR_COMPTE_DISCORD` : se connecter avec Discord pour les voir.

## Route interne `GET /api/interne/qr.png`
- En-tête `X-Cle-Interne` = `MYQR_CLE_INTERNE` (comparaison en temps constant). Clé absente côté serveur : 503 ; mauvaise clé : 403.
- Paramètres : `texte` (1 à 500 caractères ; `https://`, `http://`, `tel:`, `mailto:` ou texte simple ; `javascript:`, `data:`, `file:`… refusés), `taille` (256 à 1024, 600 par défaut), `couleur` et `fond` (`#RRGGBB`, noir sur blanc par défaut), `niveau` (L, M, Q, H ; M par défaut).
- Réponse : PNG, `Cache-Control: no-store`. L'image est relue avec jsQR avant d'être envoyée ; si elle ne se relit pas : 422. Paramètre invalide : 400 avec un message clair.
- `garder=1` + `ref` (lettres, chiffres, `-`, `_`, 60 au plus) + `nom` (80 caractères au plus) : le QR est aussi gardé dans l'historique de `MYQR_COMPTE_DISCORD`, sous « TV Boucherie · nom », identifiant `tvb-<ref>` (refaire le QR d'une affiche remplace son entrée). En-tête de réponse `X-Myqr-Garde: oui` ou `non`. Sans `garder=1`, rien n'est enregistré.
- Prévue pour un appel par le réseau Docker `web` (`http://myqr-web:3000`). Elle répond aussi par `myqr.julioju.com`, mais seulement avec la clé.

## Commandes
```bash
npm install
npm run lint     # types
npm run build    # site (dist/)
npm test         # construit server.mjs, teste la connexion (faux fournisseurs) et la route interne
```
Déploiement : depuis le panel (julioju.com/panel, bouton « Déployer »), pas de `docker compose` à la main.

Versions : voir [versions/README.md](versions/README.md). Journal des décisions : [DEVLOG.md](DEVLOG.md).
