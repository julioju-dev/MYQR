import { useState } from 'react';
import { Trash2, FolderOpen, Search, Plus } from 'lucide-react';
import { SavedQRProject } from '../types/qr';
import { getPayloadSummary } from '../utils/qrPayload';
import { DiscordAuthState, DiscordConnectCard } from './DiscordConnectCard';

interface HistoryViewProps {
  items: SavedQRProject[];
  auth: DiscordAuthState;
  onConnected: () => void;
  onLogout: () => Promise<void>;
  onLoad: (project: SavedQRProject) => void;
  onDelete: (id: string) => void;
  onGoToEditor: () => void;
}

export function HistoryView({
  items,
  auth,
  onConnected,
  onLogout,
  onLoad,
  onDelete,
  onGoToEditor,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const summary = getPayloadSummary(item.content).toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      summary.includes(q) ||
      item.content.type.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Historique des créations
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            {auth.connected
              ? 'Vos QR codes sont sauvegardés sur votre compte Discord et disponibles à chaque connexion.'
              : 'Vos QR codes sont conservés localement dans votre navigateur. Connectez Discord pour les synchroniser.'}
          </p>
        </div>

        {items.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un QR code..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
          </div>
        )}
      </div>

      <DiscordConnectCard
        auth={auth}
        onConnected={onConnected}
        onLogout={onLogout}
      />

      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center max-w-lg mx-auto">
          <h2 className="text-lg font-semibold text-slate-900">
            Aucun QR code sauvegardé
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Cliquez sur « Sauvegarder » sous l’aperçu dans l’éditeur pour archiver vos créations et les modifier plus tard.
          </p>
          <button
            type="button"
            onClick={onGoToEditor}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Créer un QR code</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-600">
            Aucun résultat ne correspond à « {query} ».
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const formattedDate = new Date(item.updatedAt).toLocaleDateString(
              'fr-FR',
              {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }
            );
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="studio-grid-bg p-6 flex items-center justify-center border-b border-slate-200/80">
                  {item.previewDataUrl ? (
                    <img
                      src={item.previewDataUrl}
                      alt={item.name}
                      className="w-36 h-36 object-contain rounded-lg shadow-xs bg-white"
                    />
                  ) : (
                    <div className="w-36 h-36 rounded-lg bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                      Aperçu indisponible
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="uppercase">{item.content.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formattedDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>Niveau {item.style.errorCorrection}</span>
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-slate-900 truncate">
                      {item.name}
                    </h2>
                    <p className="mt-1 text-xs font-mono text-slate-600 truncate">
                      {getPayloadSummary(item.content)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoad(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Ouvrir dans l’éditeur</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Supprimer ${item.name}`}
                      className="p-2 text-slate-500 hover:text-red-600 bg-white border border-slate-200 hover:border-red-200 rounded-lg transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
