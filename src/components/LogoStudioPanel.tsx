import { useRef, useState } from 'react';
import {
  Upload,
  Trash2,
  RotateCcw,
  Move,
  Sparkles,
  Crosshair,
  Wand2,
  Plus,
  Eye,
  EyeOff,
  Image as ImageIcon,
} from 'lucide-react';
import {
  LogoFrameShape,
  QRBackgroundImageConfig,
  QRLogoLayer,
} from '../types/qr';
import { STARTER_LOGOS, createMonogramLogoDataUrl } from '../data/starterLogos';
import { removeUniformBackground } from '../utils/magicWand';
import { createEmptyLogoLayer } from '../utils/qrPayload';

interface LogoStudioPanelProps {
  logos: QRLogoLayer[];
  selectedLayerId: string;
  bgImage: QRBackgroundImageConfig;
  matrixSize: number;
  onSelectLayer: (id: string) => void;
  onChangeLogos: (next: QRLogoLayer[]) => void;
  onChangeBgImage: (next: QRBackgroundImageConfig) => void;
}

/** Neuf positions qui ne touchent jamais les trois grands coins (7 points de côté chacun). */
function positionPresets(layer: QRLogoLayer, matrixSize: number) {
  const half = layer.size / 2 + (layer.frameShape === 'none' ? 0 : layer.framePadding * 0.25);
  const corner = Math.min(50, Math.ceil((7 / matrixSize) * 100 + half + 1));
  const edge = Math.min(50, Math.max(22, Math.ceil(half + 6)));
  return [
    { label: 'Haut gauche', x: corner, y: corner },
    { label: 'Haut centre', x: 50, y: edge },
    { label: 'Haut droite', x: 100 - corner, y: corner },
    { label: 'Milieu gauche', x: edge, y: 50 },
    { label: 'Centre', x: 50, y: 50 },
    { label: 'Milieu droite', x: 100 - edge, y: 50 },
    { label: 'Bas gauche', x: corner, y: 100 - corner },
    { label: 'Bas centre', x: 50, y: 100 - edge },
    { label: 'Bas droite', x: 100 - Math.max(24, edge), y: 100 - Math.max(24, edge) },
  ];
}

