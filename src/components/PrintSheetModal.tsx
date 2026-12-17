import { useState } from 'react';
import { X, Printer, Scissors } from 'lucide-react';
import { QRProjectConfig } from '../types/qr';
import { getPayloadSummary } from '../utils/qrPayload';
import {
  exportA4PrintPDF,
  PrintLayoutType,
  PrintSheetOptions,
} from '../utils/pdfExport';

interface PrintSheetModalProps {
  open: boolean;
  config: QRProjectConfig;
  loadedLogos: Record<string, HTMLImageElement>;
  loadedBgImage: HTMLImageElement | null;
  onClose: () => void;
}

export function PrintSheetModal({
  open,
  config,
  loadedLogos,
  loadedBgImage,
  onClose,
}: PrintSheetModalProps) {
  const [layout, setLayout] = useState<PrintLayoutType>('stickers');
  const [stickerGrid, setStickerGrid] = useState<'2x3' | '3x4' | '4x5'>('3x4');
  const [showCropMarks, setShowCropMarks] = useState(true);
  const [showCaption, setShowCaption] = useState(true);
  const [titleText, setTitleText] = useState(config.name || 'Mon QR Code');
  const [subtitleText, setSubtitleText] = useState(
    getPayloadSummary(config.content)
  );

  if (!open) return null;

  const handleGenerate = () => {
    const opts: PrintSheetOptions = {
      layout,
      stickerGrid,
      showCropMarks,
      showCaption,
      titleText,
      subtitleText,
    };
    exportA4PrintPDF(config, loadedLogos, loadedBgImage, opts);
    onClose();
  };

  const [cols, rows] =
    layout === 'stickers'
      ? stickerGrid.split('x').map(Number)
      : layout === 'business-cards'
      ? [2, 5]
      : [1, 2];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-modal-title"
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-blue-700" />
            <h2
              id="print-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Export PDF A4 prêt à imprimer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Options Column */}
          <div className="md:col-span-7 space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Format de planche A4 (210 × 297 mm)
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'stickers', label: 'Autocollants' },
                    { id: 'business-cards', label: 'Cartes 85×55' },
                    { id: 'table-tent', label: 'Chevalet' },
                  ] as { id: PrintLayoutType; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLayout(item.id)}
                    className={`py-2 px-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      layout === item.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {layout === 'stickers' && (
              <div>
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  Densité de la grille
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: '2x3', label: '2 × 3 (6)' },
                      { id: '3x4', label: '3 × 4 (12)' },
                      { id: '4x5', label: '4 × 5 (20)' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setStickerGrid(g.id)}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        stickerGrid === g.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pdf-title"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Titre imprimé
                </label>
                <input
                  id="pdf-title"
                  type="text"
                  value={titleText}
                  onChange={(e) => setTitleText(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="pdf-sub"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Sous-titre / Lien
                </label>
                <input
                  id="pdf-sub"
                  type="text"
                  value={subtitleText}
                  onChange={(e) => setSubtitleText(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCropMarks}
                  onChange={(e) => setShowCropMarks(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span className="inline-flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-slate-500" />
                  <span>Inclure les repères de découpe</span>
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCaption}
                  onChange={(e) => setShowCaption(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Afficher le texte / légende sur la planche</span>
              </label>
            </div>
          </div>

          {/* Live Schematic A4 Preview */}
          <div className="md:col-span-5 flex flex-col items-center">
            <div className="w-full max-w-[210px] aspect-[210/297] bg-white border border-slate-300 rounded-lg shadow-sm p-3 flex flex-col justify-between relative">
              {layout === 'table-tent' ? (
                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex-1 border border-dashed border-slate-200 rounded flex flex-col items-center justify-center p-2 rotate-180">
                    <div className="w-14 h-14 bg-slate-900/10 border border-slate-400 rounded-xs mb-1.5 flex items-center justify-center text-[9px] font-mono text-slate-600">
                      QR
                    </div>
                    <span className="text-[8px] font-semibold text-slate-700 truncate max-w-full">
                      {titleText}
                    </span>
                  </div>
                  <div className="my-1.5 border-t border-dashed border-blue-400 text-center">
                    <span className="text-[7px] font-mono text-blue-600 bg-white px-1 -mt-2 inline-block">
                      PLIAGE
                    </span>
                  </div>
                  <div className="flex-1 border border-dashed border-slate-200 rounded flex flex-col items-center justify-center p-2">
                    <span className="text-[8px] font-semibold text-slate-700 truncate max-w-full mb-1.5">
                      {titleText}
                    </span>
                    <div className="w-14 h-14 bg-slate-900/10 border border-slate-400 rounded-xs flex items-center justify-center text-[9px] font-mono text-slate-600">
                      QR
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="flex-1 grid gap-1.5"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: cols * rows }).map((_, i) => (
                    <div
                      key={i}
                      className={`border ${
                        showCropMarks
                          ? 'border-slate-300'
                          : 'border-slate-200/60'
                      } rounded-xs flex items-center justify-center p-1 bg-slate-50/70`}
                    >
                      {layout === 'business-cards' ? (
                        <div className="flex items-center gap-1 w-full h-full px-0.5">
                          <div className="w-4 h-4 bg-slate-800/80 rounded-[1px] shrink-0" />
                          <div className="flex-1 space-y-0.5">
                            <div className="h-1 bg-slate-400 rounded w-4/5" />
                            <div className="h-0.5 bg-slate-300 rounded w-3/5" />
                          </div>
                        </div>
                      ) : (
                        <div className="w-4/5 aspect-square bg-slate-800/80 rounded-[2px]" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-500 tabular-nums">
              Aperçu A4 ·{' '}
              {layout === 'stickers'
                ? `${cols * rows} autocollants`
                : layout === 'business-cards'
                ? '10 cartes (85×55 mm)'
                : 'Chevalet recto/verso'}
            </p>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Télécharger le PDF A4</span>
          </button>
        </div>
      </div>
    </div>
  );
}
