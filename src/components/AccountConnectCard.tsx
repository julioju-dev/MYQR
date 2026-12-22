import { useEffect, useRef, useState } from 'react';
import { LogOut, Cloud, AlertCircle } from 'lucide-react';

export type AuthProvider = 'google' | 'github' | 'discord';

export interface AccountUser {
  provider: AuthProvider;
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
}

export interface AuthState {
  loading: boolean;
  /** Fournisseurs réglés sur le serveur : les autres n'ont pas de bouton. */
  providers: AuthProvider[];
  connected: boolean;
  user: AccountUser | null;
}

interface AccountConnectCardProps {
  auth: AuthState;
  onConnected: () => void;
  onLogout: () => Promise<void>;
  compact?: boolean;
}

const PROVIDER_NAMES: Record<AuthProvider, string> = {
  google: 'Google',
  github: 'GitHub',
  discord: 'Discord',
};

const PROVIDER_STYLES: Record<AuthProvider, string> = {
  google: 'text-slate-900 bg-white border-slate-300 hover:bg-slate-50',
  github: 'text-white bg-slate-900 border-slate-900 hover:bg-slate-800',
  discord: 'text-white bg-[#5865F2] border-[#5865F2] hover:bg-[#4752C4]',
};

// Même nom que dans server/oauthHelpers.ts
const OAUTH_CHANNEL = 'myqr-oauth';

function DiscordGlyph({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

function GoogleGlyph({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function GitHubGlyph({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function ProviderGlyph({ provider }: { provider: AuthProvider }) {
  const className = 'w-4 h-4 shrink-0';
  if (provider === 'google') return <GoogleGlyph className={className} />;
  if (provider === 'github') return <GitHubGlyph className={className} />;
  return <DiscordGlyph className={className} />;
}

export function AccountConnectCard({
  auth,
  onConnected,
  onLogout,
  compact = false,
}: AccountConnectCardProps) {
  const [connecting, setConnecting] = useState<AuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const attemptRef = useRef(false);
  const pollTimerRef = useRef<number | null>(null);
  const onConnectedRef = useRef(onConnected);
  onConnectedRef.current = onConnected;

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    // La réponse peut arriver par les deux voies : seule la première compte.
    const handleResult = (data: unknown) => {
      const result = data as { type?: string; error?: string } | null;
      if (
        !attemptRef.current ||
        (result?.type !== 'OAUTH_AUTH_SUCCESS' && result?.type !== 'OAUTH_AUTH_ERROR')
      ) {
        return;
      }
      attemptRef.current = false;
      stopPolling();
      popupRef.current = null;
      setConnecting(null);
      if (result.type === 'OAUTH_AUTH_SUCCESS') {
        setError(null);
        onConnectedRef.current();
      } else {
        setError(result.error || 'Connexion annulée.');
      }
    };
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      handleResult(event.data);
    };

    window.addEventListener('message', handleMessage);
    const channel =
      'BroadcastChannel' in window ? new BroadcastChannel(OAUTH_CHANNEL) : null;
    if (channel) channel.onmessage = (event) => handleResult(event.data);
    return () => {
      window.removeEventListener('message', handleMessage);
      channel?.close();
      stopPolling();
    };
  }, []);

  const handleConnect = async (provider: AuthProvider) => {
    setError(null);
    stopPolling();
    // Ouverte tout de suite, pendant le clic : sinon certains téléphones la bloquent.
    const popup = window.open('', 'oauth_popup', 'width=560,height=720');
    if (!popup) {
      setError(
        'Votre navigateur bloque la fenêtre de connexion. Autorisez les fenêtres surgissantes pour ce site, puis réessayez.'
      );
      return;
    }
    popupRef.current = popup;
    attemptRef.current = true;
    setConnecting(provider);
    try {
      const response = await fetch(`/api/auth/url/${provider}`, {
        credentials: 'include',
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Connexion indisponible pour le moment.');
      }
      popup.location.href = data.url;

      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        // Fenêtre fermée, ou lien coupé par le fournisseur : dans ce cas la réponse arrivera par le canal.
        stopPolling();
        setConnecting(null);
        try {
          const statusRes = await fetch('/api/auth/status', {
            credentials: 'include',
          });
          if (statusRes.ok) {
            const statusData = (await statusRes.json()) as {
              connected: boolean;
            };
            if (statusData.connected && attemptRef.current) {
              attemptRef.current = false;
              onConnectedRef.current();
            }
          }
        } catch {
          // Ignore transient polling errors
        }
      }, 500);
    } catch (err) {
      popup.close();
      popupRef.current = null;
      attemptRef.current = false;
      setConnecting(null);
      setError(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : 'Connexion impossible : vérifiez votre accès à Internet.'
      );
    }
  };

  if (auth.connected && auth.user) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl ${
          compact ? 'px-3.5 py-2.5' : 'px-5 py-4'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {auth.user.avatarUrl ? (
            <img
              src={auth.user.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full border border-slate-200 object-cover shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full border border-slate-200 bg-white text-slate-900 flex items-center justify-center shrink-0">
              <ProviderGlyph provider={auth.user.provider} />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {auth.user.globalName || auth.user.username}
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">
                Compte {PROVIDER_NAMES[auth.user.provider]} · Historique synchronisé sur ce compte
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onLogout()}
          className="inline-flex items-center gap-1.5 min-h-11 sm:min-h-0 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Déconnexion</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`bg-white border border-slate-200 rounded-xl ${
        compact ? 'px-4 py-3' : 'p-5'
      } space-y-3`}
    >
      <div>
        <p className="text-sm font-semibold text-slate-900">
          Retrouver vos QR codes sur tous vos appareils
        </p>
        <p className="text-xs text-slate-600 mt-0.5">
          {auth.loading || auth.providers.length > 0
            ? 'Connectez-vous pour enregistrer votre historique en ligne, y compris les QR codes déjà gardés dans ce navigateur. Chaque service ouvre un compte séparé : reprenez toujours le même.'
            : 'La connexion n’est pas disponible pour le moment. Vos QR codes restent gardés dans ce navigateur.'}
        </p>
      </div>

      {auth.providers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {auth.providers.map((provider) => (
            <button
              key={provider}
              type="button"
              onClick={() => void handleConnect(provider)}
              disabled={connecting !== null || auth.loading}
              className={`flex-1 min-w-[180px] min-h-11 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${PROVIDER_STYLES[provider]}`}
            >
              <ProviderGlyph provider={provider} />
              <span>
                {connecting === provider
                  ? 'Connexion…'
                  : `Continuer avec ${PROVIDER_NAMES[provider]}`}
              </span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
