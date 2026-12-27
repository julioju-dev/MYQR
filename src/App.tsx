import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Palette,
  Share,
  Undo2,
  Redo2,
  RotateCcw,
} from 'lucide-react';
import {
  CanvasBackdrop,
  EditorSection,
  QRLogoLayer,
  QRProjectConfig,
  SavedQRProject,
  ScanVerificationResult,
  WorkspaceTab,
} from './types/qr';
import {
  createEmptyLogoLayer,
  DEFAULT_QR_CONFIG,
  buildQRPayload,
  getPayloadSummary,
} from './utils/qrPayload';
import { loadLabelFont } from './utils/labelOutline';
import {
  createQRMatrix,
  generateQRSVG,
  renderQRToCanvas,
  verifyQRScannability,
} from './utils/qrRenderer';
import { Modal, MODAL_PRIMARY, MODAL_SECONDARY } from './components/Modal';
import { QRTemplatePreset } from './data/presets';
import { TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { ContentPanel } from './components/ContentPanel';
import { LogoStudioPanel } from './components/LogoStudioPanel';
import { StylePanel } from './components/StylePanel';
import { QRPreviewStage } from './components/QRPreviewStage';
import { TemplatesView } from './components/TemplatesView';
import { HistoryView } from './components/HistoryView';
import { ScanGuideView } from './components/ScanGuideView';
import { PrintSheetModal } from './components/PrintSheetModal';
import { AuthState } from './components/AccountConnectCard';

const HISTORY_STORAGE_KEY = 'myqr_history_v1';
const DRAFT_STORAGE_KEY = 'myqr_draft_v1';

function normalizeProjectConfig(
  raw: Partial<QRProjectConfig> & { logo?: Partial<QRLogoLayer> }
): QRProjectConfig {
  let logos: QRLogoLayer[] = DEFAULT_QR_CONFIG.logos;
  if (Array.isArray(raw.logos) && raw.logos.length > 0) {
    logos = raw.logos.map((l, i) =>
      createEmptyLogoLayer(l.id || `layer-${i + 1}`, l)
    );
  } else if (raw.logo) {
    logos = [createEmptyLogoLayer('layer-1', raw.logo)];
  }

  return {
    ...DEFAULT_QR_CONFIG,
    ...raw,
    content: {
      ...DEFAULT_QR_CONFIG.content,
      ...(raw.content ?? {}),
    },
    style: {
      ...DEFAULT_QR_CONFIG.style,
      ...(raw.style ?? {}),
    },
    logos,
    bgImage: {
      ...DEFAULT_QR_CONFIG.bgImage,
      ...(raw.bgImage ?? {}),
    },
    outerFrame: {
      ...DEFAULT_QR_CONFIG.outerFrame,
      ...(raw.outerFrame ?? {}),
    },
  };
}

/** Un nom jamais choisi à la main (une adresse, ou le résumé du contenu) suit le contenu. */
function followContentName(prev: QRProjectConfig, content: QRProjectConfig['content']): string {
  const automatic =
    prev.name === getPayloadSummary(prev.content) || /^https?:\/\//i.test(prev.name.trim());
  return automatic ? getPayloadSummary(content) : prev.name;
}

function loadSavedProjects(): SavedQRProject[] {
  try {
    const raw =
      localStorage.getItem(HISTORY_STORAGE_KEY) ||
      localStorage.getItem('qr_atelier_history_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...normalizeProjectConfig(item),
      updatedAt: item.updatedAt || new Date().toISOString(),
      previewDataUrl: item.previewDataUrl,
    }));
  } catch {
    return [];
  }
}

