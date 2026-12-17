import { Download, ArrowRight } from 'lucide-react';
import { WorkspaceTab } from '../types/qr';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onExportPng: () => void;
  historyCount: number;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onExportPng,
  historyCount,
}: TopBarProps) {
  const navItems: { id: WorkspaceTab; label: string }[] = [
    { id: 'home', label: 'Accueil' },
    { id: 'editor', label: 'Éditeur' },
    { id: 'templates', label: 'Modèles' },
    {
      id: 'history',
      label: historyCount > 0 ? `Historique (${historyCount})` : 'Historique',
    },
    { id: 'verify', label: 'Vérification' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          MyQr
        </button>

        <nav
          aria-label="Navigation principale"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
                  isActive
                    ? 'text-slate-900'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-blue-700" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {activeTab === 'home' ? (
            <button
              type="button"
              onClick={() => onSelectTab('editor')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 active:scale-[0.99] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <span>Ouvrir l’éditeur</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onExportPng}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 active:scale-[0.99] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Exporter PNG</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
