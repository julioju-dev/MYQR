import { ReactNode } from 'react';
import { ChevronDown, Shuffle } from 'lucide-react';
import {
  ErrorCorrectionLevel,
  EyeFrameShape,
  EyePupilShape,
  GradientType,
  LabelFont,
  ModuleShape,
  OuterFrameStyle,
  QROuterFrameConfig,
  QRStyleConfig,
} from '../types/qr';
import { applyPalette, COLOR_PALETTES, surpriseStyle } from '../data/palettes';
import { computeContrastRatio, DEFAULT_EYE_QUESTION_COLOR } from '../utils/qrRenderer';
import {
  eyeFramePath,
  eyePupilPath,
  eyeSymbolPath,
  FIXED_SIZE_SHAPES,
  gradientAngle,
  modulePath,
} from '../utils/qrShapes';
import { ColorField } from './ColorField';
import { ShapePicker } from './ShapePicker';

interface StylePanelProps {
  style: QRStyleConfig;
  outerFrame: QROuterFrameConfig;
  hasLogo: boolean;
  onChange: (next: QRStyleConfig) => void;
  onOuterFrameChange: (next: QROuterFrameConfig) => void;
}

// Petit motif de 3 × 3 modules pour montrer chaque forme, voisines comprises.
const SAMPLE = [
  [1, 1, 0],
  [0, 1, 1],
  [1, 0, 1],
];

function samplePath(shape: ModuleShape): string {
  const on = (r: number, c: number) => SAMPLE[r]?.[c] === 1;
  return SAMPLE.flatMap((row, r) =>
    row.map((cell, c) =>
      cell
        ? modulePath(shape, c * 10, r * 10, 10, {
            top: on(r - 1, c),
            right: on(r, c + 1),
            bottom: on(r + 1, c),
            left: on(r, c - 1),
          })
        : ''
    )
  ).join('');
}

const MODULE_SHAPES = (
  [
    ['square', 'Carré'],
    ['rounded', 'Arrondi'],
    ['fluid', 'Fluide'],
    ['dots', 'Points'],
    ['leaf', 'Feuille'],
    ['hexagon', 'Hexagone'],
    ['diamond', 'Losange'],
    ['cross', 'Croix'],
    ['star', 'Étoile'],
    ['heart', 'Cœur'],
    ['question', '? ? ?'],
    ['bars', 'Barres'],
    ['bars-v', 'Colonnes'],
  ] as [ModuleShape, string][]
).map(([id, label]) => ({ id, label, path: samplePath(id) }));

const EYE_FRAMES = (
  [
    ['square', 'Carré'],
    ['rounded', 'Arrondi'],
    ['soft', 'Doux'],
    ['circle', 'Cercle'],
    ['leaf', 'Feuille'],
    ['bubble', 'Bulle'],
    ['octagon', 'Octogone'],
  ] as [EyeFrameShape, string][]
).map(([id, label]) => ({ id, label, path: eyeFramePath(id, 0, 0, 10) }));

const EYE_PUPILS = (
  [
    ['square', 'Carré'],
    ['rounded', 'Arrondi'],
    ['circle', 'Cercle'],
    ['diamond', 'Losange'],
    ['leaf', 'Feuille'],
    ['octagon', 'Octogone'],
    ['question', '?'],
    ['heart', 'Cœur'],
    ['star', 'Étoile'],
  ] as [EyePupilShape, string][]
).map(([id, label]) => ({
  id,
  label,
  path: eyePupilPath(id, 0, 0, 10),
  symbol: eyeSymbolPath(id, 0, 0, 10),
}));

const COLOR_MODES: { id: GradientType; label: string }[] = [
  { id: 'solid', label: 'Uni' },
  { id: 'linear-diagonal', label: 'Dégradé' },
  { id: 'radial', label: 'Radial' },
  { id: 'mix', label: 'Mélange' },
];

const FRAME_STYLES: { id: OuterFrameStyle; label: string }[] = [
  { id: 'none', label: 'Aucun' },
  { id: 'bottom-tag', label: 'Bandeau bas' },
  { id: 'top-tag', label: 'Bandeau haut' },
  { id: 'card', label: 'Carte' },
  { id: 'outline', label: 'Contour' },
  { id: 'bubble', label: 'Bulle' },
];

