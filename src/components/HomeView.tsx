import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { QRProjectConfig, WorkspaceTab } from '../types/qr';
import { renderQRToCanvas } from '../utils/qrRenderer';
import { QR_TEMPLATES } from '../data/presets';
import { DEFAULT_QR_CONFIG } from '../utils/qrPayload';
import { AuthState, AccountConnectCard } from './AccountConnectCard';

interface HomeViewProps {
  auth: AuthState;
  onStartWithUrl: (url: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
  onConnected: () => void;
  onLogout: () => Promise<void>;
}

export function HomeView({
  auth,
  onStartWithUrl,
  onNavigate,
  onConnected,
  onLogout,
}: HomeViewProps) {
  const [quickUrl, setQuickUrl] = useState('');
  const heroCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = heroCanvasRef.current;
    if (!canvas) return;
    const preset = QR_TEMPLATES[1]; // Cobalt Multi-Calques
    const showcaseConfig: QRProjectConfig = {
      ...DEFAULT_QR_CONFIG,
      content: {
        ...DEFAULT_QR_CONFIG.content,
        type: 'url',
        url: quickUrl.trim() || 'https://myqr.julioju.com',
      },
      style: preset.style,
      logos: preset.logos,
      outerFrame: preset.outerFrame,
    };

    const loaded: Record<string, HTMLImageElement> = {};
    const active = showcaseConfig.logos.filter((l) => l.enabled && l.dataUrl);
    let remaining = active.length;

    const draw = () => {
      renderQRToCanvas(canvas, showcaseConfig, 540, loaded, null);
    };

    if (remaining === 0) {
      draw();
      return;
    }

    let cancelled = false;
    active.forEach((layer) => {
      const img = new Image();
      img.onload = () => {
        loaded[layer.id] = img;
        remaining--;
        if (remaining === 0 && !cancelled) draw();
      };
      img.onerror = () => {
        remaining--;
        if (remaining === 0 && !cancelled) draw();
      };
      img.src = layer.dataUrl!;
    });

    return () => {
      cancelled = true;
    };
  }, [quickUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = quickUrl.trim();
    // « monsite.fr » tout seul n'ouvre rien sur un téléphone : on ajoute https://.
    onStartWithUrl(/^[\w-]+(\.[\w-]+)+([/?#:]|$)/.test(value) ? `https://${value}` : value);
  };

  return (
    <div className="bg-[#F6F7F9]">
      {/* Hero Split */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 pb-12 sm:pt-14 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Studio QR · Fonctionnement local &amp; sauvegarde en ligne optionnelle
              </p>
              <h1
                className="mt-3 font-bold tracking-tight text-slate-900 text-balance leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Créez des QR codes avec votre logo incrusté où vous voulez.
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                Importez vos logos, supprimez leur fond uni en un clic, placez plusieurs logos où vous voulez et exportez vos planches A4 prêtes à imprimer.
              </p>

              <form
                onSubmit={handleSubmit}
                className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl"
              >
                <input
                  type="text"
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  required
                  autoCapitalize="none"
                  placeholder="votre-site.fr"
                  aria-label="Adresse de votre site"
                  className="flex-1 px-4 py-3 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Créer mon QR code</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigate('templates')}
                  className="font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Explorer les modèles prêts à l’emploi
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('verify')}
                  className="font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Tester un QR existant
                </button>
              </div>
            </div>

            <AccountConnectCard
              auth={auth}
              onConnected={onConnected}
              onLogout={onLogout}
              compact
            />
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center">
            <div className="studio-grid-bg w-full rounded-xl p-6 flex items-center justify-center border border-slate-200/80">
              <canvas
                ref={heroCanvasRef}
                className="w-full max-w-[260px] h-auto block rounded-lg shadow-sm"
                aria-label="Exemple de QR code MyQr avec deux logos"
              />
            </div>
            <div className="w-full mt-4 flex items-center justify-between text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Rendu en direct vérifié</span>
              </span>
              <span className="text-slate-500 tabular-nums">
                2 logos · Correction H
              </span>
            </div>
          </div>
        </div>

        {/* 4-Column Quantitative Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              4 logos
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Logos et badges superposables et déplaçables librement
            </p>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              4096 px
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Export PNG haute définition et SVG vectoriel pur
            </p>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              Planche A4
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Autocollants, cartes 85×55 mm et chevalets avec traits de coupe
            </p>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              100 % local
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Génération et détourage dans le navigateur, sauvegarde en ligne au choix
            </p>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-16">
        <div className="max-w-2xl mb-6">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Conçu pour maîtriser chaque détail du QR code
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900">
              01. Plusieurs logos et une image de fond
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Déplacez votre logo principal au centre, ancrez un badge secondaire dans un coin, pivotez et redimensionnez directement sur le QR code, ou placez une photo en arrière-plan avec voile de contraste ajustable.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900">
              02. Baguette magique de détourage
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Importez un logo JPG ou PNG avec un fond blanc ou noir : la baguette magique détecte les bords et supprime automatiquement le fond uni tout en préservant l’intérieur du visuel.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900">
              03. Export PDF A4 prêt pour l’imprimeur
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Générez en un clic une planche d’autocollants (6, 12 ou 20 par page), 10 cartes de visite 85×55 mm ou un chevalet de table pliable avec ligne de pliure et repères de découpe.
            </p>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900">
              04. Contrôle optique réel et historique en ligne
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Chaque modification est testée en direct par un décodeur optique réel afin de confirmer que le code reste lisible avant export. Connectez-vous avec Google, GitHub ou Discord pour conserver votre historique entre appareils.
            </p>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-bold text-slate-900 text-sm">MyQr</span>
            <span aria-hidden="true">·</span>
            <span>Générateur de QR codes avec incrustation libre</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('editor')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Éditeur
            </button>
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Modèles
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Historique
            </button>
            <button
              type="button"
              onClick={() => onNavigate('verify')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Vérification
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
