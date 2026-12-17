import { useRef, useState } from 'react';
import {
  Upload,
  Trash2,
  RotateCcw,
  Move,
  Sparkles,
  Crosshair,
} from 'lucide-react';
import { LogoFrameShape, QRLogoConfig } from '../types/qr';
import { STARTER_LOGOS, createMonogramLogoDataUrl } from '../data/starterLogos';

interface LogoStudioPanelProps {
  logo: QRLogoConfig;
  onChange: (next: QRLogoConfig) => void;
}

const POSITION_PRESETS: { label: string; x: number; y: number }[] = [
  { label: 'Haut gauche', x: 24, y: 24 },
  { label: 'Haut centre', x: 50, y: 22 },
  { label: 'Haut droite', x: 76, y: 24 },
  { label: 'Milieu gauche', x: 22, y: 50 },
  { label: 'Centre exact', x: 50, y: 50 },
  { label: 'Milieu droite', x: 78, y: 50 },
  { label: 'Bas gauche', x: 24, y: 76 },
  { label: 'Bas centre', x: 50, y: 78 },
  { label: 'Bas droite', x: 76, y: 76 },
];

export function LogoStudioPanel({ logo, onChange }: LogoStudioPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [monogramText, setMonogramText] = useState('QR');
  const [monogramBg, setMonogramBg] = useState('#1D4ED8');
  const [monogramFg, setMonogramFg] = useState('#FFFFFF');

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
        onChange({
          ...logo,
          enabled: true,
          dataUrl,
          name: file.name.replace(/\.[^.]+$/, ''),
          aspectRatio: Math.round(aspect * 100) / 100,
        });
      };
      img.onerror = () => {
        setUploadError("Impossible de lire cette image. Essayez un autre fichier.");
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const applyMonogram = () => {
    const clean = monogramText.trim() || 'QR';
    const dataUrl = createMonogramLogoDataUrl(clean, monogramBg, monogramFg, 'rounded');
    onChange({
      ...logo,
      enabled: true,
      dataUrl,
      name: `Monogramme ${clean.toUpperCase()}`,
      aspectRatio: 1,
    });
  };

  const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

  return (
    <div className="space-y-5">
      {/* Upload Dropzone */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-slate-600">
            Importer votre logo
          </span>
          {logo.enabled && logo.dataUrl && (
            <button
              type="button"
              onClick={() =>
                onChange({ ...logo, enabled: false, dataUrl: null, name: '' })
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Retirer</span>
            </button>
          )}
        </div>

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
          className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-dashed transition-colors cursor-pointer ${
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
          {logo.enabled && logo.dataUrl ? (
            <div className="flex items-center gap-3 w-full">
              <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                <img
                  src={logo.dataUrl}
                  alt={logo.name || 'Logo actif'}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {logo.name || 'Logo personnalisé'}
                </p>
                <p className="text-xs text-slate-500">
                  Cliquez ou glissez un fichier pour remplacer
                </p>
              </div>
            </div>
          ) : (
            <>
              <Upload className="w-5 h-5 text-slate-500" />
              <div className="text-center">
                <p className="text-xs font-medium text-slate-800">
                  Glissez votre logo ici ou cliquez pour parcourir
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  PNG transparent, SVG, JPG, WebP ou collez avec Ctrl+V
                </p>
              </div>
            </>
          )}
        </div>
        {uploadError && (
          <p className="mt-1.5 text-xs text-red-600">{uploadError}</p>
        )}
      </div>

      {/* Starter Logos & Monogram */}
      <div className="pt-2 border-t border-slate-200/80 space-y-3">
        <span className={labelCls}>Icônes prêtes à incruster</span>
        <div className="grid grid-cols-4 gap-2">
          {STARTER_LOGOS.map((item) => {
            const isSelected = logo.enabled && logo.dataUrl === item.dataUrl;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...logo,
                    enabled: true,
                    dataUrl: item.dataUrl,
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
                  className="w-7 h-7 object-contain"
                />
                <span className="text-[11px] font-medium text-slate-700 truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Monogram Generator */}
        <div className="pt-2">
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

      {/* Position & Incrustation Controls */}
      {logo.enabled && logo.dataUrl && (
        <div className="pt-3 border-t border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Move className="w-3.5 h-3.5 text-blue-700" />
              <span>Position libre sur le QR</span>
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({ ...logo, x: 50, y: 50, rotation: 0 })
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Recentrer</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Glissez le logo directement sur l’aperçu à droite ou choisissez un point d’ancrage précis.
          </p>

          {/* 3x3 Anchor Grid */}
          <div className="grid grid-cols-3 gap-1.5">
            {POSITION_PRESETS.map((pos) => {
              const active =
                Math.abs(logo.x - pos.x) <= 2 && Math.abs(logo.y - pos.y) <= 2;
              return (
                <button
                  key={pos.label}
                  type="button"
                  onClick={() => onChange({ ...logo, x: pos.x, y: pos.y })}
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

          {/* Precision X / Y Sliders */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Position X</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {Math.round(logo.x)}%
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={92}
                step={1}
                value={logo.x}
                onChange={(e) =>
                  onChange({ ...logo, x: Number(e.target.value) })
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Position Y</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {Math.round(logo.y)}%
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={92}
                step={1}
                value={logo.y}
                onChange={(e) =>
                  onChange({ ...logo, y: Number(e.target.value) })
                }
                className="w-full studio-slider"
              />
            </div>
          </div>

          {/* Size, Rotation, Opacity */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Taille du logo</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {logo.size}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={40}
                step={1}
                value={logo.size}
                onChange={(e) =>
                  onChange({ ...logo, size: Number(e.target.value) })
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Rotation</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {logo.rotation}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={logo.rotation}
                  onChange={(e) =>
                    onChange({ ...logo, rotation: Number(e.target.value) })
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Opacité</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {logo.opacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  step={5}
                  value={logo.opacity}
                  onChange={(e) =>
                    onChange({ ...logo, opacity: Number(e.target.value) })
                  }
                  className="w-full studio-slider"
                />
              </div>
            </div>
          </div>

          {/* Backing Frame & Excavation */}
          <div className="pt-3 border-t border-slate-200/80 space-y-3">
            <span className={labelCls}>Détourage et cadre d’incrustation</span>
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
                  onClick={() => onChange({ ...logo, frameShape: shape.id })}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    logo.frameShape === shape.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {shape.label}
                </button>
              ))}
            </div>

            {logo.frameShape !== 'none' && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="color"
                    value={logo.frameColor}
                    onChange={(e) =>
                      onChange({ ...logo, frameColor: e.target.value })
                    }
                    aria-label="Couleur du cadre"
                    className="w-8 h-8 p-0.5 rounded-lg border border-slate-200 bg-white cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-600 uppercase">
                    {logo.frameColor}
                  </span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-600">Marge halo</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {logo.framePadding}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={logo.framePadding}
                    onChange={(e) =>
                      onChange({
                        ...logo,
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
                checked={logo.excavate}
                onChange={(e) =>
                  onChange({ ...logo, excavate: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-800">
                  Évider les points sous le logo
                </span>
                <span className="block text-xs text-slate-500">
                  Supprime proprement les modules derrière le logo pour une incrustation nette.
                </span>
              </div>
            </label>
          </div>
        </div>
      )}

      {!logo.enabled && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
          <Crosshair className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            Importez une image ou choisissez une icône ci-dessus pour activer l’incrustation et le placement libre.
          </span>
        </div>
      )}
    </div>
  );
}
