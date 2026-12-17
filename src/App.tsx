import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Palette,
  Undo2,
  Redo2,
  RotateCcw,
} from 'lucide-react';
import {
  CanvasBackdrop,
  EditorSection,
  QRProjectConfig,
  SavedQRProject,
  ScanVerificationResult,
  WorkspaceTab,
} from './types/qr';
import { DEFAULT_QR_CONFIG, getPayloadSummary } from './utils/qrPayload';
import { generateQRSVG, renderQRToCanvas } from './utils/qrRenderer';
import { QRTemplatePreset } from './data/presets';
import { TopBar } from './components/TopBar';
import { ContentPanel } from './components/ContentPanel';
import { LogoStudioPanel } from './components/LogoStudioPanel';
import { StylePanel } from './components/StylePanel';
import { QRPreviewStage } from './components/QRPreviewStage';
import { TemplatesView } from './components/TemplatesView';
import { HistoryView } from './components/HistoryView';
import { ScanGuideView } from './components/ScanGuideView';

const HISTORY_STORAGE_KEY = 'myqr_history_v1';
const DRAFT_STORAGE_KEY = 'myqr_draft_v1';

function normalizeProjectConfig(raw: Partial<QRProjectConfig>): QRProjectConfig {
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
    logo: {
      ...DEFAULT_QR_CONFIG.logo,
      ...(raw.logo ?? {}),
    },
    outerFrame: {
      ...DEFAULT_QR_CONFIG.outerFrame,
      ...(raw.outerFrame ?? {}),
    },
  };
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
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('editor');
  const [editorSection, setEditorSection] = useState<EditorSection>('logo');
  const [config, setConfig] = useState<QRProjectConfig>(loadDraftProject);
  const [undoStack, setUndoStack] = useState<QRProjectConfig[]>([]);
  const [redoStack, setRedoStack] = useState<QRProjectConfig[]>([]);
  const lastCommitTimeRef = useRef<number>(0);

  const [loadedLogoImage, setLoadedLogoImage] =
    useState<HTMLImageElement | null>(null);
  const [backdrop, setBackdrop] = useState<CanvasBackdrop>('light');
  const [exportResolution, setExportResolution] = useState<number>(1024);
  const [history, setHistory] = useState<SavedQRProject[]>(loadSavedProjects);
  const [verification, setVerification] =
    useState<ScanVerificationResult | null>(null);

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

  // Global clipboard image paste (Ctrl+V) to drop a logo straight in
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
              commitConfig((prev) => ({
                ...prev,
                logo: {
                  ...prev.logo,
                  enabled: true,
                  dataUrl,
                  name: 'Logo collé',
                  aspectRatio: Math.round(aspect * 100) / 100,
                },
              }));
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
  }, [commitConfig]);

  // Auto-save working draft
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore quota exceeded
    }
  }, [config]);

  // Persist history in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore quota exceeded
    }
  }, [history]);

  // Decode logo dataUrl into HTMLImageElement cleanly
  useEffect(() => {
    if (!config.logo.enabled || !config.logo.dataUrl) {
      setLoadedLogoImage(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setLoadedLogoImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setLoadedLogoImage(null);
    };
    img.src = config.logo.dataUrl;

    return () => {
      cancelled = true;
    };
  }, [config.logo.enabled, config.logo.dataUrl]);

  const handleExportPng = useCallback(() => {
    const canvas = document.createElement('canvas');
    renderQRToCanvas(canvas, config, exportResolution, loadedLogoImage);
    const link = document.createElement('a');
    const safeName =
      (config.name || 'myqr')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'myqr';
    link.download = `${safeName}-${exportResolution}px.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [config, exportResolution, loadedLogoImage]);

  const handleExportSvg = useCallback(() => {
    const svgString = generateQRSVG(config, 1000);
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

  const handleCopyPng = useCallback(async () => {
    const canvas = document.createElement('canvas');
    renderQRToCanvas(canvas, config, exportResolution, loadedLogoImage);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (blob && navigator.clipboard && 'write' in navigator.clipboard) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
      } catch {
        // Fallback silently if clipboard permission denied
      }
    }
  }, [config, exportResolution, loadedLogoImage]);

  const handleSaveToHistory = useCallback(() => {
    const thumbCanvas = document.createElement('canvas');
    renderQRToCanvas(thumbCanvas, config, 320, loadedLogoImage);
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

    setHistory((prev) => [newItem, ...prev.slice(0, 29)]);
  }, [config, loadedLogoImage]);

  const handleApplyTemplate = (preset: QRTemplatePreset) => {
    commitConfig((prev) => ({
      ...prev,
      content: preset.recommendedType
        ? { ...prev.content, type: preset.recommendedType }
        : prev.content,
      style: { ...preset.style },
      logo: {
        ...prev.logo,
        ...preset.logo,
      },
      outerFrame: { ...preset.outerFrame },
    }));
    setActiveTab('editor');
    setEditorSection('logo');
  };

  const handleLoadProject = (project: SavedQRProject) => {
    commitConfig(() => normalizeProjectConfig(project));
    setActiveTab('editor');
  };

  const handleDeleteProject = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleReset = () => {
    commitConfig(() => DEFAULT_QR_CONFIG);
  };

  const sectionTabs: {
    id: EditorSection;
    label: string;
    icon: typeof FileText;
  }[] = [
    { id: 'content', label: 'Contenu', icon: FileText },
    { id: 'logo', label: 'Logo & Position', icon: ImageIcon },
    { id: 'style', label: 'Style & Cadre', icon: Palette },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportPng={handleExportPng}
        historyCount={history.length}
      />

      <main className="flex-1">
        {activeTab === 'editor' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left Configuration Column */}
              <section
                aria-label="Paramètres du QR code"
                className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden"
              >
                {/* Project Title Bar + Undo / Redo / Reset */}
                <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-2">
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
                  <div className="flex items-center gap-1 shrink-0">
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
                      onClick={handleReset}
                      title="Réinitialiser par défaut"
                      aria-label="Réinitialiser"
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 3-Section Switcher */}
                <div className="px-5 pt-4">
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                    {sectionTabs.map((tab) => {
                      const Icon = tab.icon;
                      const active = editorSection === tab.id;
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
                <div className="p-5">
                  {editorSection === 'content' && (
                    <ContentPanel
                      content={config.content}
                      onChange={(content) =>
                        commitConfig((prev) => ({ ...prev, content }))
                      }
                    />
                  )}
                  {editorSection === 'logo' && (
                    <LogoStudioPanel
                      logo={config.logo}
                      onChange={(logo) =>
                        commitConfig((prev) => ({ ...prev, logo }))
                      }
                    />
                  )}
                  {editorSection === 'style' && (
                    <StylePanel
                      style={config.style}
                      outerFrame={config.outerFrame}
                      hasLogo={Boolean(config.logo.enabled && config.logo.dataUrl)}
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
                className="lg:col-span-7 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
              >
                <QRPreviewStage
                  config={config}
                  loadedLogoImage={loadedLogoImage}
                  backdrop={backdrop}
                  onBackdropChange={setBackdrop}
                  onLogoChange={(logo) =>
                    commitConfig((prev) => ({ ...prev, logo }))
                  }
                  onStyleChange={(style) =>
                    commitConfig((prev) => ({ ...prev, style }))
                  }
                  exportResolution={exportResolution}
                  onExportResolutionChange={setExportResolution}
                  onExportPng={handleExportPng}
                  onExportSvg={handleExportSvg}
                  onCopyPng={handleCopyPng}
                  onSaveToHistory={handleSaveToHistory}
                  onVerificationUpdate={setVerification}
                />
              </section>
            </div>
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
    </div>
  );
}
