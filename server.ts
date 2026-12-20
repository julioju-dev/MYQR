import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  DiscordUserProfile,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSession,
} from './server/oauthHelpers.ts';
import {
  StoredQRItem,
  deleteUserHistoryItem,
  mergeUserHistory,
  readUserHistory,
  upsertUserHistoryItem,
} from './server/historyStore.ts';
import { routeQrInterne } from './server/qrInterne.ts';

const DISCORD_AUTHORIZE_URL = 'https://discord.com/api/oauth2/authorize';
const DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token';
const DISCORD_USER_URL = 'https://discord.com/api/users/@me';
const DISCORD_SCOPE = 'identify';

const app = express();
// Trust Nginx reverse proxy (X-Forwarded-Proto: https) for Secure cookies
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function isDiscordConfigured(): boolean {
  return Boolean(
    process.env['DISCORD_CLIENT_ID'] && process.env['DISCORD_CLIENT_SECRET']
  );
}

app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['DISCORD_CLIENT_ID'];
  if (!clientId || !process.env['DISCORD_CLIENT_SECRET']) {
    res.status(500).json({
      error:
        'DISCORD_CLIENT_ID et DISCORD_CLIENT_SECRET ne sont pas configurés dans Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: DISCORD_SCOPE,
    state,
    prompt: 'consent',
  });
  res.json({ url: `${DISCORD_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error =
    typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code =
    typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state =
    typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'État OAuth invalide'));
    return;
  }

  try {
    const tokenResp = await fetch(DISCORD_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['DISCORD_CLIENT_ID'] || '',
        client_secret: process.env['DISCORD_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error || 'Échec de l’échange de jeton Discord');
    }

    const userResp = await fetch(DISCORD_USER_URL, {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });
    if (!userResp.ok) {
      throw new Error('Impossible de récupérer le profil Discord');
    }

    const discordRaw = (await userResp.json()) as {
      id: string;
      username: string;
      global_name?: string | null;
      avatar?: string | null;
    };

    const avatarUrl = discordRaw.avatar
      ? `https://cdn.discordapp.com/avatars/${discordRaw.id}/${discordRaw.avatar}.png?size=128`
      : null;

    const userProfile: DiscordUserProfile = {
      id: discordRaw.id,
      username: discordRaw.username,
      globalName: discordRaw.global_name ?? null,
      avatarUrl,
    };

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSession(sessionId, tokenData.access_token, userProfile);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Discord OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Erreur lors de la connexion Discord'));
  }
});

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  res.json({
    configured: isDiscordConfigured(),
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

// Cloud QR History Endpoints (authenticated by Discord session)
app.get('/api/history', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Non connecté à Discord' });
    return;
  }
  const items = readUserHistory(session.user.id);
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
    res.status(401).json({ error: 'Non connecté à Discord' });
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
  const items = upsertUserHistoryItem(session.user.id, cleanItem);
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
    res.status(401).json({ error: 'Non connecté à Discord' });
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

  const items = mergeUserHistory(session.user.id, cleanItems);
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
    res.status(401).json({ error: 'Non connecté à Discord' });
    return;
  }
  const itemId = String(req.params['id'] || '').slice(0, 80);
  if (!itemId) {
    res.status(400).json({ error: 'Identifiant manquant' });
    return;
  }
  const items = deleteUserHistoryItem(session.user.id, itemId);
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
