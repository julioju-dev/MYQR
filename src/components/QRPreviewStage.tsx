import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Move,
  Printer,
  Redo2,
  RotateCcw,
  Share2,
  Undo2,
  Wrench,
} from 'lucide-react';
import {
  CanvasBackdrop,
  QRLogoLayer,
  QRProjectConfig,
  ScanVerificationResult,
} from '../types/qr';
import {
  getOuterFrameLayout,
  LABEL_FONTS,
  makeReadable,
  QRLayoutMetrics,
  renderQRToCanvas,
  verifyQRScannability,
} from '../utils/qrRenderer';

// Le partage de fichiers n'existe que sur certains navigateurs (surtout les téléphones).
const CAN_SHARE =
  typeof navigator !== 'undefined' &&
  typeof navigator.canShare === 'function' &&
  navigator.canShare({ files: [new File([''], 'qr.png', { type: 'image/png' })] });

interface QRPreviewStageProps {
  full: boolean; // au téléphone : grand aperçu et export, sinon bandeau compact
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onConfigChange: (next: QRProjectConfig) => void;
  onRedo: () => void;
  onReset: () => void;
  onShare: () => Promise<void>;
  config: QRProjectConfig;
  loadedLogos: Record<string, HTMLImageElement>;
  loadedBgImage: HTMLImageElement | null;
  selectedLayerId: string;
  onSelectLayer: (id: string) => void;
  backdrop: CanvasBackdrop;
  onBackdropChange: (next: CanvasBackdrop) => void;
  onUpdateLogos: (next: QRLogoLayer[]) => void;
  exportResolution: number;
  onExportResolutionChange: (size: number) => void;
  onExportPng: () => void;
  onExportSvg: () => Promise<void>;
  onOpenPrintModal: () => void;
  onCopyPng: () => Promise<boolean>;
  onSaveToHistory: () => void;
  onVerificationUpdate: (result: ScanVerificationResult) => void;
}

type DragMode = 'move' | 'resize' | 'rotate';

