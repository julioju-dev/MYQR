import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { QR_TEMPLATES, QRTemplatePreset } from '../data/presets';
import { QRProjectConfig } from '../types/qr';
import { renderQRToCanvas } from '../utils/qrRenderer';

interface TemplatesViewProps {
  currentConfig: QRProjectConfig;
  onApplyTemplate: (preset: QRTemplatePreset) => void;
}

function TemplateThumbnail({
  preset,
  currentConfig,
}: {
  preset: QRTemplatePreset;
  currentConfig: QRProjectConfig;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mergedConfig: QRProjectConfig = {
      ...currentConfig,
      style: preset.style,
      logo: {
        ...currentConfig.logo,
        ...preset.logo,
      },
      outerFrame: preset.outerFrame,
    };

    const dataUrl = mergedConfig.logo.dataUrl;
    if (mergedConfig.logo.enabled && dataUrl) {
      const img = new Image();
      img.onload = () => {
        renderQRToCanvas(canvas, mergedConfig, 320, img);
      };
      img.onerror = () => {
        renderQRToCanvas(canvas, mergedConfig, 320, null);
      };
      img.src = dataUrl;
    } else {
      renderQRToCanvas(canvas, mergedConfig, 320, null);
    }
  }, [preset, currentConfig]);

  return (
    <canvas
      ref={canvasRef}
      className="w-44 h-44 rounded-lg shadow-xs block"
      aria-label={`Aperçu du modèle ${preset.name}`}
    />
  );
}

export function TemplatesView({
  currentConfig,
  onApplyTemplate,
}: TemplatesViewProps) {
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-2xl mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
          Modèles d’incrustation et de style
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          Appliquez une direction visuelle en un clic tout en conservant votre contenu actuel. Vous pourrez ensuite déplacer le logo librement.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {QR_TEMPLATES.map((preset) => (
          <div
            key={preset.id}
            className="flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden"
          >
            <div className="studio-grid-bg py-7 px-6 flex items-center justify-center border-b border-slate-200/80">
              <TemplateThumbnail preset={preset} currentConfig={currentConfig} />
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">{preset.category}</p>
                <h2 className="mt-1 text-base font-semibold text-slate-900">
                  {preset.name}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {preset.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onApplyTemplate(preset)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Appliquer ce modèle</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
