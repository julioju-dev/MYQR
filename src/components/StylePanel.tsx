import {
  ErrorCorrectionLevel,
  EyeFrameShape,
  EyePupilShape,
  GradientType,
  ModuleShape,
  OuterFrameStyle,
  QROuterFrameConfig,
  QRStyleConfig,
} from '../types/qr';
import { DEFAULT_EYE_QUESTION_COLOR } from '../utils/qrRenderer';

interface StylePanelProps {
  style: QRStyleConfig;
  outerFrame: QROuterFrameConfig;
  hasLogo: boolean;
  onChange: (next: QRStyleConfig) => void;
  onOuterFrameChange: (next: QROuterFrameConfig) => void;
}

const COLOR_PALETTES: {
  name: string;
  fg: string;
  fg2: string;
  bg: string;
  eye: string;
  gradient: GradientType;
}[] = [
  {
    name: 'Encre',
    fg: '#0F172A',
    fg2: '#0F172A',
    bg: '#FFFFFF',
    eye: '#0F172A',
    gradient: 'solid',
  },
  {
    name: 'Cobalt',
    fg: '#1E3A8A',
    fg2: '#2563EB',
    bg: '#FFFFFF',
    eye: '#1D4ED8',
    gradient: 'linear-diagonal',
  },
  {
    name: 'Émeraude',
    fg: '#064E3B',
    fg2: '#0F766E',
    bg: '#FFFFFF',
    eye: '#047857',
    gradient: 'linear-diagonal',
  },
  {
    name: 'Prune',
    fg: '#4C1D95',
    fg2: '#7C3AED',
    bg: '#FFFFFF',
    eye: '#5B21B6',
    gradient: 'linear-diagonal',
  },
  {
    name: 'Espresso',
    fg: '#1C1917',
    fg2: '#44403C',
    bg: '#FAF8F5',
    eye: '#B45309',
    gradient: 'solid',
  },
  {
    name: 'Nocturne',
    fg: '#F8FAFC',
    fg2: '#CBD5E1',
    bg: '#0F172A',
    eye: '#F59E0B',
    gradient: 'linear-vertical',
  },
];

