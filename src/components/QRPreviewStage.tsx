import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  Copy,
  Check,
  Bookmark,
  Move,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import {
  CanvasBackdrop,
  QRLogoConfig,
  QRProjectConfig,
  QRStyleConfig,
  ScanVerificationResult,
} from '../types/qr';
import {
  getOuterFrameLayout,
  QRLayoutMetrics,
  renderQRToCanvas,
  verifyQRScannability,
} from '../utils/qrRenderer';

interface QRPreviewStageProps {
  config: QRProjectConfig;
  loadedLogoImage: HTMLImageElement | null;
  backdrop: CanvasBackdrop;
  onBackdropChange: (next: CanvasBackdrop) => void;
  onLogoChange: (next: QRLogoConfig) => void;
  onStyleChange: (next: QRStyleConfig) => void;
  exportResolution: number;
  onExportResolutionChange: (size: number) => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onCopyPng: () => Promise<void>;
  onSaveToHistory: () => void;
  onVerificationUpdate: (result: ScanVerificationResult) => void;
}

type DragMode = 'move' | 'resize' | 'rotate';

export function QRPreviewStage({
  config,
  loadedLogoImage,
  backdrop,
  onBackdropChange,
  onLogoChange,
  onStyleChange,
  exportResolution,
  onExportResolutionChange,
  onExportPng,
  onExportSvg,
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
  const dragModeRef = useRef<DragMode | null>(null);

  const [verification, setVerification] = useState<ScanVerificationResult | null>(
    null
  );
  const [activeDragMode, setActiveDragMode] = useState<DragMode | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({
    x: false,
    y: false,
  });
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Render preview canvas & run real jsQR scan check
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const baseWidth = 720;
    const { matrix, layout } = renderQRToCanvas(
      canvas,
      config,
      baseWidth,
      loadedLogoImage
    );
    matrixSizeRef.current = matrix.size;
    layoutRef.current = layout;

    const timer = window.setTimeout(() => {
      const result = verifyQRScannability(config, loadedLogoImage);
      setVerification(result);
      onVerificationUpdate(result);
    }, 60);

    return () => window.clearTimeout(timer);
  }, [config, loadedLogoImage, onVerificationUpdate]);

  const logoActive = Boolean(config.logo.enabled && config.logo.dataUrl);

  // Compute exact QR matrix geometry relative to stageBox
  const layout = getOuterFrameLayout(config.outerFrame, 720);
  const mCount = verification?.moduleCount ?? matrixSizeRef.current;
  const totalModules = mCount + config.style.quietZone * 2;
  const quietFrac = config.style.quietZone / totalModules;
  const matrixFrac = mCount / totalModules;

  // Matrix rectangle inside normalized [0..1] stageBox
  const matrixLeftPct =
    ((layout.qrX + layout.qrSize * quietFrac) / layout.canvasWidth) * 100;
  const matrixTopPct =
    ((layout.qrY + layout.qrSize * quietFrac) / layout.canvasHeight) * 100;
  const matrixWidthPct = ((layout.qrSize * matrixFrac) / layout.canvasWidth) * 100;
  const matrixHeightPct =
    ((layout.qrSize * matrixFrac) / layout.canvasHeight) * 100;

  const overlayLeftPct = matrixLeftPct + (config.logo.x / 100) * matrixWidthPct;
  const overlayTopPct = matrixTopPct + (config.logo.y / 100) * matrixHeightPct;

  const aspect = Math.max(0.25, Math.min(4, config.logo.aspectRatio || 1));
  const overlayWidthPct =
    (config.logo.size / 100) * matrixWidthPct * (aspect >= 1 ? 1 : aspect);
  const overlayHeightPct =
    (config.logo.size / 100) * matrixHeightPct * (aspect >= 1 ? 1 / aspect : 1);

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
      clientX,
      clientY,
    };
  };

  const applyDrag = (clientX: number, clientY: number, mode: DragMode) => {
    const coords = getPointerMatrixCoords(clientX, clientY);
    if (!coords) return;

    if (mode === 'move') {
      let pctX = Math.max(8, Math.min(92, coords.pctX));
      let pctY = Math.max(8, Math.min(92, coords.pctY));

      const snapX = Math.abs(pctX - 50) <= 2.4;
      const snapY = Math.abs(pctY - 50) <= 2.4;
      if (snapX) pctX = 50;
      if (snapY) pctY = 50;

      setSnapGuides({ x: snapX, y: snapY });
      onLogoChange({
        ...config.logo,
        x: Math.round(pctX * 10) / 10,
        y: Math.round(pctY * 10) / 10,
      });
    } else if (mode === 'resize') {
      const logoCenterX = coords.mLeft + (config.logo.x / 100) * coords.mW;
      const logoCenterY = coords.mTop + (config.logo.y / 100) * coords.mH;
      const dx = Math.abs(clientX - logoCenterX);
      const dy = Math.abs(clientY - logoCenterY);
      const dist = Math.max(dx, dy) * 2;
      const newSize = Math.round(
        Math.max(10, Math.min(40, (dist / coords.mW) * 100))
      );
      onLogoChange({
        ...config.logo,
        size: newSize,
      });
    } else if (mode === 'rotate') {
      const logoCenterX = coords.mLeft + (config.logo.x / 100) * coords.mW;
      const logoCenterY = coords.mTop + (config.logo.y / 100) * coords.mH;
      const rad = Math.atan2(clientX - logoCenterX, logoCenterY - clientY);
      let deg = Math.round((rad * 180) / Math.PI);
      if (Math.abs(deg) <= 4) deg = 0;
      else if (Math.abs(deg - 90) <= 4) deg = 90;
      else if (Math.abs(deg + 90) <= 4) deg = -90;
      else if (Math.abs(Math.abs(deg) - 180) <= 4) deg = 180;
      onLogoChange({
        ...config.logo,
        rotation: deg,
      });
    }
  };

  const startDrag = (
    e: React.PointerEvent<HTMLElement>,
    mode: DragMode
  ) => {
    if (!logoActive) return;
    e.stopPropagation();
    stageBoxRef.current?.setPointerCapture(e.pointerId);
    dragModeRef.current = mode;
    setActiveDragMode(mode);
    if (mode === 'move') {
      applyDrag(e.clientX, e.clientY, mode);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragModeRef.current) return;
    applyDrag(e.clientX, e.clientY, dragModeRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragModeRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragModeRef.current = null;
    setActiveDragMode(null);
    setSnapGuides({ x: false, y: false });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!logoActive) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onLogoChange({ ...config.logo, x: Math.max(8, config.logo.x - step) });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onLogoChange({ ...config.logo, x: Math.min(92, config.logo.x + step) });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onLogoChange({ ...config.logo, y: Math.max(8, config.logo.y - step) });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onLogoChange({ ...config.logo, y: Math.min(92, config.logo.y + step) });
    }
  };

  const handleCopy = async () => {
    await onCopyPng();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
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
    <div className="flex flex-col items-center w-full">
      {/* Stage Top Toolbar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-3">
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

        {logoActive && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Move className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="whitespace-nowrap">
              Glisser · Poignée coin = taille · Poignée haut = rotation
            </span>
            {(Math.abs(config.logo.x - 50) > 0.5 ||
              Math.abs(config.logo.y - 50) > 0.5 ||
              config.logo.rotation !== 0) && (
              <button
                type="button"
                onClick={() =>
                  onLogoChange({ ...config.logo, x: 50, y: 50, rotation: 0 })
                }
                title="Recentrer le logo"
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
        className={`w-full rounded-2xl border border-slate-200 p-6 sm:p-10 flex items-center justify-center transition-colors ${stageBgClass}`}
      >
        <div
          ref={stageBoxRef}
          tabIndex={logoActive ? 0 : -1}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => startDrag(e, 'move')}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            aspectRatio: `${layout.canvasWidth} / ${layout.canvasHeight}`,
          }}
          className={`group relative w-full max-w-[390px] select-none touch-none rounded-xl shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            logoActive ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            className="w-full h-full block rounded-xl"
            aria-label="Aperçu du QR code généré"
          />

          {/* Snap Crosshair Guides while moving */}
          {activeDragMode === 'move' && snapGuides.x && (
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
          {activeDragMode === 'move' && snapGuides.y && (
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

          {/* Direct Manipulation Transform Gizmo */}
          {logoActive && (
            <div
              style={{
                left: `${overlayLeftPct}%`,
                top: `${overlayTopPct}%`,
                width: `${overlayWidthPct}%`,
                height: `${overlayHeightPct}%`,
                transform: `translate(-50%, -50%) rotate(${config.logo.rotation}deg)`,
              }}
              className={`absolute rounded-lg transition-opacity ${
                activeDragMode
                  ? 'ring-2 ring-blue-600 bg-blue-500/10 opacity-100'
                  : 'ring-1 ring-blue-600/0 group-hover:ring-blue-600/70 group-focus-visible:ring-blue-600/80 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              }`}
            >
              {/* Top Rotation Knob */}
              <button
                type="button"
                aria-label="Pivoter le logo"
                onPointerDown={(e) => startDrag(e, 'rotate')}
                className="absolute -top-6 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-blue-600 shadow-xs cursor-ew-resize flex items-center justify-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-px w-px h-2.5 bg-blue-600"
              />

              {/* Bottom-Right Resize Handle */}
              <button
                type="button"
                aria-label="Redimensionner le logo"
                onPointerDown={(e) => startDrag(e, 'resize')}
                className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-xs bg-white border-2 border-blue-600 shadow-xs cursor-nwse-resize"
              />

              {/* Live HUD Tooltip while dragging */}
              {activeDragMode && (
                <div className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-mono tabular-nums whitespace-nowrap shadow-sm">
                  {activeDragMode === 'move' &&
                    `${Math.round(config.logo.x)}% · ${Math.round(config.logo.y)}%`}
                  {activeDragMode === 'resize' && `${config.logo.size}%`}
                  {activeDragMode === 'rotate' && `${config.logo.rotation}°`}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Unboxed Metadata & Real-Time Verification */}
      <div className="w-full mt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span>
              {verification
                ? `${verification.moduleCount} × ${verification.moduleCount} modules`
                : 'Calcul…'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Correction {config.style.errorCorrection}</span>
            <span aria-hidden="true">·</span>
            <span>
              Contraste {verification ? `${verification.contrastRatio}:1` : '—'}
            </span>
            {logoActive && verification && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Logo {Math.round(config.logo.x)}% / {Math.round(config.logo.y)}% (
                  {verification.logoCoveragePct}%)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Real jsQR Decodability Feedback + 1-Click Quick Fixes */}
        {verification && (
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs ${
              verification.scannable && !verification.warning
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : verification.scannable
                ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                : 'bg-red-50/80 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {verification.scannable && !verification.warning ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    verification.scannable ? 'text-amber-700' : 'text-red-700'
                  }`}
                />
              )}
              <div className="min-w-0">
                <p className="font-semibold">
                  {verification.scannable
                    ? 'QR code vérifié et scannable'
                    : 'Lecture impossible dans cette configuration'}
                </p>
                {verification.warning ? (
                  <p className="mt-0.5 opacity-90">{verification.warning}</p>
                ) : (
                  <p className="mt-0.5 opacity-80 truncate font-mono text-[11px]">
                    Contenu décodé : {verification.decodedText}
                  </p>
                )}
              </div>
            </div>

            {verification.warning && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {config.style.errorCorrection !== 'H' && (
                  <button
                    type="button"
                    onClick={() =>
                      onStyleChange({ ...config.style, errorCorrection: 'H' })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-white border border-slate-300 text-slate-900 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <Wrench className="w-3 h-3" />
                    <span>Correction H</span>
                  </button>
                )}
                {verification.touchesFinder && (
                  <button
                    type="button"
                    onClick={() =>
                      onLogoChange({ ...config.logo, x: 50, y: 50 })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-white border border-slate-300 text-slate-900 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Recentrer</span>
                  </button>
                )}
                {logoActive && config.logo.size > 24 && !verification.scannable && (
                  <button
                    type="button"
                    onClick={() => onLogoChange({ ...config.logo, size: 22 })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-white border border-slate-300 text-slate-900 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <span>Réduire à 22%</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Export & Save Bar */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5">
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

          <div className="flex flex-wrap items-center gap-2">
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
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copié</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copier</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onExportSvg}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG vectoriel</span>
            </button>

            <button
              type="button"
              onClick={onExportPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG HD</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
