import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  isSecureSite,
  renderOAuthCallbackHtml,
  saveSession,
} from './server/oauthHelpers.ts';
import {
  FOURNISSEURS,
  type Fournisseur,
  NOMS_FOURNISSEURS,
  adresseAutorisation,
  estFournisseur,
  fournisseursActifs,
  lireProfil,
} from './server/fournisseurs.ts';
import {
  type StoredQRItem,
  deleteUserHistoryItem,
  mergeUserHistory,
  readUserHistory,
  upsertUserHistoryItem,
} from './server/historyStore.ts';
import { routeQrInterne } from './server/qrInterne.ts';

const app = express();
// Trust Nginx reverse proxy (X-Forwarded-Proto: https) for Secure cookies
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isSecureSite(),
  sameSite: 'lax' as const,
  path: '/',
};

const STATE_COOKIE_BASE = { ...BASE_COOKIE_OPTIONS, path: '/auth/callback' };

// Sans fournisseur dans l'adresse : Discord (pages déjà ouvertes avant la v0.3.0).
app.get('/api/auth/url/:provider?', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const provider = req.params['provider'] ?? 'discord';
  if (!estFournisseur(provider) || !fournisseursActifs().includes(provider)) {
    res.status(404).json({ error: 'Ce moyen de connexion n’est pas disponible.' });
    return;
  }
  const { state, nonce, verifier } = createOAuthState(provider);
  const url = adresseAutorisation(provider, getRedirectUri(provider), state, verifier);
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });
  res.json({ url });
});

async function retourConnexion(
  provider: Fournisseur,
  req: express.Request,
  res: express.Response
): Promise<void> {
  // Le code est dans l'adresse de cette page : ni cache, ni Referer.
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  if (!fournisseursActifs().includes(provider)) {
    res.status(404).type('text').send('Ce moyen de connexion n’est pas disponible.');
    return;
  }
  const { nom } = FOURNISSEURS[provider];
  const lire = (cle: string) =>
    typeof req.query[cle] === 'string' ? (req.query[cle] as string) : undefined;
  const echec = (statut: number, message: string) => {
    res.status(statut).type('html').send(renderOAuthCallbackHtml(provider, message));
  };

  const etat = consumeOAuthState(
    provider,
    lire('state'),
    req.cookies?.[STATE_COOKIE_NAME] as string | undefined
  );
  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);
  if (!etat) {
    echec(400, 'La demande de connexion a expiré ou ne vient pas de ce navigateur.');
    return;
  }
  const code = lire('code');
  if (lire('error') || !code) {
    echec(400, `Connexion avec ${nom} annulée ou refusée.`);
    return;
  }

  try {
    const user = await lireProfil(provider, code, getRedirectUri(provider), etat.verifier);
    deleteSession(req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSession(sessionId, user);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(provider));
  } catch (err) {
    console.error(
      `Connexion ${provider} ratée :`,
      err instanceof Error ? err.message : 'erreur inconnue'
    );
    echec(502, `${nom} ne répond pas correctement pour le moment.`);
  }
}

for (const provider of NOMS_FOURNISSEURS) {
  app.get(FOURNISSEURS[provider].retour, (req, res) => {
    void retourConnexion(provider, req, res);
  });
}
app.get('/auth/callback/*', (_req, res) => {
  res.status(404).type('text').send('Page introuvable.');
});

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  const providers = fournisseursActifs();
  res.set('Cache-Control', 'no-store');
  res.json({
    providers,
    // Lu par les pages ouvertes avant la v0.3.0, qui ne connaissent que Discord.
    configured: providers.includes('discord'),
    connected: Boolean(session),
    user: session ? session.user : null,
  });
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Origine refusée' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// QR simple pour les autres applis du serveur (réseau Docker « web »), clé MYQR_CLE_INTERNE
app.get('/api/interne/qr.png', (req, res) => {
  void routeQrInterne(req, res);
});

// Cloud QR History Endpoints (session Google, GitHub ou Discord)
app.get('/api/history', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Non connecté' });
    return;
  }
  const items = readUserHistory(session.user);
  res.json({ items });
});

app.post('/api/history', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Origine refusée' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Non connecté' });
    return;
  }
  const body = req.body as Partial<StoredQRItem>;
  if (!body || typeof body.id !== 'string' || typeof body.name !== 'string') {
    res.status(400).json({ error: 'Données QR invalides' });
    return;
  }
  const cleanItem: StoredQRItem = {
    id: body.id.slice(0, 80),
    name: body.name.slice(0, 120),
    content: body.content,
    style: body.style,
    logos: body.logos,
    bgImage: body.bgImage,
    outerFrame: body.outerFrame,
    updatedAt:
      typeof body.updatedAt === 'string'
        ? body.updatedAt
        : new Date().toISOString(),
    previewDataUrl:
      typeof body.previewDataUrl === 'string' &&
      body.previewDataUrl.startsWith('data:image/png;base64,')
        ? body.previewDataUrl
        : undefined,
  };
  const items = upsertUserHistoryItem(session.user, cleanItem);
  res.json({ items });
});

app.post('/api/history/sync', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Origine refusée' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Non connecté' });
    return;
  }
  const rawItems = Array.isArray(req.body?.items)
    ? (req.body.items as Partial<StoredQRItem>[])
    : [];
  const cleanItems: StoredQRItem[] = rawItems
    .filter(
      (b): b is Partial<StoredQRItem> & { id: string; name: string } =>
        Boolean(b && typeof b.id === 'string' && typeof b.name === 'string')
    )
    .slice(0, 40)
    .map((b) => ({
      id: b.id.slice(0, 80),
      name: b.name.slice(0, 120),
      content: b.content,
      style: b.style,
      logos: b.logos,
      bgImage: b.bgImage,
      outerFrame: b.outerFrame,
      updatedAt:
        typeof b.updatedAt === 'string' ? b.updatedAt : new Date().toISOString(),
      previewDataUrl:
        typeof b.previewDataUrl === 'string' &&
        b.previewDataUrl.startsWith('data:image/png;base64,')
          ? b.previewDataUrl
          : undefined,
    }));

  const items = mergeUserHistory(session.user, cleanItems);
  res.json({ items });
});

app.delete('/api/history/:id', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Origine refusée' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Non connecté' });
    return;
  }
  const itemId = String(req.params['id'] || '').slice(0, 80);
  if (!itemId) {
    res.status(400).json({ error: 'Identifiant manquant' });
    return;
  }
  const items = deleteUserHistoryItem(session.user, itemId);
  res.json({ items });
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