export function StylePanel({
  style,
  outerFrame,
  hasLogo,
  onChange,
  onOuterFrameChange,
}: StylePanelProps) {
  const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

  const moduleShapes: { id: ModuleShape; label: string; title?: string }[] = [
    { id: 'square', label: 'Carré' },
    { id: 'rounded', label: 'Arrondi' },
    { id: 'dots', label: 'Points' },
    { id: 'diamond', label: 'Losange' },
    { id: 'bars', label: 'Barres' },
    { id: 'question', label: '? ? ?', title: 'Points d’interrogation' },
  ];

  const eyeFrames: { id: EyeFrameShape; label: string }[] = [
    { id: 'square', label: 'Carré' },
    { id: 'rounded', label: 'Arrondi' },
    { id: 'circle', label: 'Cercle' },
    { id: 'leaf', label: 'Feuille' },
  ];

  const eyePupils: { id: EyePupilShape; label: string; title?: string }[] = [
    { id: 'square', label: 'Carré' },
    { id: 'rounded', label: 'Arrondi' },
    { id: 'circle', label: 'Cercle' },
    { id: 'diamond', label: 'Losange' },
    { id: 'question', label: '?', title: 'Point d’interrogation' },
  ];

  const errorLevels: { id: ErrorCorrectionLevel; label: string; pct: string }[] = [
    { id: 'L', label: 'Bas (L)', pct: '7%' },
    { id: 'M', label: 'Moyen (M)', pct: '15%' },
    { id: 'Q', label: 'Élevé (Q)', pct: '25%' },
    { id: 'H', label: 'Max (H)', pct: '30%' },
  ];

  const frameStyles: { id: OuterFrameStyle; label: string }[] = [
    { id: 'none', label: 'Aucun' },
    { id: 'bottom-tag', label: 'Bas' },
    { id: 'top-tag', label: 'Haut' },
    { id: 'card', label: 'Carte' },
  ];

  return (
    <div className="space-y-5">
      {/* 1-Click Color Palettes */}
      <div>
        <span className={labelCls}>Palettes rapides</span>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {COLOR_PALETTES.map((p) => {
            const active =
              style.fgColor.toLowerCase() === p.fg.toLowerCase() &&
              style.bgColor.toLowerCase() === p.bg.toLowerCase() &&
              !style.transparentBg;
            return (
              <button
                key={p.name}
                type="button"
                onClick={() =>
                  onChange({
                    ...style,
                    fgColor: p.fg,
                    fgColorSecondary: p.fg2,
                    bgColor: p.bg,
                    transparentBg: false,
                    eyeColor: p.eye,
                    customEyeColor: p.eye !== p.fg,
                    gradientType: p.gradient,
                  })
                }
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-full border border-slate-200 flex items-center justify-center"
                  style={{ backgroundColor: p.bg }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{
                      background:
                        p.gradient === 'solid'
                          ? p.fg
                          : `linear-gradient(135deg, ${p.fg}, ${p.fg2})`,
                    }}
                  />
                </span>
                <span className="text-[11px] font-medium text-slate-700 truncate max-w-full">
                  {p.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Module Geometry */}
      <div className="pt-2 border-t border-slate-200/80">
        <span className={labelCls}>Forme des modules</span>
        <div className="grid grid-cols-3 gap-1.5">
          {moduleShapes.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.title}
              aria-label={item.title}
              onClick={() => onChange({ ...style, moduleShape: item.id })}
              className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                style.moduleShape === item.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Finder Patterns (Eyes) */}
      <div className="pt-2 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <span className={labelCls}>Cadre des coins (yeux)</span>
          <div className="grid grid-cols-2 gap-1.5">
            {eyeFrames.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange({ ...style, eyeFrameShape: item.id })}
                className={`py-1.5 px-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  style.eyeFrameShape === item.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={labelCls}>Pupille des coins</span>
          <div className="grid grid-cols-2 gap-1.5">
            {eyePupils.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.title}
                aria-label={item.title}
                onClick={() => onChange({ ...style, eyePupilShape: item.id })}
                className={`py-1.5 px-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  style.eyePupilShape === item.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Colors & Gradients */}
      <div className="pt-2 border-t border-slate-200/80 space-y-3.5">
        <div>
          <span className={labelCls}>Mode de couleur des modules</span>
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'solid', label: 'Uni' },
                { id: 'linear-diagonal', label: 'Diagonale' },
                { id: 'linear-vertical', label: 'Vertical' },
                { id: 'radial', label: 'Radial' },
              ] as { id: GradientType; label: string }[]
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onChange({ ...style, gradientType: g.id })}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  style.gradientType === g.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className={labelCls}>
              {style.gradientType !== 'solid'
                ? 'Couleur départ'
                : style.moduleShape === 'question'
                  ? 'Couleur des « ? »'
                  : 'Couleur des modules'}
            </span>
            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg">
              <input
                type="color"
                value={style.fgColor}
                onChange={(e) => onChange({ ...style, fgColor: e.target.value })}
                aria-label="Couleur principale"
                className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer shrink-0"
              />
              <span className="text-xs font-mono text-slate-700 uppercase">
                {style.fgColor}
              </span>
            </div>
          </div>

          {style.gradientType !== 'solid' ? (
            <div>
              <span className={labelCls}>Couleur arrivée</span>
              <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg">
                <input
                  type="color"
                  value={style.fgColorSecondary}
                  onChange={(e) =>
                    onChange({ ...style, fgColorSecondary: e.target.value })
                  }
                  aria-label="Couleur secondaire"
                  className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                />
                <span className="text-xs font-mono text-slate-700 uppercase">
                  {style.fgColorSecondary}
                </span>
              </div>
            </div>
          ) : (
            <div>
              <span className={labelCls}>Couleur du fond</span>
              <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg">
                <input
                  type="color"
                  disabled={style.transparentBg}
                  value={style.bgColor}
                  onChange={(e) => onChange({ ...style, bgColor: e.target.value })}
                  aria-label="Couleur du fond"
                  className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer shrink-0 disabled:opacity-40"
                />
                <span className="text-xs font-mono text-slate-700 uppercase">
                  {style.transparentBg ? 'TRANSP.' : style.bgColor}
                </span>
              </div>
            </div>
          )}
        </div>

        {style.gradientType !== 'solid' && (
          <div>
            <span className={labelCls}>Couleur du fond</span>
            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg w-1/2">
              <input
                type="color"
                disabled={style.transparentBg}
                value={style.bgColor}
                onChange={(e) => onChange({ ...style, bgColor: e.target.value })}
                aria-label="Couleur du fond"
                className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer shrink-0 disabled:opacity-40"
              />
              <span className="text-xs font-mono text-slate-700 uppercase">
                {style.transparentBg ? 'TRANSP.' : style.bgColor}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 pt-1">
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={style.transparentBg}
              onChange={(e) =>
                onChange({ ...style, transparentBg: e.target.checked })
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Fond transparent (export PNG / SVG)</span>
          </label>

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={style.customEyeColor}
                onChange={(e) =>
                  onChange({ ...style, customEyeColor: e.target.checked })
                }
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Couleur distincte pour les coins</span>
            </label>

            {style.customEyeColor && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-lg">
                <input
                  type="color"
                  value={style.eyeColor}
                  onChange={(e) =>
                    onChange({ ...style, eyeColor: e.target.value })
                  }
                  aria-label="Couleur des coins"
                  className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
                />
                <span className="text-[11px] font-mono text-slate-600 uppercase">
                  {style.eyeColor}
                </span>
              </div>
            )}
          </div>

          {style.eyePupilShape === 'question' && (
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-700">Couleur du « ? » des coins</span>
                <div className="flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-lg">
                  <input
                    type="color"
                    value={style.eyeQuestionColor ?? DEFAULT_EYE_QUESTION_COLOR}
                    onChange={(e) =>
                      onChange({ ...style, eyeQuestionColor: e.target.value })
                    }
                    aria-label="Couleur du « ? » des coins"
                    className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-[11px] font-mono text-slate-600 uppercase">
                    {style.eyeQuestionColor ?? DEFAULT_EYE_QUESTION_COLOR}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Teinte rapprochée de celle du coin si besoin, pour que le QR reste lisible.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Outer CTA Frame */}
      <div className="pt-2 border-t border-slate-200/80 space-y-3">
        <span className={labelCls}>Cadre et texte d’appel</span>
        <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
          {frameStyles.map((fs) => (
            <button
              key={fs.id}
              type="button"
              onClick={() =>
                onOuterFrameChange({ ...outerFrame, style: fs.id })
              }
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                outerFrame.style === fs.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {fs.label}
            </button>
          ))}
        </div>

        {outerFrame.style !== 'none' && (
          <div className="space-y-2.5">
            <input
              type="text"
              maxLength={28}
              value={outerFrame.label}
              onChange={(e) =>
                onOuterFrameChange({ ...outerFrame, label: e.target.value })
              }
              placeholder="SCANNEZ-MOI"
              aria-label="Texte du cadre"
              className="w-full px-3 py-2 text-sm font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
            />
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg">
                <input
                  type="color"
                  value={outerFrame.bgColor}
                  onChange={(e) =>
                    onOuterFrameChange({ ...outerFrame, bgColor: e.target.value })
                  }
                  aria-label="Couleur du cadre"
                  className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                />
                <span className="text-xs text-slate-600">Bandeau</span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg">
                <input
                  type="color"
                  value={outerFrame.textColor}
                  onChange={(e) =>
                    onOuterFrameChange({
                      ...outerFrame,
                      textColor: e.target.value,
                    })
                  }
                  aria-label="Couleur du texte"
                  className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                />
                <span className="text-xs text-slate-600">Texte</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quiet Zone & Error Correction */}
      <div className="pt-2 border-t border-slate-200/80 space-y-4">
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-slate-600 font-medium">
              Marge de sécurité extérieure
            </span>
            <span className="font-mono tabular-nums text-slate-800">
              {style.quietZone} modules
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={6}
            step={1}
            value={style.quietZone}
            onChange={(e) =>
              onChange({ ...style, quietZone: Number(e.target.value) })
            }
            className="w-full studio-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-600">
              Correction d’erreur
            </span>
            {hasLogo && style.errorCorrection !== 'H' && (
              <span className="text-[11px] font-medium text-amber-700">
                H recommandé avec logo
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {errorLevels.map((lvl) => {
              const active = style.errorCorrection === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onChange({ ...style, errorCorrection: lvl.id })}
                  className={`py-2 px-1.5 text-center rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-xs font-semibold whitespace-nowrap">
                    {lvl.label}
                  </span>
                  <span
                    className={`block text-[11px] font-mono tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {lvl.pct}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
