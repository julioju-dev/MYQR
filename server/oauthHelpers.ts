import crypto from 'node:crypto';
import { FOURNISSEURS, type Fournisseur, type UserProfile } from './fournisseurs.ts';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  provider: Fournisseur;
  nonceHash: string;
  verifier: string;
  expiresAt: number;
}

interface SessionEntry {
  user: UserProfile;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthPendingStates?: Map<string, PendingStateEntry>;
  __oauthSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__oauthPendingStates ??= new Map());
const sessions = (globalStore.__oauthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const OAUTH_CHANNEL = 'myqr-oauth';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin());
}

export function isSecureSite(): boolean {
  return getAppUrl().startsWith('https:');
}

export function getRedirectUri(provider: Fournisseur): string {
  return `${getAppUrl()}${FOURNISSEURS[provider].retour}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(provider: Fournisseur): {
  state: string;
  nonce: string;
  verifier: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const verifier = crypto.randomBytes(32).toString('base64url');
  pendingStates.set(state, {
    provider,
    verifier,
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce, verifier };
}

/** État à usage unique, lié au navigateur (cookie) et au fournisseur. Renvoie le secret PKCE, ou null. */
export function consumeOAuthState(
  provider: Fournisseur,
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { verifier: string } | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now() || entry.provider !== provider) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const same =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);
  return same ? { verifier: entry.verifier } : null;
}

export function saveSession(
  sessionId: string,
  user: UserProfile
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    user,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getSession(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

/**
 * Page de retour affichée dans la fenêtre surgissante. Elle prévient la page MyQr par postMessage,
 * et aussi par BroadcastChannel : un fournisseur peut couper le lien « opener » (en-tête COOP).
 * `error` est toujours un message écrit par nous, jamais un texte reçu dans l'adresse.
 */
export function renderOAuthCallbackHtml(provider: Fournisseur, error?: string): string {
  const { nom } = FOURNISSEURS[provider];
  const payload = error
    ? { type: 'OAUTH_AUTH_ERROR', error }
    : { type: 'OAUTH_AUTH_SUCCESS' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = error
    ? `${error} Vous pouvez fermer cette fenêtre et réessayer.`
    : `Connexion avec ${nom} réussie. Cette fenêtre va se fermer automatiquement.`;

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Connexion ${nom} — MyQr</title>
  </head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <p>${statusText}</p>
    <p><a href="/">Revenir à MyQr</a></p>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) window.opener.postMessage(msg, window.location.origin);
        if (window.BroadcastChannel) {
          new BroadcastChannel('${OAUTH_CHANNEL}').postMessage(msg);
        }
        setTimeout(function () {
          window.close();
          // Pas une fenêtre surgissante : elle reste ouverte, on revient au site.
          if (msg.type === 'OAUTH_AUTH_SUCCESS') {
            setTimeout(function () { window.location.replace('/'); }, 400);
          }
        }, 100);
      })();
    </script>
  </body>
</html>`;
}
