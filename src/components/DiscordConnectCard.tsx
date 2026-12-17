import { useEffect, useRef, useState } from 'react';
import { LogOut, Cloud, AlertCircle } from 'lucide-react';

export interface DiscordUser {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
}

export interface DiscordAuthState {
  loading: boolean;
  configured: boolean;
  connected: boolean;
  user: DiscordUser | null;
}

interface DiscordConnectCardProps {
  auth: DiscordAuthState;
  onConnected: () => void;
  onLogout: () => Promise<void>;
  compact?: boolean;
}

function DiscordGlyph({ className = 'w-4 h-4' }: { className?: string }) {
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

export function DiscordConnectCard({
  auth,
  onConnected,
  onLogout,
  compact = false,
}: DiscordConnectCardProps) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSetupNote, setShowSetupNote] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        onConnected();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(event.data.error || 'Connexion Discord annulée.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onConnected]);

  const handleConnect = async () => {
    setError(null);
    if (!auth.configured) {
      setShowSetupNote(true);
      return;
    }
    setConnecting(true);
    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Impossible d’initialiser Discord.');
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=560,height=720');
      if (!popup) {
        setConnecting(false);
        setError(
          'Les popups sont bloquées par votre navigateur. Autorisez-les pour vous connecter avec Discord.'
        );
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        try {
          const statusRes = await fetch('/api/auth/status', {
            credentials: 'include',
          });
          if (statusRes.ok) {
            const statusData = (await statusRes.json()) as {
              connected: boolean;
            };
            if (statusData.connected) onConnected();
          }
        } catch {
          // Ignore transient polling errors
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(
        err instanceof Error ? err.message : 'Erreur lors de la connexion.'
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
              alt={auth.user.username}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full border border-slate-200 object-cover shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#5865F2] text-white flex items-center justify-center shrink-0">
              <DiscordGlyph className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {auth.user.globalName || auth.user.username}
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">
                @{auth.user.username} · Historique synchronisé sur votre compte
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onLogout()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            Sauvegarde cloud avec Discord
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            Connectez votre compte Discord pour retrouver l’historique complet de vos QR codes sur tous vos appareils.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleConnect()}
          disabled={connecting || auth.loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#5865F2] hover:bg-[#4752C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <DiscordGlyph className="w-4 h-4 shrink-0" />
          <span>
            {connecting ? 'Connexion…' : 'Se connecter avec Discord'}
          </span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {showSetupNote && !auth.configured && (
        <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
          <p className="font-semibold text-slate-900">
            Configuration Discord requise (Secrets)
          </p>
          <p>
            Ajoutez <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">DISCORD_CLIENT_ID</code> et{' '}
            <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">DISCORD_CLIENT_SECRET</code> dans{' '}
            <strong>Settings &gt; Secrets</strong>, puis déclarez cette URL de redirection dans votre application Discord :
          </p>
          <p className="font-mono text-[11px] bg-white px-2 py-1 rounded border border-slate-200 break-all">
            {`${window.location.origin}/auth/callback`}
          </p>
        </div>
      )}
    </div>
  );
}
