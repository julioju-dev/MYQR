import {
  EyeFrameShape,
  EyePupilShape,
  GradientType,
  ModuleShape,
  QRStyleConfig,
} from '../types/qr';

export interface ColorPalette {
  name: string;
  fg: string;
  fg2: string;
  fg3?: string;
  bg: string;
  eye: string;
  gradient: GradientType;
}

export const COLOR_PALETTES: ColorPalette[] = [
  { name: 'Encre', fg: '#0F172A', fg2: '#0F172A', bg: '#FFFFFF', eye: '#0F172A', gradient: 'solid' },
  { name: 'Cobalt', fg: '#1E3A8A', fg2: '#2563EB', bg: '#FFFFFF', eye: '#1D4ED8', gradient: 'linear-diagonal' },
  { name: 'Émeraude', fg: '#064E3B', fg2: '#0F766E', bg: '#FFFFFF', eye: '#047857', gradient: 'linear-diagonal' },
  { name: 'Prune', fg: '#4C1D95', fg2: '#7C3AED', bg: '#FFFFFF', eye: '#5B21B6', gradient: 'linear-diagonal' },
  { name: 'Espresso', fg: '#1C1917', fg2: '#44403C', bg: '#FAF8F5', eye: '#B45309', gradient: 'solid' },
  { name: 'Nocturne', fg: '#F8FAFC', fg2: '#CBD5E1', bg: '#0F172A', eye: '#F59E0B', gradient: 'linear-vertical' },
  { name: 'Cerise', fg: '#881337', fg2: '#BE123C', bg: '#FFFFFF', eye: '#9F1239', gradient: 'linear-diagonal' },
  { name: 'Couchant', fg: '#6B21A8', fg2: '#C2410C', bg: '#FFFFFF', eye: '#86198F', gradient: 'linear-diagonal' },
  { name: 'Océan', fg: '#0C4A6E', fg2: '#0E7490', bg: '#ECFEFF', eye: '#075985', gradient: 'linear-vertical' },
  { name: 'Brique', fg: '#7C2D12', fg2: '#9A3412', bg: '#FFF7ED', eye: '#7C2D12', gradient: 'solid' },
  { name: 'Confettis', fg: '#1D4ED8', fg2: '#BE123C', fg3: '#15803D', bg: '#FFFFFF', eye: '#1E3A8A', gradient: 'mix' },
  { name: 'Bonbon', fg: '#A21CAF', fg2: '#6D28D9', fg3: '#BE185D', bg: '#FDF2F8', eye: '#86198F', gradient: 'mix' },
];

export function applyPalette(style: QRStyleConfig, p: ColorPalette): QRStyleConfig {
  return {
    ...style,
    fgColor: p.fg,
    fgColorSecondary: p.fg2,
    fgColorThird: p.fg3,
    bgColor: p.bg,
    transparentBg: false,
    eyeColor: p.eye,
    customEyeColor: p.eye !== p.fg,
    customPupilColor: false,
    gradientType: p.gradient,
    gradientAngle: undefined,
  };
}

// « Surprise » ne tire que des formes qui se lisent bien même en petit.
const SURPRISE_MODULES: ModuleShape[] = [
  'square', 'rounded', 'fluid', 'leaf', 'dots', 'hexagon', 'cross', 'heart', 'bars', 'bars-v',
];
const SURPRISE_FRAMES: EyeFrameShape[] = [
  'square', 'rounded', 'soft', 'circle', 'leaf', 'bubble', 'octagon',
];
const SURPRISE_PUPILS: EyePupilShape[] = ['square', 'rounded', 'circle', 'leaf', 'octagon'];
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

export function surpriseStyle(style: QRStyleConfig): QRStyleConfig {
  return {
    ...applyPalette(style, pick(COLOR_PALETTES)),
    moduleShape: pick(SURPRISE_MODULES),
    eyeFrameShape: pick(SURPRISE_FRAMES),
    eyePupilShape: pick(SURPRISE_PUPILS),
    moduleScale: 1,
  };
}