export function QRPreviewStage({
  full,
  canUndo,
  canRedo,
  onUndo,
  onConfigChange,
  onRedo,
  onReset,
  onShare,
  config,
  loadedLogos,
  loadedBgImage,
  selectedLayerId,
  onSelectLayer,
  backdrop,
  onBackdropChange,
  onUpdateLogos,
  exportResolution,
  onExportResolutionChange,
  onExportPng,
  onExportSvg,
  onOpenPrintModal,
  onCopyPng,
  onSaveToHistory,
  onVerificationUpdate,
}: QRPreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageBoxRef = useRef<HTMLDivElement>(null);
  const matrixSizeRef = useRef<number>(29);
  const layoutRef = useRef<QRLayoutMetrics>(
    getOuterFrameLayout(config.outerFrame, 720)
  );
  const dragStateRef = useRef<{
    mode: DragMode;
    layerId: string;
    grabX: number; // écart entre le doigt et le centre du logo, pour qu'il ne saute pas
    grabY: number;
  } | null>(null);

  const [verification, setVerification] = useState<ScanVerificationResult | null>(
    null
  );
  const [activeDrag, setActiveDrag] = useState<{
    mode: DragMode;
    layerId: string;
  } | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({
    x: false,
    y: false,
  });
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'failed'>('idle');
  const [downloaded, setDownloaded] = useState<'png' | 'svg' | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Le canvas ne se redessine pas seul quand une police arrive : on l'attend, puis on le relance.
  const labelFont = config.outerFrame.style === 'none' ? null : config.outerFrame.labelFont ?? 'sans';
  const [readyFont, setReadyFont] = useState<string | null>(null);
  useEffect(() => {
    if (!labelFont) return;
    let stale = false;
    void document.fonts.load(`700 40px ${LABEL_FONTS[labelFont]}`).then(() => {
      if (!stale) setReadyFont(labelFont);
    }, () => {});
    return () => {
      stale = true;
    };
  }, [labelFont]);

  // Render preview canvas & run real scan check
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const baseWidth = 720;
    const { matrix, layout } = renderQRToCanvas(
      canvas,
      config,
      baseWidth,
      loadedLogos,
      loadedBgImage
    );
    matrixSizeRef.current = matrix.size;
    layoutRef.current = layout;

    let stale = false;
    const timer = window.setTimeout(async () => {
      const result = await verifyQRScannability(config, loadedLogos, loadedBgImage);
      if (stale) return;
      setVerification(result);
      onVerificationUpdate(result);
    }, 60);

    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [config, loadedLogos, loadedBgImage, onVerificationUpdate, readyFont]);

  const activeLayers = config.logos.filter((l) => l.enabled && l.dataUrl);
  const selectedLayer =
    activeLayers.find((l) => l.id === selectedLayerId) ?? activeLayers[0] ?? null;

  const layout = getOuterFrameLayout(config.outerFrame, 720);
  const mCount = verification?.moduleCount ?? matrixSizeRef.current;
  const totalModules = mCount + config.style.quietZone * 2;
  const quietFrac = config.style.quietZone / totalModules;
  const matrixFrac = mCount / totalModules;

  const matrixLeftPct =
    ((layout.qrX + layout.qrSize * quietFrac) / layout.canvasWidth) * 100;
  const matrixTopPct =
    ((layout.qrY + layout.qrSize * quietFrac) / layout.canvasHeight) * 100;
  const matrixWidthPct = ((layout.qrSize * matrixFrac) / layout.canvasWidth) * 100;
  const matrixHeightPct =
    ((layout.qrSize * matrixFrac) / layout.canvasHeight) * 100;

  const updateLayerById = (id: string, patch: Partial<QRLogoLayer>) => {
    onUpdateLogos(
      config.logos.map((l) => (l.id === id ? { ...l, ...patch } : l))
    );
  };

  const getPointerMatrixCoords = (clientX: number, clientY: number) => {
    const el = stageBoxRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const mLeft = rect.left + (matrixLeftPct / 100) * rect.width;
    const mTop = rect.top + (matrixTopPct / 100) * rect.height;
    const mW = (matrixWidthPct / 100) * rect.width;
    const mH = (matrixHeightPct / 100) * rect.height;
    return {
      pctX: ((clientX - mLeft) / mW) * 100,
      pctY: ((clientY - mTop) / mH) * 100,
      mLeft,
      mTop,
      mW,
      mH,
    };
  };

  const applyDrag = (
    clientX: number,
    clientY: number,
    mode: DragMode,
    layerId: string,
    grab: { x: number; y: number }
  ) => {
    const layer = config.logos.find((l) => l.id === layerId);
    const coords = getPointerMatrixCoords(clientX, clientY);
    if (!coords || !layer) return;

    if (mode === 'move') {
      let pctX = Math.max(8, Math.min(92, coords.pctX + grab.x));
      let pctY = Math.max(8, Math.min(92, coords.pctY + grab.y));

      const snapX = Math.abs(pctX - 50) <= 2.4;
      const snapY = Math.abs(pctY - 50) <= 2.4;
      if (snapX) pctX = 50;
      if (snapY) pctY = 50;

      setSnapGuides({ x: snapX, y: snapY });
      updateLayerById(layerId, {
        x: Math.round(pctX * 10) / 10,
        y: Math.round(pctY * 10) / 10,
      });
    } else if (mode === 'resize') {
      const logoCenterX = coords.mLeft + (layer.x / 100) * coords.mW;
      const logoCenterY = coords.mTop + (layer.y / 100) * coords.mH;
      const dx = Math.abs(clientX - logoCenterX);
      const dy = Math.abs(clientY - logoCenterY);
      const dist = Math.max(dx, dy) * 2;
      const newSize = Math.round(
        Math.max(10, Math.min(40, (dist / coords.mW) * 100))
      );
      updateLayerById(layerId, { size: newSize });
    } else if (mode === 'rotate') {
      const logoCenterX = coords.mLeft + (layer.x / 100) * coords.mW;
      const logoCenterY = coords.mTop + (layer.y / 100) * coords.mH;
      const rad = Math.atan2(clientX - logoCenterX, logoCenterY - clientY);
      let deg = Math.round((rad * 180) / Math.PI);
      if (Math.abs(deg) <= 4) deg = 0;
      else if (Math.abs(deg - 90) <= 4) deg = 90;
      else if (Math.abs(deg + 90) <= 4) deg = -90;
      else if (Math.abs(Math.abs(deg) - 180) <= 4) deg = 180;
      updateLayerById(layerId, { rotation: deg });
    }
  };

  const startDrag = (
    e: React.PointerEvent<HTMLElement>,
    mode: DragMode,
    layerId: string
  ) => {
    e.stopPropagation();
    onSelectLayer(layerId);
    stageBoxRef.current?.setPointerCapture(e.pointerId);
    const layer = config.logos.find((l) => l.id === layerId);
    const coords = getPointerMatrixCoords(e.clientX, e.clientY);
    dragStateRef.current = {
      mode,
      layerId,
      grabX: layer && coords ? layer.x - coords.pctX : 0,
      grabY: layer && coords ? layer.y - coords.pctY : 0,
    };
    setActiveDrag({ mode, layerId });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    applyDrag(e.clientX, e.clientY, drag.mode, drag.layerId, { x: drag.grabX, y: drag.grabY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setActiveDrag(null);
    setSnapGuides({ x: false, y: false });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!selectedLayer) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      updateLayerById(selectedLayer.id, {
        x: Math.max(8, selectedLayer.x - step),
      });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      updateLayerById(selectedLayer.id, {
        x: Math.min(92, selectedLayer.x + step),
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      updateLayerById(selectedLayer.id, {
        y: Math.max(8, selectedLayer.y - step),
      });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      updateLayerById(selectedLayer.id, {
        y: Math.min(92, selectedLayer.y + step),
      });
    }
  };

  const handleCopy = async () => {
    setCopyState((await onCopyPng()) ? 'ok' : 'failed');
    window.setTimeout(() => setCopyState('idle'), 2200);
  };

  const handleDownload = async (kind: 'png' | 'svg') => {
    await (kind === 'png' ? onExportPng() : onExportSvg());
    setDownloaded(kind);
    window.setTimeout(() => setDownloaded(null), 4000);
  };

  const handleSave = () => {
    onSaveToHistory();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const stageBgClass =
    backdrop === 'dark'
      ? 'bg-slate-900'
      : backdrop === 'checker'
      ? 'studio-checker-bg'
      : 'studio-grid-bg';

  return (
    <div className={`flex w-full items-center lg:flex-col ${full ? 'flex-col' : 'gap-4'}`}>
      {/* Stage Top Toolbar */}
      <div className={`${full ? 'flex' : 'hidden lg:flex'} w-full flex-wrap items-center justify-between gap-3 mb-3`}>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'light', label: 'Fond clair' },
              { id: 'dark', label: 'Fond sombre' },
              { id: 'checker', label: 'Damier' },
            ] as { id: CanvasBackdrop; label: string }[]
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onBackdropChange(b.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                backdrop === b.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        {activeLayers.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Move className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="whitespace-nowrap">
              Glisser · Coin = taille · Haut = rotation
            </span>
            {selectedLayer &&
              (Math.abs(selectedLayer.x - 50) > 0.5 ||
                Math.abs(selectedLayer.y - 50) > 0.5 ||
                selectedLayer.rotation !== 0) && (
                <button
                  type="button"
                  onClick={() =>
                    updateLayerById(selectedLayer.id, {
                      x: 50,
                      y: 50,
                      rotation: 0,
                    })
                  }
                  title="Recentrer le logo sélectionné"
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Centrer</span>
                </button>
              )}
          </div>
        )}
      </div>

      {/* Main Interactive Preview Canvas */}
      <div
        className={`${full ? 'w-full p-6 sm:p-10' : 'w-[42%] max-w-44 shrink-0 p-2 lg:w-full lg:max-w-none lg:p-10'} rounded-xl lg:rounded-2xl border border-slate-200 flex items-center justify-center transition-colors ${stageBgClass}`}
      >
        <div
          ref={stageBoxRef}
          tabIndex={activeLayers.length > 0 ? 0 : -1}
          onKeyDown={handleKeyDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            aspectRatio: `${layout.canvasWidth} / ${layout.canvasHeight}`,
          }}
          className="group relative w-full max-w-[390px] select-none touch-none rounded-xl shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <canvas
            ref={canvasRef}
            className="w-full h-full block rounded-xl"
            aria-label="Aperçu du QR code généré"
          />

          {/* Snap Crosshair Guides while moving */}
          {activeDrag?.mode === 'move' && snapGuides.x && (
            <div
              aria-hidden="true"
              style={{
                left: `${matrixLeftPct + matrixWidthPct / 2}%`,
                top: `${matrixTopPct}%`,
                height: `${matrixHeightPct}%`,
              }}
              className="pointer-events-none absolute -translate-x-px w-px bg-blue-600/80"
            />
          )}
          {activeDrag?.mode === 'move' && snapGuides.y && (
            <div
              aria-hidden="true"
              style={{
                top: `${matrixTopPct + matrixHeightPct / 2}%`,
                left: `${matrixLeftPct}%`,
                width: `${matrixWidthPct}%`,
              }}
              className="pointer-events-none absolute -translate-y-px h-px bg-blue-600/80"
            />
          )}

          {/* Direct Manipulation Transform Gizmos for All Active Layers */}
          {activeLayers.map((layer) => {
            const isSelected = layer.id === selectedLayer?.id;
            const isDraggingThis = activeDrag?.layerId === layer.id;
            const leftPct = matrixLeftPct + (layer.x / 100) * matrixWidthPct;
            const topPct = matrixTopPct + (layer.y / 100) * matrixHeightPct;
            const aspect = Math.max(0.25, Math.min(4, layer.aspectRatio || 1));
            const widthPct =
              (layer.size / 100) * matrixWidthPct * (aspect >= 1 ? 1 : aspect);
            const heightPct =
              (layer.size / 100) * matrixHeightPct * (aspect >= 1 ? 1 / aspect : 1);

            return (
              <div
                key={layer.id}
                onPointerDown={(e) => startDrag(e, 'move', layer.id)}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
                }}
                className={`absolute rounded-lg cursor-grab active:cursor-grabbing transition-opacity ${
                  isDraggingThis
                    ? 'ring-2 ring-blue-600 bg-blue-500/10 opacity-100 z-20'
                    : isSelected
                    ? 'ring-1 ring-blue-600/0 group-hover:ring-blue-600/80 pointer-coarse:ring-blue-600/80 opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100 z-10'
                    : 'ring-1 ring-slate-400/0 group-hover:ring-slate-500/60 opacity-0 group-hover:opacity-80 z-10'
                }`}
              >
                {isSelected && (
                  <>
                    <button
                      type="button"
                      aria-label="Pivoter le logo"
                      onPointerDown={(e) => startDrag(e, 'rotate', layer.id)}
                      className={`studio-handle absolute -top-6 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-blue-600 shadow-xs cursor-ew-resize ${full ? '' : 'max-lg:hidden'}`}
                    />
                    <div
                      aria-hidden="true"
                      className={`${full ? '' : 'max-lg:hidden'} pointer-events-none absolute -top-2.5 left-1/2 -translate-x-px w-px h-2.5 bg-blue-600`}
                    />
                    <button
                      type="button"
                      aria-label="Redimensionner le logo"
                      onPointerDown={(e) => startDrag(e, 'resize', layer.id)}
                      className={`studio-handle absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-xs bg-white border-2 border-blue-600 shadow-xs cursor-nwse-resize ${full ? '' : 'max-lg:hidden'}`}
                    />
                  </>
                )}

                {isDraggingThis && activeDrag && (
                  <div className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-mono tabular-nums whitespace-nowrap shadow-sm">
                    {activeDrag.mode === 'move' &&
                      `${Math.round(layer.x)}% · ${Math.round(layer.y)}%`}
                    {activeDrag.mode === 'resize' && `${layer.size}%`}
                    {activeDrag.mode === 'rotate' && `${layer.rotation}°`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Unboxed Metadata & Real-Time Verification */}
      <div className={`${full ? 'w-full mt-4' : 'flex-1 min-w-0 lg:w-full lg:mt-4'} space-y-3`}>
        {!full && (
          <div className="lg:hidden flex items-center gap-1">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Annuler"
              className="w-11 h-11 inline-flex items-center justify-center text-slate-800 bg-slate-100 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Rétablir"
              className="w-11 h-11 inline-flex items-center justify-center text-slate-800 bg-slate-100 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onReset}
              aria-label="Tout réinitialiser"
              className="w-11 h-11 inline-flex items-center justify-center text-slate-800 bg-slate-100 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>
        )}
        <div className={`${full ? 'flex' : 'hidden lg:flex'} flex-wrap items-center justify-between gap-2 text-xs text-slate-600`}>
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span>
              {verification
                ? `${verification.moduleCount} × ${verification.moduleCount} points`
                : 'Calcul…'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Correction {config.style.errorCorrection}</span>
            <span aria-hidden="true">·</span>
            <span>
              Contraste {verification ? `${verification.contrastRatio}:1` : '—'}
            </span>
            {activeLayers.length > 0 && verification && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {activeLayers.length} logo{activeLayers.length > 1 ? 's' : ''} (
                  {verification.logoCoveragePct}%)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Real Decodability Feedback + 1-Click Quick Fixes */}
        {verification && (
          <div
            role="status"
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border text-xs ${
              full ? 'px-3.5 py-2.5' : 'px-2.5 py-2 lg:px-3.5 lg:py-2.5'
            } ${
              verification.level === 'ok'
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : verification.level === 'warn'
                ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                : 'bg-red-50/80 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {verification.level === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    verification.level === 'warn' ? 'text-amber-700' : 'text-red-700'
                  }`}
                />
              )}
              <div className="min-w-0">
                <p className="font-semibold">
                  {!verification.scannable
                    ? 'QR code illisible'
                    : verification.level === 'bad'
                    ? 'Risque de ne pas se lire'
                    : 'QR code lisible'}
                </p>
                {verification.warning ? (
                  <p className="mt-0.5">{verification.warning}</p>
                ) : (
                  <p className={`${full ? '' : 'max-lg:hidden'} mt-0.5 truncate`}>
                    Contenu décodé : {verification.decodedText}
                  </p>
                )}
              </div>
            </div>

            {verification.warning && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(verification.level === 'bad' || verification.contrastRatio < 4.5) && (
                  <button
                    type="button"
                    onClick={() => onConfigChange(makeReadable(config, verification.contrastRatio))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-red-800 text-white rounded-md hover:bg-red-900 whitespace-nowrap cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Rendre lisible</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Export & Print Sheet Bar */}
        <div className={`${full ? 'flex' : 'hidden lg:flex'} pt-2 flex-wrap items-center justify-between gap-2.5`}>
          <div className="flex items-center gap-2">
            <label
              htmlFor="export-res"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Résolution PNG
            </label>
            <select
              id="export-res"
              value={exportResolution}
              onChange={(e) => onExportResolutionChange(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
            >
              <option value={512}>512 px</option>
              <option value={1024}>1024 px</option>
              <option value={2048}>2048 px</option>
              <option value={4096}>4096 px</option>
            </select>
          </div>

          <div className="max-lg:w-full max-lg:grid max-lg:grid-cols-2 flex flex-wrap items-center gap-2 max-lg:[&>button]:justify-center max-lg:[&>button]:text-sm">
            {CAN_SHARE && (
              <button
                type="button"
                onClick={() => void onShare()}
                className="lg:hidden col-span-2 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Partager l’image</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Enregistré</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Sauvegarder</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copyState === 'ok' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copié</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copyState === 'failed' ? 'Copie refusée' : 'Copier'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPrintModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Planche PDF A4</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownload('svg')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {downloaded === 'svg' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Download className="w-3.5 h-3.5" />}
              <span>{downloaded === 'svg' ? 'Téléchargé' : 'SVG'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownload('png')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer max-lg:col-span-2 max-lg:order-first"
            >
              {downloaded === 'png' ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              <span aria-live="polite">{downloaded === 'png' ? 'Image téléchargée' : 'Télécharger en PNG'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