const LABEL_IDEAS = ['SCANNEZ-MOI', 'Voir le menu', 'Suivez-nous', 'Wi-Fi gratuit', 'Laissez un avis'];

const LABEL_FONTS: { id: LabelFont; label: string; cls: string }[] = [
  { id: 'sans', label: 'Moderne', cls: 'font-display' },
  { id: 'serif', label: 'Classique', cls: 'font-[Lora,Georgia,serif]' },
  { id: 'mono', label: 'Machine', cls: 'font-mono' },
];

const ERROR_LEVELS: { id: ErrorCorrectionLevel; label: string; pct: string }[] = [
  { id: 'L', label: 'Bas', pct: '7 %' },
  { id: 'M', label: 'Moyen', pct: '15 %' },
  { id: 'Q', label: 'Élevé', pct: '25 %' },
  { id: 'H', label: 'Max', pct: '30 %' },
];

function Section({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group/section border-t border-slate-200/80">
      <summary className="flex items-center justify-between py-3.5 cursor-pointer list-none rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 [&::-webkit-details-marker]:hidden">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <ChevronDown
          aria-hidden="true"
          className="w-4 h-4 text-slate-500 transition-transform group-open/section:rotate-180"
        />
      </summary>
      <div className="pb-5 space-y-4">{children}</div>
    </details>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  columns = 'grid-cols-4',
}: {
  label: string;
  value: T;
  options: { id: T; label: string; cls?: string }[];
  onChange: (id: T) => void;
  columns?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`grid ${columns} gap-1 p-1 bg-slate-100 rounded-lg`}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={option.id === value}
          onClick={() => onChange(option.id)}
          className={`py-1.5 px-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${option.cls ?? ''} ${
            option.id === value
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Slider({
  label,
  display,
  ...input
}: {
  label: string;
  display: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onValue: (value: number) => void;
}) {
  const { onValue, ...rest } = input;
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs mb-1.5">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="tabular-nums text-slate-800">{display}</span>
      </span>
      <input
        type="range"
        {...rest}
        onChange={(e) => onValue(Number(e.target.value))}
        className="w-full studio-slider"
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2.5 min-h-8 pointer-coarse:min-h-11 text-sm text-slate-700 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 pointer-coarse:w-5 pointer-coarse:h-5 accent-blue-700"
      />
      <span>{label}</span>
    </label>
  );
}

const sameColor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function otherColor(style: QRStyleConfig): string {
  const bg = style.transparentBg ? '#FFFFFF' : style.bgColor;
  const choices = ['#1D4ED8', '#BE123C', '#38BDF8', '#FDE047'].filter((c) => !sameColor(c, style.fgColor));
  return choices.find((c) => computeContrastRatio(c, bg) >= 4.5) ?? choices[0];
}

function paletteSwatch(p: (typeof COLOR_PALETTES)[number]): string {
  if (p.gradient === 'solid') return p.fg;
  if (p.gradient === 'mix') {
    return `conic-gradient(${p.fg} 0 33%, ${p.fg2} 0 66%, ${p.fg3} 0)`;
  }
  return `linear-gradient(135deg, ${p.fg}, ${p.fg2})`;
}

export function StylePanel({
  style,
  outerFrame,
  hasLogo,
  onChange,
  onOuterFrameChange,
}: StylePanelProps) {
  const set = (patch: Partial<QRStyleConfig>) => onChange({ ...style, ...patch });
  const setFrame = (patch: Partial<QROuterFrameConfig>) =>
    onOuterFrameChange({ ...outerFrame, ...patch });

  const isLinear =
    style.gradientType === 'linear-diagonal' || style.gradientType === 'linear-vertical';
  const hasSymbol = eyeSymbolPath(style.eyePupilShape, 0, 0, 1) !== null;
  const moduleScale = Math.round((style.moduleScale ?? 1) * 100);

  return (
    <div>
      <div className="pb-5">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h3 className="text-sm font-semibold text-slate-900">Ambiances</h3>
          <button
            type="button"
            onClick={() => onChange(surpriseStyle(style))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Surprends-moi
          </button>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {COLOR_PALETTES.map((p) => {
            const active =
              style.fgColor.toLowerCase() === p.fg.toLowerCase() &&
              style.bgColor.toLowerCase() === p.bg.toLowerCase() &&
              style.gradientType === p.gradient &&
              !style.transparentBg;
            return (
              <button
                key={p.name}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(applyPalette(style, p))}
                className={`flex flex-col items-center gap-1.5 py-2 px-1 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'border-blue-700 bg-blue-50 ring-1 ring-blue-700'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full border border-slate-200 flex items-center justify-center"
                  style={{ backgroundColor: p.bg }}
                >
                  <span className="w-4 h-4 rounded-full" style={{ background: paletteSwatch(p) }} />
                </span>
                <span className="text-xs font-medium text-slate-700">{p.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Section title="Forme des points" open>
        <ShapePicker
          label="Dessin"
          value={style.moduleShape}
          options={MODULE_SHAPES}
          viewBox="-1 -1 32 32"
          onChange={(moduleShape) => set({ moduleShape })}
        />
        {!FIXED_SIZE_SHAPES.includes(style.moduleShape) && (
          <Slider
            label="Taille des points"
            display={`${moduleScale} %`}
            min={70}
            max={100}
            step={5}
            value={moduleScale}
            onValue={(v) => set({ moduleScale: v / 100 })}
          />
        )}
      </Section>

      <Section title="Coins">
        <ShapePicker
          label="Cadre"
          value={style.eyeFrameShape}
          options={EYE_FRAMES}
          viewBox="-1 -1 72 72"
          ring
          onChange={(eyeFrameShape) => set({ eyeFrameShape })}
        />
        <ShapePicker
          label="Centre"
          value={style.eyePupilShape}
          options={EYE_PUPILS}
          viewBox="15 15 40 40"
          onChange={(eyePupilShape) => set({ eyePupilShape })}
        />
        {hasSymbol && (
          <div>
            <ColorField
              label="Couleur du symbole"
              value={style.eyeQuestionColor ?? DEFAULT_EYE_QUESTION_COLOR}
              onChange={(eyeQuestionColor) => set({ eyeQuestionColor })}
            />
            <p className="mt-1.5 text-xs text-slate-600">
              Teinte rapprochée de celle du coin si besoin, pour que le QR reste lisible.
            </p>
          </div>
        )}
      </Section>

      <Section title="Couleurs" open>
        <Segmented
          label="Mode de couleur"
          value={isLinear ? 'linear-diagonal' : style.gradientType}
          options={COLOR_MODES}
          onChange={(gradientType) =>
            set({
              gradientType,
              // Deux couleurs identiques ne montreraient aucun dégradé.
              ...(gradientType !== 'solid' && sameColor(style.fgColor, style.fgColorSecondary)
                ? { fgColorSecondary: otherColor(style) }
                : {}),
              ...(gradientType === 'mix' && !style.fgColorThird ? { fgColorThird: '#BE123C' } : {}),
            })
          }
        />
        <div className="grid grid-cols-2 gap-3">
          <ColorField
            label={style.gradientType === 'solid' ? 'Points' : 'Couleur 1'}
            value={style.fgColor}
            onChange={(fgColor) => set({ fgColor })}
          />
          {style.gradientType !== 'solid' && (
            <ColorField
              label="Couleur 2"
              value={style.fgColorSecondary}
              onChange={(fgColorSecondary) => set({ fgColorSecondary })}
            />
          )}
          {style.gradientType === 'mix' && (
            <ColorField
              label="Couleur 3"
              value={style.fgColorThird ?? style.fgColorSecondary}
              onChange={(fgColorThird) => set({ fgColorThird })}
            />
          )}
          <ColorField
            label="Fond"
            value={style.bgColor}
            disabled={style.transparentBg}
            onChange={(bgColor) => set({ bgColor })}
          />
        </div>
        {isLinear && (
          <Slider
            label="Direction du dégradé"
            display={`${gradientAngle(style)}°`}
            min={0}
            max={345}
            step={15}
            value={gradientAngle(style)}
            onValue={(angle) => set({ gradientAngle: angle })}
          />
        )}
        <div>
          <Toggle
            label="Fond transparent (PNG et SVG)"
            checked={style.transparentBg}
            onChange={(transparentBg) => set({ transparentBg })}
          />
          <Toggle
            label="Autre couleur pour les coins"
            checked={style.customEyeColor}
            onChange={(customEyeColor) => set({ customEyeColor })}
          />
          <Toggle
            label="Autre couleur pour le centre des coins"
            checked={Boolean(style.customPupilColor)}
            onChange={(customPupilColor) =>
              set({ customPupilColor, pupilColor: style.pupilColor ?? '#BE123C' })
            }
          />
        </div>
        {(style.customEyeColor || style.customPupilColor) && (
          <div className="grid grid-cols-2 gap-3">
            {style.customEyeColor && (
              <ColorField
                label="Coins"
                value={style.eyeColor}
                onChange={(eyeColor) => set({ eyeColor })}
              />
            )}
            {style.customPupilColor && (
              <ColorField
                label="Centre des coins"
                value={style.pupilColor ?? '#BE123C'}
                onChange={(pupilColor) => set({ pupilColor })}
              />
            )}
          </div>
        )}
      </Section>

      <Section title="Cadre et texte">
        <Segmented
          label="Cadre"
          value={outerFrame.style}
          options={FRAME_STYLES}
          columns="grid-cols-3"
          onChange={(frame) => setFrame({ style: frame })}
        />
        {outerFrame.style !== 'none' && (
          <>
            <div>
              <label htmlFor="frame-label" className="block text-xs font-medium text-slate-600 mb-1.5">
                Texte
              </label>
              <input
                id="frame-label"
                type="text"
                maxLength={28}
                value={outerFrame.label}
                onChange={(e) => setFrame({ label: e.target.value })}
                placeholder="SCANNEZ-MOI"
                className="w-full px-3 py-2 text-sm font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {LABEL_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setFrame({ label: idea })}
                    className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
            <Segmented
              label="Police du texte"
              value={outerFrame.labelFont ?? 'sans'}
              options={LABEL_FONTS}
              columns="grid-cols-3"
              onChange={(labelFont) => setFrame({ labelFont })}
            />
            <Slider
              label="Taille du texte"
              display={`${Math.round((outerFrame.labelScale ?? 1) * 100)} %`}
              min={70}
              max={130}
              step={5}
              value={Math.round((outerFrame.labelScale ?? 1) * 100)}
              onValue={(v) => setFrame({ labelScale: v / 100 })}
            />
            <div className="grid grid-cols-2 gap-3">
              <ColorField
                label={outerFrame.style === 'outline' ? 'Trait et texte' : 'Cadre'}
                value={outerFrame.bgColor}
                onChange={(bgColor) => setFrame({ bgColor })}
              />
              {outerFrame.style !== 'outline' && (
                <ColorField
                  label="Texte"
                  value={outerFrame.textColor}
                  onChange={(textColor) => setFrame({ textColor })}
                />
              )}
            </div>
          </>
        )}
        {outerFrame.style !== 'card' && outerFrame.style !== 'outline' && (
          <Slider
            label="Arrondi de l’image"
            display={`${style.cornerRadius ?? 0} %`}
            min={0}
            max={12}
            step={1}
            value={style.cornerRadius ?? 0}
            onValue={(cornerRadius) => set({ cornerRadius })}
          />
        )}
      </Section>

      <Section title="Réglages de lecture">
        <Slider
          label="Marge autour du QR code"
          display={`${style.quietZone} ${style.quietZone > 1 ? 'points' : 'point'}`}
          min={1}
          max={6}
          step={1}
          value={style.quietZone}
          onValue={(quietZone) => set({ quietZone })}
        />
        <div>
          <span className="block text-xs font-medium text-slate-600 mb-1.5">
            Résistance aux dégâts et aux logos
          </span>
          <Segmented
            label="Correction d’erreur"
            value={style.errorCorrection}
            options={ERROR_LEVELS.map((l) => ({ id: l.id, label: `${l.label} (${l.pct})` }))}
            columns="grid-cols-2 sm:grid-cols-4"
            onChange={(errorCorrection) => set({ errorCorrection })}
          />
          {hasLogo && style.errorCorrection !== 'H' && (
            <p className="mt-1.5 text-xs font-medium text-amber-800">
              Avec un logo, choisissez plutôt « Max ».
            </p>
          )}
        </div>
      </Section>
    </div>
  );
}
