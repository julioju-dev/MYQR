import { useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  CheckCircle2,
  AlertTriangle,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import { QRProjectConfig, ScanVerificationResult } from '../types/qr';

interface ScanGuideViewProps {
  config: QRProjectConfig;
  verification: ScanVerificationResult | null;
  onBackToEditor: () => void;
}

export function ScanGuideView({
  config,
  verification,
  onBackToEditor,
}: ScanGuideViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [testedFileName, setTestedFileName] = useState<string | null>(null);
  const [externalResult, setExternalResult] = useState<{
    ok: boolean;
    text: string | null;
  } | null>(null);

  const handleTestImage = (file: File) => {
    setTestedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(data.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        setExternalResult({
          ok: Boolean(decoded?.data),
          text: decoded?.data ?? null,
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const checks = [
    {
      label: 'Décodage optique (jsQR)',
      ok: Boolean(verification?.scannable),
      detail: verification?.scannable
        ? 'Contenu lu avec succès sur le rendu actuel'
        : 'Échec de lecture — ajustez la taille ou la position du logo',
    },
    {
      label: 'Coins de repérage (3 yeux)',
      ok: !verification?.touchesFinder,
      detail: verification?.touchesFinder
        ? 'Le logo empiète sur un coin de repérage'
        : 'Les trois repères de positionnement sont intacts',
    },
    {
      label: 'Ratio de contraste',
      ok: (verification?.contrastRatio ?? 0) >= 4.5,
      detail: verification
        ? `${verification.contrastRatio}:1 (recommandé ≥ 4,5:1 pour l’impression)`
        : 'Calcul en cours',
    },
    {
      label: 'Correction d’erreur & incrustation',
      ok:
        !config.logos.some((l) => l.enabled && l.dataUrl) ||
        config.style.errorCorrection === 'H' ||
        (verification?.logoCoveragePct ?? 0) <= 12,
      detail: config.logos.some((l) => l.enabled && l.dataUrl)
        ? `Niveau ${config.style.errorCorrection} · Surface couverte : ${verification?.logoCoveragePct ?? 0}%`
        : `Niveau ${config.style.errorCorrection} actif`,
    },
  ];

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Vérification et qualité de scan
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Contrôlez la lisibilité réelle de votre QR code avant impression ou testez n’importe quel fichier image QR existant.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToEditor}
          className="px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Retour à l’éditeur
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Current QR Audit */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Audit de votre QR code actuel
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {checks.map((check) => (
              <div
                key={check.label}
                className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3"
              >
                {check.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {check.label}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{check.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* External Image Decoder */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tester une image QR exportée
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Importez un PNG ou JPG pour vérifier ce qu’un lecteur optique décode réellement.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full flex flex-col items-center justify-center gap-2 p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-50 hover:border-slate-400 transition-colors cursor-pointer"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleTestImage(file);
                e.target.value = '';
              }}
            />
            <Upload className="w-5 h-5 text-slate-500" />
            <span className="text-xs font-medium text-slate-800">
              Choisir une image à décoder
            </span>
          </button>

          {externalResult && (
            <div
              className={`p-4 rounded-xl border text-xs ${
                externalResult.ok
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-red-50/80 border-red-200 text-red-900'
              }`}
            >
              <p className="font-semibold">
                {testedFileName} —{' '}
                {externalResult.ok ? 'Décodage réussi' : 'Aucun QR code détecté'}
              </p>
              {externalResult.text && (
                <p className="mt-1.5 font-mono text-[11px] break-all bg-white/80 p-2 rounded border border-emerald-200/70">
                  {externalResult.text}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
