import { useState } from 'react';
import { Download, ArrowRight, Menu, X } from 'lucide-react';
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
  const [menuOpen, setMenuOpen] = useState(false);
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
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-3 md:gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          MyQr
        </button>

        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-5 lg:gap-7"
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
                  <span className="absolute left-0 right-0 -bottom-[11px] pointer-coarse:-bottom-[6px] lg:-bottom-[15px] h-0.5 bg-blue-700" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 shrink-0">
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
              className="hidden lg:inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 active:scale-[0.99] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Exporter PNG</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="menu-mobile"
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="md:hidden w-11 h-11 -mr-2 inline-flex items-center justify-center text-slate-800 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="menu-mobile"
          aria-label="Menu"
          className="md:hidden absolute inset-x-0 top-full bg-white border-b border-slate-200 shadow-lg shadow-slate-900/10 px-2 py-2"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => {
                onSelectTab(item.id);
                setMenuOpen(false);
              }}
              className={`w-full h-12 px-3 text-left text-base font-medium rounded-lg cursor-pointer ${
                activeTab === item.id ? 'bg-blue-50 text-blue-800' : 'text-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