export function LogoStudioPanel({
  logos,
  selectedLayerId,
  bgImage,
  matrixSize,
  onSelectLayer,
  onChangeLogos,
  onChangeBgImage,
}: LogoStudioPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgFileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [monogramText, setMonogramText] = useState('QR');
  const [monogramBg, setMonogramBg] = useState('#1D4ED8');
  const [monogramFg, setMonogramFg] = useState('#FFFFFF');
  const [wandTolerance, setWandTolerance] = useState(36);
  const [wandBusy, setWandBusy] = useState(false);

  const selectedLayer =
    logos.find((l) => l.id === selectedLayerId) ?? logos[0];

  const updateSelectedLayer = (patch: Partial<QRLogoLayer>) => {
    if (!selectedLayer) return;
    onChangeLogos(
      logos.map((l) => (l.id === selectedLayer.id ? { ...l, ...patch } : l))
    );
  };

  const handleAddLayer = () => {
    if (logos.length >= 4) return;
    const newId = `layer-${Date.now()}`;
    const offsetPos = {
      ...[{ x: 78, y: 78 }, { x: 22, y: 50 }, { x: 78, y: 50 }][logos.length - 1],
      size: 15,
    };
    const nextLayer = createEmptyLogoLayer(newId, {
      ...offsetPos,
      frameShape: 'circle',
      framePadding: 6,
    });
    onChangeLogos([...logos, nextLayer]);
    onSelectLayer(newId);
  };

  const handleRemoveLayer = (id: string) => {
    if (logos.length <= 1) {
      updateSelectedLayer({
        enabled: false,
        dataUrl: null,
        originalDataUrl: null,
        bgRemoved: false,
        name: '',
      });
      return;
    }
    const filtered = logos.filter((l) => l.id !== id);
    onChangeLogos(filtered);
    if (selectedLayerId === id && filtered[0]) {
      onSelectLayer(filtered[0].id);
    }
  };

  const handleFile = (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('Veuillez importer une image PNG, SVG, JPG ou WebP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const aspect =
          img.naturalWidth && img.naturalHeight
            ? img.naturalWidth / img.naturalHeight
            : 1;
        updateSelectedLayer({
          enabled: true,
          dataUrl,
          originalDataUrl: dataUrl,
          bgRemoved: false,
          name: file.name.replace(/\.[^.]+$/, ''),
          aspectRatio: Math.round(aspect * 100) / 100,
        });
      };
      img.onerror = () => {
        setUploadError('Impossible de lire cette image. Essayez un autre fichier.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleBgImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChangeBgImage({
        ...bgImage,
        enabled: true,
        dataUrl: reader.result as string,
        name: file.name.replace(/\.[^.]+$/, ''),
      });
    };
    reader.readAsDataURL(file);
  };

  const runMagicWand = async (tol: number) => {
    if (!selectedLayer?.dataUrl) return;
    const source = selectedLayer.originalDataUrl || selectedLayer.dataUrl;
    setWandBusy(true);
    try {
      const result = await removeUniformBackground(source, tol);
      updateSelectedLayer({
        originalDataUrl: source,
        dataUrl: result.dataUrl,
        bgRemoved: true,
      });
    } catch {
      setUploadError('Impossible de détourer cette image.');
    } finally {
      setWandBusy(false);
    }
  };

  const restoreOriginalLogo = () => {
    if (!selectedLayer?.originalDataUrl) return;
    updateSelectedLayer({
      dataUrl: selectedLayer.originalDataUrl,
      bgRemoved: false,
    });
  };

  const applyMonogram = () => {
    const clean = monogramText.trim() || 'QR';
    const dataUrl = createMonogramLogoDataUrl(clean, monogramBg, monogramFg, 'rounded');
    updateSelectedLayer({
      enabled: true,
      dataUrl,
      originalDataUrl: dataUrl,
      bgRemoved: false,
      name: `Monogramme ${clean.toUpperCase()}`,
      aspectRatio: 1,
    });
  };

  const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

  return (
    <div className="space-y-5">
      {/* Multi-Layer Selector */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-600">
            Logos ({logos.length}/4)
          </span>
          {logos.length < 4 && logos.every((l) => l.dataUrl) && (
            <button
              type="button"
              onClick={handleAddLayer}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter un logo</span>
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {logos.map((layer, idx) => {
            const isSelected = layer.id === selectedLayer?.id;
            return (
              <div
                key={layer.id}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectLayer(layer.id)}
                  className="flex-1 flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                >
                  <div className="w-7 h-7 rounded bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                    {layer.dataUrl ? (
                      <img
                        src={layer.dataUrl}
                        alt={layer.name || `Logo ${idx + 1}`}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <span className="text-[11px] font-mono text-slate-400">
                        {idx + 1}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-900 truncate">
                      {layer.name || 'Aucun logo pour l’instant'}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {Math.round(layer.x)}% · {Math.round(layer.y)}% · {layer.size}%
                    </p>
                  </div>
                </button>

                {layer.dataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeLogos(
                        logos.map((l) =>
                          l.id === layer.id ? { ...l, enabled: !l.enabled } : l
                        )
                      )
                    }
                    title={layer.enabled ? 'Masquer ce logo' : 'Afficher ce logo'}
                    aria-label={layer.enabled ? 'Masquer' : 'Afficher'}
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer shrink-0"
                  >
                    {layer.enabled ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 opacity-50" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleRemoveLayer(layer.id)}
                  title="Supprimer ce logo"
                  aria-label="Supprimer le logo"
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Layer Upload Dropzone */}
      <div className="pt-2 border-t border-slate-200/80">
        <span className={labelCls}>Image du logo</span>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFile(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-dashed transition-colors cursor-pointer ${
            dragOver
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = '';
            }}
          />
          {selectedLayer?.dataUrl ? (
            <div className="flex items-center gap-3 w-full">
              <div className="w-10 h-10 rounded-lg studio-checker-bg border border-slate-200 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                <img
                  src={selectedLayer.dataUrl}
                  alt={selectedLayer.name || 'Logo actif'}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-900 truncate">
                  {selectedLayer.name || 'Logo personnalisé'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Cliquez, glissez ou collez (Ctrl+V) pour remplacer
                </p>
              </div>
            </div>
          ) : (
            <>
              <Upload className="w-4 h-4 text-slate-500" />
              <div className="text-center">
                <p className="text-xs font-medium text-slate-800">
                  Importer un logo
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  PNG, SVG, JPG, WebP ou collez avec Ctrl+V
                </p>
              </div>
            </>
          )}
        </div>
        {uploadError && (
          <p className="mt-1.5 text-xs text-red-600">{uploadError}</p>
        )}

        {/* Magic Wand Background Removal */}
        {selectedLayer?.enabled && selectedLayer.dataUrl && (
          <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Wand2 className="w-3.5 h-3.5 text-blue-700" />
                <span>Baguette magique (fond uni)</span>
              </div>
              {selectedLayer.bgRemoved && (
                <button
                  type="button"
                  onClick={restoreOriginalLogo}
                  className="text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Restaurer l’original
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex-1">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-600">Tolérance</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {wandTolerance}
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={75}
                  step={2}
                  value={wandTolerance}
                  onChange={(e) => {
                    const nextTol = Number(e.target.value);
                    setWandTolerance(nextTol);
                    if (selectedLayer.bgRemoved) {
                      void runMagicWand(nextTol);
                    }
                  }}
                  className="w-full studio-slider"
                />
              </div>
              <button
                type="button"
                disabled={wandBusy}
                onClick={() => void runMagicWand(wandTolerance)}
                className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {wandBusy
                  ? 'Détourage…'
                  : selectedLayer.bgRemoved
                  ? 'Réappliquer'
                  : 'Supprimer le fond'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Starter Logos & Monogram */}
      <div className="pt-2 border-t border-slate-200/80 space-y-3">
        <span className={labelCls}>Icônes prêtes à incruster</span>
        <div className="grid grid-cols-4 gap-2">
          {STARTER_LOGOS.map((item) => {
            const isSelected =
              selectedLayer?.enabled && selectedLayer.dataUrl === item.dataUrl;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  updateSelectedLayer({
                    enabled: true,
                    dataUrl: item.dataUrl,
                    originalDataUrl: item.dataUrl,
                    bgRemoved: false,
                    name: item.label,
                    aspectRatio: 1,
                  })
                }
                title={item.label}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <img
                  src={item.dataUrl}
                  alt={item.label}
                  className="w-6 h-6 object-contain"
                />
                <span className="text-[11px] font-medium text-slate-700 truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Monogram Generator */}
        <div className="pt-1">
          <span className={labelCls}>Ou créer un badge initiales</span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={3}
              value={monogramText}
              onChange={(e) => setMonogramText(e.target.value)}
              placeholder="QR"
              aria-label="Initiales du badge"
              className="w-16 px-2.5 py-1.5 text-sm font-semibold uppercase text-center bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
            <input
              type="color"
              value={monogramBg}
              onChange={(e) => setMonogramBg(e.target.value)}
              title="Couleur du badge"
              aria-label="Couleur du badge"
              className="w-9 h-9 p-0.5 rounded-lg border border-slate-200 bg-white cursor-pointer shrink-0"
            />
            <input
              type="color"
              value={monogramFg}
              onChange={(e) => setMonogramFg(e.target.value)}
              title="Couleur du texte"
              aria-label="Couleur du texte"
              className="w-9 h-9 p-0.5 rounded-lg border border-slate-200 bg-white cursor-pointer shrink-0"
            />
            <button
              type="button"
              onClick={applyMonogram}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Appliquer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Position & Incrustation Controls for Selected Layer */}
      {selectedLayer?.enabled && selectedLayer.dataUrl ? (
        <div className="pt-3 border-t border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Move className="w-3.5 h-3.5 text-blue-700" />
              <span>Position du logo</span>
            </div>
            <button
              type="button"
              onClick={() =>
                updateSelectedLayer({ x: 50, y: 50, rotation: 0 })
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Recentrer</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {positionPresets(selectedLayer, matrixSize).map((pos) => {
              const active =
                Math.abs(selectedLayer.x - pos.x) <= 2 &&
                Math.abs(selectedLayer.y - pos.y) <= 2;
              return (
                <button
                  key={pos.label}
                  type="button"
                  onClick={() =>
                    updateSelectedLayer({ x: pos.x, y: pos.y })
                  }
                  className={`px-2 py-1.5 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {pos.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Position X</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {Math.round(selectedLayer.x)}%
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={92}
                step={1}
                value={selectedLayer.x}
                onChange={(e) =>
                  updateSelectedLayer({ x: Number(e.target.value) })
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Position Y</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {Math.round(selectedLayer.y)}%
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={92}
                step={1}
                value={selectedLayer.y}
                onChange={(e) =>
                  updateSelectedLayer({ y: Number(e.target.value) })
                }
                className="w-full studio-slider"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Taille</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {selectedLayer.size}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={40}
                step={1}
                value={selectedLayer.size}
                onChange={(e) =>
                  updateSelectedLayer({ size: Number(e.target.value) })
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Rotation</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {selectedLayer.rotation}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={selectedLayer.rotation}
                  onChange={(e) =>
                    updateSelectedLayer({ rotation: Number(e.target.value) })
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Opacité</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {selectedLayer.opacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  step={5}
                  value={selectedLayer.opacity}
                  onChange={(e) =>
                    updateSelectedLayer({ opacity: Number(e.target.value) })
                  }
                  className="w-full studio-slider"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/80 space-y-3">
            <span className={labelCls}>Cadre autour du logo</span>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'none', label: 'Aucun' },
                  { id: 'square', label: 'Carré' },
                  { id: 'rounded', label: 'Arrondi' },
                  { id: 'circle', label: 'Cercle' },
                ] as { id: LogoFrameShape; label: string }[]
              ).map((shape) => (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() =>
                    updateSelectedLayer({ frameShape: shape.id })
                  }
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedLayer.frameShape === shape.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {shape.label}
                </button>
              ))}
            </div>

            {selectedLayer.frameShape !== 'none' && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="color"
                    value={selectedLayer.frameColor}
                    onChange={(e) =>
                      updateSelectedLayer({ frameColor: e.target.value })
                    }
                    aria-label="Couleur du cadre"
                    className="w-8 h-8 p-0.5 rounded-lg border border-slate-200 bg-white cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-600 uppercase">
                    {selectedLayer.frameColor}
                  </span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-600">Marge autour</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {selectedLayer.framePadding}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={selectedLayer.framePadding}
                    onChange={(e) =>
                      updateSelectedLayer({
                        framePadding: Number(e.target.value),
                      })
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedLayer.excavate}
                onChange={(e) =>
                  updateSelectedLayer({ excavate: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-800">
                  Effacer les points sous le logo
                </span>
                <span className="block text-xs text-slate-500">
                  Le logo se détache mieux.
                </span>
              </div>
            </label>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
          <Crosshair className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            Importez une image, collez avec Ctrl+V ou choisissez une icône pour ajouter un logo.
          </span>
        </div>
      )}

      {/* Background Image Behind QR Modules */}
      <div className="pt-3 border-t border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <ImageIcon className="w-3.5 h-3.5 text-slate-600" />
            <span>Image de fond</span>
          </div>
          {bgImage.enabled && bgImage.dataUrl && (
            <button
              type="button"
              onClick={() =>
                onChangeBgImage({
                  ...bgImage,
                  enabled: false,
                  dataUrl: null,
                  name: '',
                })
              }
              className="text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer whitespace-nowrap"
            >
              Retirer
            </button>
          )}
        </div>

        <input
          ref={bgFileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleBgImageFile(file);
            e.target.value = '';
          }}
        />

        {bgImage.enabled && bgImage.dataUrl ? (
          <div className="space-y-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={bgImage.dataUrl}
                  alt={bgImage.name || 'Image de fond'}
                  className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0"
                />
                <span className="text-xs font-medium text-slate-800 truncate">
                  {bgImage.name || 'Fond personnalisé'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => bgFileInputRef.current?.click()}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
              >
                Changer
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-600">Opacité image</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {bgImage.opacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={bgImage.opacity}
                  onChange={(e) =>
                    onChangeBgImage({
                      ...bgImage,
                      opacity: Number(e.target.value),
                    })
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-600">Voile clair</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {bgImage.washOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={5}
                  value={bgImage.washOpacity}
                  onChange={(e) =>
                    onChangeBgImage({
                      ...bgImage,
                      washOpacity: Number(e.target.value),
                    })
                  }
                  className="w-full studio-slider"
                />
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => bgFileInputRef.current?.click()}
            className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            Importer une photo ou texture en arrière-plan
          </button>
        )}
      </div>
    </div>
  );
}