function loadDraftProject(): QRProjectConfig {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return DEFAULT_QR_CONFIG;
    return normalizeProjectConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_QR_CONFIG;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [editorSection, setEditorSection] = useState<EditorSection>('content');
  const [config, setConfig] = useState<QRProjectConfig>(loadDraftProject);
  const [selectedLayerId, setSelectedLayerId] = useState<string>(
    () => config.logos[0]?.id ?? 'layer-1'
  );
  const [undoStack, setUndoStack] = useState<QRProjectConfig[]>([]);
  const [redoStack, setRedoStack] = useState<QRProjectConfig[]>([]);
  const lastCommitTimeRef = useRef<number>(0);

  const [loadedLogos, setLoadedLogos] = useState<
    Record<string, HTMLImageElement>
  >({});
  const [loadedBgImage, setLoadedBgImage] = useState<HTMLImageElement | null>(
    null
  );
  const [backdrop, setBackdrop] = useState<CanvasBackdrop>('light');
  const [exportResolution, setExportResolution] = useState<number>(1024);
  const [history, setHistory] = useState<SavedQRProject[]>(loadSavedProjects);
  const [verification, setVerification] =
    useState<ScanVerificationResult | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);

  const [auth, setAuth] = useState<AuthState>({
    loading: true,
    providers: [],
    connected: false,
    user: null,
  });

  const syncWithAccountHistory = useCallback(async (localItems: SavedQRProject[]) => {
    try {
      const res = await fetch('/api/history/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: localItems }),
      });
      if (res.ok) {
        const data = (await res.json()) as { items?: SavedQRProject[] };
        if (Array.isArray(data.items)) {
          setHistory(
            data.items.map((item) => ({
              ...normalizeProjectConfig(item),
              updatedAt: item.updatedAt || new Date().toISOString(),
              previewDataUrl: item.previewDataUrl,
            }))
          );
        }
      }
    } catch {
      // Keep local history if offline
    }
  }, []);

  const refreshAuthStatus = useCallback(
    async (triggerSync = false) => {
      try {
        const res = await fetch('/api/auth/status', { credentials: 'include' });
        if (!res.ok) {
          setAuth((prev) => ({ ...prev, loading: false }));
          return;
        }
        const data = (await res.json()) as {
          providers?: AuthState['providers'];
          connected: boolean;
          user: AuthState['user'];
        };
        setAuth({
          loading: false,
          providers: data.providers ?? [],
          connected: Boolean(data.connected),
          user: data.user ?? null,
        });

        if (data.connected) {
          if (triggerSync) {
            await syncWithAccountHistory(loadSavedProjects());
          } else {
            const hRes = await fetch('/api/history', { credentials: 'include' });
            if (hRes.ok) {
              const hData = (await hRes.json()) as { items?: SavedQRProject[] };
              if (Array.isArray(hData.items) && hData.items.length > 0) {
                setHistory(
                  hData.items.map((item) => ({
                    ...normalizeProjectConfig(item),
                    updatedAt: item.updatedAt || new Date().toISOString(),
                    previewDataUrl: item.previewDataUrl,
                  }))
                );
              }
            }
          }
        }
      } catch {
        setAuth((prev) => ({ ...prev, loading: false }));
      }
    },
    [syncWithAccountHistory]
  );

  useEffect(() => {
    void refreshAuthStatus(false);
  }, [refreshAuthStatus]);

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setAuth((prev) => ({
        ...prev,
        connected: false,
        user: null,
      }));
    }
  }, []);

  const commitConfig = useCallback(
    (updater: (prev: QRProjectConfig) => QRProjectConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        const now = Date.now();
        if (now - lastCommitTimeRef.current > 400) {
          setUndoStack((u) => [...u.slice(-29), prev]);
        }
        lastCommitTimeRef.current = now;
        setRedoStack([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setConfig((curr) => {
        setRedoStack((r) => [...r.slice(-29), curr]);
        return previous;
      });
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setConfig((curr) => {
        setUndoStack((u) => [...u.slice(-29), curr]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        (target as HTMLInputElement).type !== 'range' &&
        (target as HTMLInputElement).type !== 'color' &&
        (target as HTMLInputElement).type !== 'checkbox';
      if (isTextInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Global clipboard image paste (Ctrl+V) into selected logo layer
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (!file) continue;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            const img = new Image();
            img.onload = () => {
              const aspect =
                img.naturalWidth && img.naturalHeight
                  ? img.naturalWidth / img.naturalHeight
                  : 1;
              commitConfig((prev) => {
                const targetId =
                  prev.logos.find((l) => l.id === selectedLayerId)?.id ??
                  prev.logos[0]?.id;
                return {
                  ...prev,
                  logos: prev.logos.map((l) =>
                    l.id === targetId
                      ? {
                          ...l,
                          enabled: true,
                          dataUrl,
                          originalDataUrl: dataUrl,
                          bgRemoved: false,
                          name: 'Logo collé',
                          aspectRatio: Math.round(aspect * 100) / 100,
                        }
                      : l
                  ),
                };
              });
              setActiveTab('editor');
              setEditorSection('logo');
            };
            img.src = dataUrl;
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [commitConfig, selectedLayerId]);

  // Auto-save working draft
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore quota exceeded
    }
  }, [config]);

  // Persist local history copy
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore quota exceeded
    }
  }, [history]);

  // Load all active logo layer images
  useEffect(() => {
    let cancelled = false;
    const active = config.logos.filter((l) => l.enabled && l.dataUrl);
    if (active.length === 0) {
      setLoadedLogos({});
      return;
    }

    const nextMap: Record<string, HTMLImageElement> = {};
    let remaining = active.length;

    active.forEach((layer) => {
      const img = new Image();
      img.onload = () => {
        nextMap[layer.id] = img;
        remaining--;
        if (remaining === 0 && !cancelled) {
          setLoadedLogos({ ...nextMap });
        }
      };
      img.onerror = () => {
        remaining--;
        if (remaining === 0 && !cancelled) {
          setLoadedLogos({ ...nextMap });
        }
      };
      img.src = layer.dataUrl!;
    });

    return () => {
      cancelled = true;
    };
  }, [config.logos]);

  // Load optional background image
  useEffect(() => {
    if (!config.bgImage.enabled || !config.bgImage.dataUrl) {
      setLoadedBgImage(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setLoadedBgImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setLoadedBgImage(null);
    };
    img.src = config.bgImage.dataUrl;
    return () => {
      cancelled = true;
    };
  }, [config.bgImage.enabled, config.bgImage.dataUrl]);

  const handleExportPng = useCallback(() => {
    const canvas = document.createElement('canvas');
    renderQRToCanvas(
      canvas,
      config,
      exportResolution,
      loadedLogos,
      loadedBgImage
    );
    const link = document.createElement('a');
    const safeName =
      (config.name || 'myqr')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'myqr';
    link.download = `${safeName}-${exportResolution}px.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [config, exportResolution, loadedLogos, loadedBgImage]);

  const handleExportSvg = useCallback(async () => {
    const { outerFrame } = config;
    const needsFont = outerFrame.style !== 'none' && outerFrame.label.trim();
    const labelFont = needsFont ? await loadLabelFont(outerFrame.labelFont ?? 'sans') : null;
    const svgString = generateQRSVG(config, 1000, labelFont);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName =
      (config.name || 'myqr')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'myqr';
    link.download = `${safeName}.svg`;
    link.href = url;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [config]);

  const renderPngBlob = useCallback(async () => {
    const canvas = document.createElement('canvas');
    renderQRToCanvas(canvas, config, exportResolution, loadedLogos, loadedBgImage);
    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  }, [config, exportResolution, loadedLogos, loadedBgImage]);

  /** Renvoie false si le navigateur a refusé la copie. */
  const handleCopyPng = useCallback(async (): Promise<boolean> => {
    try {
      // Safari exige que la copie parte tout de suite : on lui donne l'image en promesse.
      const png = renderPngBlob().then((blob) => blob ?? Promise.reject(new Error('PNG vide')));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      return true;
    } catch {
      return false;
    }
  }, [renderPngBlob]);

  const handleShare = useCallback(async () => {
    try {
      const blob = await renderPngBlob();
      if (!blob) return;
      await navigator.share({ files: [new File([blob], 'qr-code.png', { type: 'image/png' })] });
    } catch {
      // Partage fermé par la personne : rien à signaler.
    }
  }, [renderPngBlob]);

  const handleSaveToHistory = useCallback(() => {
    const thumbCanvas = document.createElement('canvas');
    renderQRToCanvas(thumbCanvas, config, 320, loadedLogos, loadedBgImage);
    const previewDataUrl = thumbCanvas.toDataURL('image/png');
    const entryName =
      config.name && config.name !== 'Mon QR Code'
        ? config.name
        : getPayloadSummary(config.content);

    const newItem: SavedQRProject = {
      ...config,
      id: `qr-${Date.now()}`,
      name: entryName,
      updatedAt: new Date().toISOString(),
      previewDataUrl,
    };

    setHistory((prev) => [newItem, ...prev.slice(0, 39)]);

    if (auth.connected) {
      void fetch('/api/history', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItem),
      }).catch(() => {});
    }
  }, [config, loadedLogos, loadedBgImage, auth.connected]);

  const handleApplyTemplate = (preset: QRTemplatePreset) => {
    commitConfig((prev) => ({
      ...prev,
      content: preset.recommendedType
        ? { ...prev.content, type: preset.recommendedType }
        : prev.content,
      style: { ...preset.style },
      logos: preset.logos.map((l) => ({ ...l })),
      outerFrame: { ...preset.outerFrame },
    }));
    if (preset.logos[0]) {
      setSelectedLayerId(preset.logos[0].id);
    }
    setActiveTab('editor');
    setEditorSection('logo');
  };

  const handleLoadProject = (project: SavedQRProject) => {
    const normalized = normalizeProjectConfig(project);
    commitConfig(() => normalized);
    if (normalized.logos[0]) {
      setSelectedLayerId(normalized.logos[0].id);
    }
    setActiveTab('editor');
  };

  const handleDeleteProject = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (auth.connected) {
      void fetch(`/api/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      }).catch(() => {});
    }
  };

  const handleReset = () => {
    commitConfig((prev) => ({ ...DEFAULT_QR_CONFIG, name: prev.name, content: prev.content }));
    setSelectedLayerId(DEFAULT_QR_CONFIG.logos[0].id);
    setConfirmReset(false);
  };

  const startWithUrl = (url: string, keepStyle: boolean) => {
    commitConfig((prev) => {
      const base = keepStyle ? prev : DEFAULT_QR_CONFIG;
      const content = { ...prev.content, type: 'url' as const, url };
      return { ...base, content, name: followContentName(prev, content) };
    });
    if (!keepStyle) setSelectedLayerId(DEFAULT_QR_CONFIG.logos[0].id);
    setPendingUrl(null);
    setEditorSection('content');
    setActiveTab('editor');
  };

  const handleStartWithUrl = (url: string) => {
    const look = ({ style, outerFrame, bgImage, logos }: QRProjectConfig) =>
      JSON.stringify([style, outerFrame, bgImage, logos.filter((l) => l.dataUrl)]);
    if (look(config) === look(DEFAULT_QR_CONFIG)) startWithUrl(url, false);
    else setPendingUrl(url);
  };

  // La page Vérification peut être ouverte sans passer par l'éditeur : elle a besoin de son résultat.
  useEffect(() => {
    if (activeTab !== 'verify') return;
    let stale = false;
    void verifyQRScannability(config, loadedLogos, loadedBgImage).then((result) => {
      if (!stale) setVerification(result);
    });
    return () => {
      stale = true;
    };
  }, [activeTab, config, loadedLogos, loadedBgImage]);

  // Au téléphone, l'aperçu suit l'écran et les onglets sont en bas (voir index.css pour le contact).
  useEffect(() => {
    document.body.toggleAttribute('data-editor', activeTab === 'editor');
    window.scrollTo(0, 0);
  }, [activeTab]);

  const handleSelectSection = (id: EditorSection) => {
    setEditorSection(id);
    window.scrollTo(0, 0);
  };

  // « Exporter » n'existe qu'au téléphone : sur grand écran, l'export est sous l'aperçu.
  const panelSection = editorSection === 'export' ? 'style' : editorSection;

  const sectionTabs: {
    id: EditorSection;
    label: string;
    icon: typeof FileText;
  }[] = [
    { id: 'content', label: 'Contenu', icon: FileText },
    { id: 'logo', label: 'Logos', icon: ImageIcon },
    { id: 'style', label: 'Style', icon: Palette },
  ];

  const hasAnyActiveLogo = config.logos.some((l) => l.enabled && l.dataUrl);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportPng={handleExportPng}
        historyCount={history.length}
      />

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeView
            auth={auth}
            onStartWithUrl={handleStartWithUrl}
            onNavigate={setActiveTab}
            onConnected={() => void refreshAuthStatus(true)}
            onLogout={handleLogout}
          />
        )}

        {activeTab === 'editor' && (
          <div className="max-w-[1440px] mx-auto lg:px-6 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:py-8">
            <div className="flex flex-col-reverse lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
              {/* Left Configuration Column */}
              <section
                aria-label="Paramètres du QR code"
                className={`${editorSection === 'export' ? 'hidden lg:block' : ''} lg:col-span-5 bg-white lg:border border-slate-200 lg:rounded-2xl lg:overflow-hidden`}
              >
                {/* Project Title Bar + Undo / Redo / Reset */}
                <div className="px-4 sm:px-5 py-3 lg:py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={config.name}
                    onChange={(e) =>
                      commitConfig((prev) => ({ ...prev, name: e.target.value }))
                    }
                    aria-label="Nom du projet QR"
                    className="w-full min-w-0 text-base font-semibold text-slate-900 bg-transparent border-0 p-0 focus:outline-none focus:ring-0 truncate"
                    placeholder="Nom du QR code"
                  />
                  <div className="hidden lg:flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={undoStack.length === 0}
                      title="Annuler (Ctrl+Z)"
                      aria-label="Annuler"
                      className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    >
                      <Undo2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleRedo}
                      disabled={redoStack.length === 0}
                      title="Rétablir (Ctrl+Shift+Z)"
                      aria-label="Rétablir"
                      className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    >
                      <Redo2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      title="Effacer le style"
                      aria-label="Effacer le style"
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 3-Section Switcher */}
                <div className="hidden lg:block px-5 pt-4">
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                    {sectionTabs.map((tab) => {
                      const Icon = tab.icon;
                      const active = panelSection === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setEditorSection(tab.id)}
                          className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Panel Content */}
                <div className="px-4 py-5 sm:px-5">
                  {panelSection === 'content' && (
                    <ContentPanel
                      content={config.content}
                      onChange={(content) =>
                        commitConfig((prev) => ({
                          ...prev,
                          content,
                          name: followContentName(prev, content),
                        }))
                      }
                    />
                  )}
                  {panelSection === 'logo' && (
                    <LogoStudioPanel
                      logos={config.logos}
                      selectedLayerId={selectedLayerId}
                      bgImage={config.bgImage}
                      matrixSize={
                        createQRMatrix(buildQRPayload(config.content), config.style.errorCorrection).size
                      }
                      onSelectLayer={setSelectedLayerId}
                      onChangeLogos={(logos) =>
                        commitConfig((prev) => ({ ...prev, logos }))
                      }
                      onChangeBgImage={(bgImage) =>
                        commitConfig((prev) => ({ ...prev, bgImage }))
                      }
                    />
                  )}
                  {panelSection === 'style' && (
                    <StylePanel
                      style={config.style}
                      outerFrame={config.outerFrame}
                      hasLogo={hasAnyActiveLogo}
                      onChange={(style) =>
                        commitConfig((prev) => ({ ...prev, style }))
                      }
                      onOuterFrameChange={(outerFrame) =>
                        commitConfig((prev) => ({ ...prev, outerFrame }))
                      }
                    />
                  )}
                </div>
              </section>

              {/* Right Interactive Preview Stage */}
              <section
                aria-label="Aperçu interactif du QR code"
                className={`${editorSection === 'export' ? '' : 'sticky top-14 z-20 max-lg:landscape:static border-b shadow-sm shadow-slate-900/5'} lg:col-span-7 lg:sticky lg:top-24 bg-white lg:border border-slate-200 lg:rounded-2xl lg:shadow-none px-4 py-3 lg:p-6`}
              >
                <QRPreviewStage
                  full={editorSection === 'export'}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onReset={() => setConfirmReset(true)}
                  onConfigChange={(next) => commitConfig(() => next)}
                  onShare={handleShare}
                  config={config}
                  loadedLogos={loadedLogos}
                  loadedBgImage={loadedBgImage}
                  selectedLayerId={selectedLayerId}
                  onSelectLayer={setSelectedLayerId}
                  backdrop={backdrop}
                  onBackdropChange={setBackdrop}
                  onUpdateLogos={(logos) =>
                    commitConfig((prev) => ({ ...prev, logos }))
                  }
                  exportResolution={exportResolution}
                  onExportResolutionChange={setExportResolution}
                  onExportPng={handleExportPng}
                  onExportSvg={handleExportSvg}
                  onOpenPrintModal={() => setPrintModalOpen(true)}
                  onCopyPng={handleCopyPng}
                  onSaveToHistory={handleSaveToHistory}
                  onVerificationUpdate={setVerification}
                />
              </section>
            </div>

            <nav
              aria-label="Étapes de création"
              className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
            >
              <div className="grid grid-cols-4 max-w-lg mx-auto">
                {[...sectionTabs, { id: 'export' as const, label: 'Exporter', icon: Share }].map(
                  (tab) => {
                    const Icon = tab.icon;
                    const active = editorSection === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-current={active ? 'step' : undefined}
                        onClick={() => handleSelectSection(tab.id)}
                        className={`h-16 flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                          active ? 'text-blue-800' : 'text-slate-600'
                        }`}
                      >
                        <span
                          className={`w-14 h-7 rounded-full flex items-center justify-center transition-colors ${
                            active ? 'bg-blue-100' : ''
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        {tab.label}
                      </button>
                    );
                  }
                )}
              </div>
            </nav>
          </div>
        )}

        {activeTab === 'templates' && (
          <TemplatesView
            currentConfig={config}
            onApplyTemplate={handleApplyTemplate}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            items={history}
            auth={auth}
            onConnected={() => void refreshAuthStatus(true)}
            onLogout={handleLogout}
            onLoad={handleLoadProject}
            onDelete={handleDeleteProject}
            onGoToEditor={() => setActiveTab('editor')}
          />
        )}

        {activeTab === 'verify' && (
          <ScanGuideView
            config={config}
            verification={verification}
            onBackToEditor={() => setActiveTab('editor')}
          />
        )}
      </main>

      {printModalOpen && (
        <PrintSheetModal
          config={config}
          loadedLogos={loadedLogos}
          loadedBgImage={loadedBgImage}
          onClose={() => setPrintModalOpen(false)}
        />
      )}

      {pendingUrl !== null && (
        <Modal
          title="Garder votre style ?"
          onClose={() => setPendingUrl(null)}
          footer={
            <>
              <button type="button" onClick={() => startWithUrl(pendingUrl, true)} className={MODAL_SECONDARY}>
                Garder le style
              </button>
              <button type="button" onClick={() => startWithUrl(pendingUrl, false)} className={MODAL_PRIMARY}>
                Repartir de zéro
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-700">
            Un QR code est déjà en cours, avec son logo et ses couleurs. Vous pouvez les reprendre
            pour la nouvelle adresse, ou commencer un QR code neuf.
          </p>
        </Modal>
      )}

      {confirmReset && (
        <Modal
          title="Effacer le style ?"
          onClose={() => setConfirmReset(false)}
          footer={
            <>
              <button type="button" onClick={() => setConfirmReset(false)} className={MODAL_SECONDARY}>
                Annuler
              </button>
              <button type="button" onClick={handleReset} className={MODAL_PRIMARY}>
                Effacer le style
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-700">
            Le logo, les couleurs, les formes et le cadre reviennent au départ. Votre adresse et le
            nom du QR code sont gardés.
          </p>
        </Modal>
      )}
    </div>
  );
}
