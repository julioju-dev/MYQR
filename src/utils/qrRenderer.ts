import QRCode from 'qrcode';
import type { Font } from 'opentype.js';
import {
  QROuterFrameConfig,
  QRLogoLayer,
  QRProjectConfig,
  QRStyleConfig,
  ScanVerificationResult,
} from '../types/qr';
import { decodeQR } from './qrDecoder';
import { buildQRPayload } from './qrPayload';
import {
  eyeFramePath,
  eyePupilPath,
  eyeSymbolPath,
  gradientLine,
  moduleColors,
  modulePath,
  roundedRect,
  alignmentMarkPath,
} from './qrShapes';

export interface QRMatrixInfo {
  size: number;
  data: Uint8Array;
}

export interface QRLayoutMetrics {
  canvasWidth: number;
  canvasHeight: number;
  qrX: number;
  qrY: number;
  qrSize: number;
  bannerX: number;
  bannerY: number;
  bannerW: number;
  bannerH: number;
}

export function getOuterFrameLayout(
  outerFrame: QROuterFrameConfig | undefined,
  baseWidth: number
): QRLayoutMetrics {
  const style = outerFrame?.style ?? 'none';
  if (style === 'none') {
    return {
      canvasWidth: baseWidth,
      canvasHeight: baseWidth,
      qrX: 0,
      qrY: 0,
      qrSize: baseWidth,
      bannerX: 0,
      bannerY: 0,
      bannerW: 0,
      bannerH: 0,
    };
  }

  const bannerH = Math.round(baseWidth * 0.16);
  if (style === 'bottom-tag') {
    return {
      canvasWidth: baseWidth,
      canvasHeight: baseWidth + bannerH,
      qrX: 0,
      qrY: 0,
      qrSize: baseWidth,
      bannerX: 0,
      bannerY: baseWidth,
      bannerW: baseWidth,
      bannerH,
    };
  }

  if (style === 'top-tag') {
    return {
      canvasWidth: baseWidth,
      canvasHeight: baseWidth + bannerH,
      qrX: 0,
      qrY: bannerH,
      qrSize: baseWidth,
      bannerX: 0,
      bannerY: 0,
      bannerW: baseWidth,
      bannerH,
    };
  }

  if (style === 'bubble') {
    const gap = Math.round(bannerH * 0.3);
    return {
      canvasWidth: baseWidth,
      canvasHeight: baseWidth + gap + bannerH,
      qrX: 0,
      qrY: 0,
      qrSize: baseWidth,
      bannerX: 0,
      bannerY: baseWidth + gap,
      bannerW: baseWidth,
      bannerH,
    };
  }

  // 'card' et 'outline'
  const pad = Math.round(baseWidth * 0.055);
  const qrSize = baseWidth - pad * 2;
  const totalH = pad + qrSize + bannerH + Math.round(pad * 0.45);
  return {
    canvasWidth: baseWidth,
    canvasHeight: totalH,
    qrX: pad,
    qrY: pad,
    qrSize,
    bannerX: pad,
    bannerY: pad + qrSize,
    bannerW: qrSize,
    bannerH: totalH - (pad + qrSize),
  };
}

export function createQRMatrix(
  payload: string,
  errorCorrection: QRStyleConfig['errorCorrection']
): QRMatrixInfo {
  const qr = QRCode.create(payload || 'https://myqr.julioju.com', {
    errorCorrectionLevel: errorCorrection,
  });
  return {
    size: qr.modules.size,
    data: qr.modules.data,
  };
}

function isFinderModule(r: number, c: number, size: number): boolean {
  if (r < 7 && c < 7) return true;
  if (r < 7 && c >= size - 7) return true;
  if (r >= size - 7 && c < 7) return true;
  return false;
}

// Petits carrés de repérage (5 × 5 modules) que les lecteurs cherchent, en plus des trois
// coins, à partir de la version 2 du QR code. Positions fixées par la norme.
// Dessinés pleins quelle que soit la forme choisie : sinon les lecteurs les ratent.
function getAlignmentCenters(size: number): [number, number][] {
  const version = (size - 17) / 4;
  if (version < 2) return [];
  const count = Math.floor(version / 7) + 2;
  const step = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
  const centers = [6];
  for (let i = count - 2; i >= 0; i--) centers.push(size - 7 - i * step);
  // Pas de repère sur les trois coins, déjà pris par les yeux.
  const last = size - 7;
  return centers.flatMap((r) =>
    centers
      .filter((c) => !((r === 6 && c === 6) || (r === 6 && c === last) || (r === last && c === 6)))
      .map((c): [number, number] => [r, c])
  );
}

export function getLogoMetrics(
  logo: QRLogoLayer,
  matrixPx: number,
  offsetX: number,
  offsetY: number
): {
  cx: number;
  cy: number;
  w: number;
  h: number;
  pad: number;
  rad: number;
} {
  const aspect = Math.max(0.25, Math.min(4, logo.aspectRatio || 1));
  const maxDim = (logo.size / 100) * matrixPx;
  const w = aspect >= 1 ? maxDim : maxDim * aspect;
  const h = aspect >= 1 ? maxDim / aspect : maxDim;
  const cx = offsetX + (logo.x / 100) * matrixPx;
  const cy = offsetY + (logo.y / 100) * matrixPx;
  const pad = (logo.framePadding / 100) * (matrixPx * 0.25);
  const rad = (logo.rotation * Math.PI) / 180;
  return { cx, cy, w, h, pad, rad };
}

function isPointInsideLogoMask(
  px: number,
  py: number,
  metrics: ReturnType<typeof getLogoMetrics>,
  frameShape: QRLogoLayer['frameShape']
): boolean {
  const dx = px - metrics.cx;
  const dy = py - metrics.cy;
  const cos = Math.cos(-metrics.rad);
  const sin = Math.sin(-metrics.rad);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const hw = metrics.w / 2 + metrics.pad;
  const hh = metrics.h / 2 + metrics.pad;

  if (frameShape === 'circle') {
    const r = Math.max(hw, hh);
    return lx * lx + ly * ly <= r * r;
  }

  return Math.abs(lx) <= hw && Math.abs(ly) <= hh;
}

function checkLogosCoverage(
  logos: QRLogoLayer[],
  matrixSize: number
): { touchesFinder: boolean; coveragePct: number } {
  const activeLogos = logos.filter((l) => l.enabled && l.dataUrl);
  if (activeLogos.length === 0) {
    return { touchesFinder: false, coveragePct: 0 };
  }
  const virtualMatrixPx = 1000;
  const mSize = virtualMatrixPx / matrixSize;
  const metricsList = activeLogos.map((logo) => ({
    logo,
    metrics: getLogoMetrics(logo, virtualMatrixPx, 0, 0),
  }));

  let coveredTotal = 0;
  let touchesFinder = false;

  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      const cx = (c + 0.5) * mSize;
      const cy = (r + 0.5) * mSize;
      const covered = metricsList.some(({ logo, metrics }) =>
        isPointInsideLogoMask(cx, cy, metrics, logo.frameShape)
      );
      if (covered) {
        coveredTotal++;
        if (isFinderModule(r, c, matrixSize)) {
          touchesFinder = true;
        }
      }
    }
  }

  const coveragePct =
    Math.round((coveredTotal / (matrixSize * matrixSize)) * 1000) / 10;
  return { touchesFinder, coveragePct };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(hexToRgb(fgHex));
  const l2 = relativeLuminance(hexToRgb(bgHex));
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 10) / 10;
}

export const DEFAULT_EYE_QUESTION_COLOR = '#DC2626';

// Le symbole des coins (« ? », cœur, étoile) est posé sur une pupille pleine. S'il s'en détache trop, les lecteurs
// ne reconnaissent plus le coin et le QR devient illisible : sa couleur est donc rapprochée
// de celle de la pupille tant que l'écart de gris dépasse 17 % de l'écart pupille / fond.
const MAX_EYE_QUESTION_GAP = 0.17;

export function getEyeQuestionColor(style: QRStyleConfig): string {
  const gray = ([r, g, b]: [number, number, number]) => 0.299 * r + 0.587 * g + 0.114 * b;
  const pupil = hexToRgb(getPupilColor(style));
  const wanted = hexToRgb(style.eyeQuestionColor ?? DEFAULT_EYE_QUESTION_COLOR);
  const range = gray(hexToRgb(style.transparentBg ? '#FFFFFF' : style.bgColor)) - gray(pupil);
  const gapOf = (c: [number, number, number]) => (range === 0 ? 0 : (gray(c) - gray(pupil)) / range);
  const toHex = (c: number[]) =>
    '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const gap = gapOf(wanted);
  if (gap <= MAX_EYE_QUESTION_GAP) return toHex(wanted);

  // Sur une pupille foncée, une teinte pure (sans blanc) se voit bien mieux à gris égal.
  const low = Math.min(...wanted);
  const pure = wanted.map((v) => v - low) as [number, number, number];
  if (range > 0 && Math.max(...pure) > 60) {
    const target = gray(pupil) + MAX_EYE_QUESTION_GAP * range;
    const k = Math.min(target / gray(pure), 255 / Math.max(...pure));
    return toHex(pure.map((v) => v * k));
  }
  const k = MAX_EYE_QUESTION_GAP / gap;
  return toHex(pupil.map((p, i) => p + k * (wanted[i] - p)));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: [number, number, number, number]
) {
  const [tl, tr, br, bl] = radii;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  else ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  else ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  else ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
  else ctx.lineTo(x, y);
  ctx.closePath();
}

interface QRPaths {
  modules: { color: string | null; path: string }[]; // color null : remplissage principal
  frames: string;
  pupils: string;
  symbols: string;
}

/** Tracés du QR code, communs au canvas et au SVG. */
function buildQRPaths(
  matrix: QRMatrixInfo,
  style: QRStyleConfig,
  offsetX: number,
  offsetY: number,
  m: number,
  isExcavated: (r: number, c: number) => boolean
): QRPaths {
  const { size } = matrix;
  const isData = (r: number, c: number) =>
    r >= 0 &&
    c >= 0 &&
    r < size &&
    c < size &&
    matrix.data[r * size + c] === 1 &&
    !isFinderModule(r, c, size) &&
    !isExcavated(r, c);

  const mixed = style.gradientType === 'mix';
  const colors = mixed ? moduleColors(style) : [null];
  const parts: string[][] = colors.map(() => []);
  const scale = Math.max(0.7, Math.min(1, style.moduleScale ?? 1));

  // Repères entiers : dessinés comme des coins, avec leurs arrondis. S'ils sont entamés par
  // un logo, leurs modules restants sont dessinés un par un, en carrés.
  const alignment = new Map<number, boolean>(); // module → son repère est entier
  const rounded = !['square', 'octagon'].includes(style.eyeFrameShape);
  const marks: [number, number][] = [];
  for (const [r0, c0] of getAlignmentCenters(size)) {
    const cells = Array.from({ length: 25 }, (_, i) => [r0 - 2 + Math.floor(i / 5), c0 - 2 + (i % 5)]);
    const whole = rounded && cells.every(([r, c]) => !isExcavated(r, c));
    cells.forEach(([r, c]) => alignment.set(r * size + c, whole));
    if (whole) marks.push([offsetX + (c0 - 2) * m, offsetY + (r0 - 2) * m]);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isData(r, c)) continue;
      const x = offsetX + c * m;
      const y = offsetY + r * m;
      const mark = alignment.get(r * size + c);
      if (mark !== undefined) {
        if (!mark) parts[0].push(modulePath('square', x, y, m));
        continue;
      }
      // Mélange de couleurs : tirage fixe, pour que le QR ne change pas d'un rendu à l'autre.
      const group = mixed ? ((r * 73856093) ^ (c * 19349663)) >>> 3 : 0;
      parts[group % colors.length].push(
        modulePath(
          style.moduleShape,
          x,
          y,
          m,
          {
            top: isData(r - 1, c),
            right: isData(r, c + 1),
            bottom: isData(r + 1, c),
            left: isData(r, c - 1),
          },
          scale
        )
      );
    }
  }

  const eyes = [
    [offsetX, offsetY],
    [offsetX + (size - 7) * m, offsetY],
    [offsetX, offsetY + (size - 7) * m],
  ];
  return {
    modules: colors.map((color, i) => ({ color, path: parts[i].join('') })),
    frames: eyes.map(([x, y]) => eyeFramePath(style.eyeFrameShape, x, y, m)).join('') +
      marks.map(([x, y]) => alignmentMarkPath(x, y, m)).join(''),
    pupils: eyes.map(([x, y]) => eyePupilPath(style.eyePupilShape, x, y, m)).join(''),
    symbols: eyes
      .map(([x, y]) => eyeSymbolPath(style.eyePupilShape, x, y, m) ?? '')
      .join(''),
  };
}

function getPupilColor(style: QRStyleConfig): string {
  if (style.customPupilColor && style.pupilColor) return style.pupilColor;
  return style.customEyeColor ? style.eyeColor : style.fgColor;
}

export const LABEL_FONTS = {
  sans: '"Plus Jakarta Sans", Arial, sans-serif',
  serif: '"Lora", Georgia, serif',
  mono: '"JetBrains Mono", Menlo, monospace',
};

function getLabel(outerFrame: QROuterFrameConfig, layout: QRLayoutMetrics) {
  const scale = Math.max(0.7, Math.min(1.3, outerFrame.labelScale ?? 1));
  return {
    text: (outerFrame.label || '').trim(),
    fontSize: Math.round(layout.bannerH * 0.44 * scale),
    font: LABEL_FONTS[outerFrame.labelFont ?? 'sans'],
    // « Contour » : le texte est posé sur le fond du QR code, il prend la couleur du trait.
    color: outerFrame.style === 'outline' ? outerFrame.bgColor : outerFrame.textColor,
  };
}

/** Étiquette « Bulle » : bandeau arrondi avec une pointe vers le QR code. */
function bubblePath(layout: QRLayoutMetrics): string {
  const { bannerX: x, bannerY: y, bannerW: w, bannerH: h } = layout;
  const r = h * 0.35;
  const cx = x + w / 2;
  const tip = h * 0.24;
  return (
    roundedRect(x, y, w, h, [r, r, r, r]) +
    `M${cx - tip},${y + 1}L${cx},${y - tip}L${cx + tip},${y + 1}Z`
  );
}

function getCornerRadius(
  style: QRStyleConfig,
  frameStyle: QROuterFrameConfig['style'],
  layout: QRLayoutMetrics
): number {
  if (frameStyle === 'card' || frameStyle === 'outline') return 0; // ont déjà leurs arrondis
  return (Math.max(0, Math.min(12, style.cornerRadius ?? 0)) / 100) * layout.qrSize;
}

export function renderQRToCanvas(
  canvas: HTMLCanvasElement,
  config: QRProjectConfig,
  baseWidth: number,
  loadedLogos: Record<string, HTMLImageElement>,
  loadedBgImage: HTMLImageElement | null,
  options?: { forceOpaqueBgForScan?: boolean; ignoreOuterFrame?: boolean }
): { matrix: QRMatrixInfo; layout: QRLayoutMetrics } {
  const payload = buildQRPayload(config.content);
  const matrix = createQRMatrix(payload, config.style.errorCorrection);
  const { style, logos, bgImage } = config;
  const outerFrame = options?.ignoreOuterFrame ? undefined : config.outerFrame;
  const layout = getOuterFrameLayout(outerFrame, baseWidth);

  canvas.width = layout.canvasWidth;
  canvas.height = layout.canvasHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { matrix, layout };

  ctx.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);

  const frameStyle = outerFrame?.style ?? 'none';

  const isCard = frameStyle === 'card' || frameStyle === 'outline';
  const cornerRadius = options?.forceOpaqueBgForScan
    ? 0
    : getCornerRadius(style, frameStyle, layout);
  ctx.save();
  if (cornerRadius > 0) {
    const r = cornerRadius;
    const h = frameStyle === 'bubble' ? layout.qrSize : layout.canvasHeight;
    ctx.clip(new Path2D(roundedRect(0, 0, layout.canvasWidth, h, [r, r, r, r])));
  }

  // Outer frame background if 'card' or 'outline'
  if (isCard && outerFrame) {
    const r = layout.canvasWidth * 0.055;
    ctx.fillStyle = outerFrame.bgColor;
    drawRoundedRectPath(ctx, 0, 0, layout.canvasWidth, layout.canvasHeight, [
      r,
      r,
      r,
      r,
    ]);
    ctx.fill();
    if (frameStyle === 'outline') {
      const b = layout.canvasWidth * 0.018;
      const ri = r - b;
      ctx.fillStyle = style.bgColor;
      ctx.fill(
        new Path2D(
          roundedRect(b, b, layout.canvasWidth - 2 * b, layout.canvasHeight - 2 * b, [ri, ri, ri, ri])
        )
      );
    }
  }

  // QR area background
  ctx.save();
  if (isCard) {
    const qrR = layout.qrSize * 0.04;
    drawRoundedRectPath(ctx, layout.qrX, layout.qrY, layout.qrSize, layout.qrSize, [
      qrR,
      qrR,
      qrR,
      qrR,
    ]);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(layout.qrX, layout.qrY, layout.qrSize, layout.qrSize);
    ctx.clip();
  }

  if (!style.transparentBg || options?.forceOpaqueBgForScan) {
    ctx.fillStyle = style.transparentBg ? '#FFFFFF' : style.bgColor;
    ctx.fillRect(layout.qrX, layout.qrY, layout.qrSize, layout.qrSize);
  }

  // Optional Background Image inside QR area
  if (bgImage?.enabled && bgImage.dataUrl && loadedBgImage) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.1, Math.min(1, bgImage.opacity / 100));
    const iw = loadedBgImage.naturalWidth || loadedBgImage.width || 1;
    const ih = loadedBgImage.naturalHeight || loadedBgImage.height || 1;
    const scale = Math.max(layout.qrSize / iw, layout.qrSize / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = layout.qrX + (layout.qrSize - dw) / 2;
    const dy = layout.qrY + (layout.qrSize - dh) / 2;
    ctx.drawImage(loadedBgImage, dx, dy, dw, dh);
    ctx.restore();

    if (bgImage.washOpacity > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(0.9, bgImage.washOpacity / 100));
      ctx.fillStyle = style.transparentBg ? '#FFFFFF' : style.bgColor;
      ctx.fillRect(layout.qrX, layout.qrY, layout.qrSize, layout.qrSize);
      ctx.restore();
    }
  }
  ctx.restore();

  // Outer banner for bottom-tag / top-tag / card
  if (frameStyle !== 'none' && outerFrame) {
    if (frameStyle === 'bottom-tag' || frameStyle === 'top-tag') {
      ctx.fillStyle = outerFrame.bgColor;
      ctx.fillRect(
        layout.bannerX,
        layout.bannerY,
        layout.bannerW,
        layout.bannerH
      );
    }

    if (frameStyle === 'bubble') {
      ctx.restore(); // la bulle est hors du carré du QR code
      ctx.save();
      ctx.fillStyle = outerFrame.bgColor;
      ctx.fill(new Path2D(bubblePath(layout)));
    }

    const label = getLabel(outerFrame, layout);
    if (label.text) {
      ctx.fillStyle = label.color;
      ctx.font = `700 ${label.fontSize}px ${label.font}`;
      const fit = Math.min(1, (layout.bannerW * 0.88) / ctx.measureText(label.text).width);
      const fontSize = label.fontSize * fit; // un texte long devient plus petit, jamais écrasé
      ctx.font = `700 ${fontSize}px ${label.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        label.text,
        layout.bannerX + layout.bannerW / 2,
        layout.bannerY + layout.bannerH / 2 + fontSize * 0.03
      );
    }
  }
  ctx.restore();

  const totalModules = matrix.size + style.quietZone * 2;
  const m = layout.qrSize / totalModules;
  const offsetX = layout.qrX + style.quietZone * m;
  const offsetY = layout.qrY + style.quietZone * m;
  const matrixPx = matrix.size * m;

  // Foreground fill
  let fgFill: string | CanvasGradient = style.fgColor;
  if (style.gradientType === 'linear-diagonal' || style.gradientType === 'linear-vertical') {
    const l = gradientLine(style, layout.qrX, layout.qrY, layout.qrSize);
    const g = ctx.createLinearGradient(l.x1, l.y1, l.x2, l.y2);
    g.addColorStop(0, style.fgColor);
    g.addColorStop(1, style.fgColorSecondary);
    fgFill = g;
  } else if (style.gradientType === 'radial') {
    const g = ctx.createRadialGradient(
      layout.qrX + layout.qrSize / 2,
      layout.qrY + layout.qrSize / 2,
      matrixPx * 0.08,
      layout.qrX + layout.qrSize / 2,
      layout.qrY + layout.qrSize / 2,
      matrixPx * 0.65
    );
    g.addColorStop(0, style.fgColor);
    g.addColorStop(1, style.fgColorSecondary);
    fgFill = g;
  }

  const eyeFill = style.customEyeColor ? style.eyeColor : fgFill;
  const activeLogos = logos.filter((l) => l.enabled && l.dataUrl);
  const logoMetricsList = activeLogos.map((logo) => ({
    logo,
    metrics: getLogoMetrics(logo, matrixPx, offsetX, offsetY),
  }));

  const isExcavated = (r: number, c: number) => {
    if (logoMetricsList.length === 0) return false;
    const cx = offsetX + (c + 0.5) * m;
    const cy = offsetY + (r + 0.5) * m;
    return logoMetricsList.some(
      ({ logo, metrics }) =>
        logo.excavate && isPointInsideLogoMask(cx, cy, metrics, logo.frameShape)
    );
  };

  const paths = buildQRPaths(matrix, style, offsetX, offsetY, m, isExcavated);
  ctx.fillStyle = eyeFill;
  ctx.fill(new Path2D(paths.frames), 'evenodd');
  ctx.fillStyle = style.customPupilColor && style.pupilColor ? style.pupilColor : eyeFill;
  ctx.fill(new Path2D(paths.pupils));
  if (paths.symbols) {
    ctx.fillStyle = getEyeQuestionColor(style);
    ctx.fill(new Path2D(paths.symbols));
  }
  for (const { color, path } of paths.modules) {
    ctx.fillStyle = color ?? fgFill;
    ctx.fill(new Path2D(path));
  }

  // Draw Multi-Layer Logo Incrustations in layer order
  for (const { logo, metrics } of logoMetricsList) {
    const { cx, cy, w, h, pad, rad } = metrics;
    const loadedImg = loadedLogos[logo.id] || null;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);
    ctx.globalAlpha = Math.max(0.2, Math.min(1, logo.opacity / 100));

    if (logo.frameShape !== 'none') {
      ctx.fillStyle = logo.frameColor;
      const bw = w + pad * 2;
      const bh = h + pad * 2;
      if (logo.frameShape === 'circle') {
        const r = Math.max(bw, bh) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (logo.frameShape === 'rounded') {
        const corner = Math.min(bw, bh) * 0.18;
        drawRoundedRectPath(ctx, -bw / 2, -bh / 2, bw, bh, [
          corner,
          corner,
          corner,
          corner,
        ]);
        ctx.fill();
      } else {
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      }
    }

    if (loadedImg) {
      ctx.save();
      if (logo.frameShape === 'circle') {
        const r = Math.max(w, h) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
      } else if (logo.frameShape === 'rounded') {
        const corner = Math.min(w, h) * 0.14;
        drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, [
          corner,
          corner,
          corner,
          corner,
        ]);
        ctx.clip();
      }
      ctx.drawImage(loadedImg, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    ctx.restore();
  }

  return { matrix, layout };
}

export async function verifyQRScannability(
  config: QRProjectConfig,
  loadedLogos: Record<string, HTMLImageElement>,
  loadedBgImage: HTMLImageElement | null
): Promise<ScanVerificationResult> {
  const testCanvas = document.createElement('canvas');
  const testSize = 440;
  const { matrix } = renderQRToCanvas(
    testCanvas,
    config,
    testSize,
    loadedLogos,
    loadedBgImage,
    {
      forceOpaqueBgForScan: true,
      ignoreOuterFrame: true,
    }
  );

  const ctx = testCanvas.getContext('2d', { willReadFrequently: true });
  let decodedText: string | null = null;
  if (ctx) {
    decodedText = await decodeQR(ctx.getImageData(0, 0, testSize, testSize));
  }

  const { touchesFinder, coveragePct } = checkLogosCoverage(
    config.logos,
    matrix.size
  );
  const effectiveBg = config.style.transparentBg ? '#FFFFFF' : config.style.bgColor;
  const { style } = config;
  const usedColors = [
    ...moduleColors(style),
    ...(style.customEyeColor ? [style.eyeColor] : []),
    ...(style.customPupilColor && style.pupilColor ? [style.pupilColor] : []),
  ];
  const contrastRatio = Math.min(
    ...usedColors.map((color) => computeContrastRatio(color, effectiveBg))
  );

  let warning: string | null = null;
  if (contrastRatio < 3) {
    warning = 'Couleurs trop proches du fond : un téléphone risque de ne rien lire.';
  } else if (!decodedText) {
    if (touchesFinder) warning = 'Un logo couvre un des trois grands coins.';
    else if (coveragePct > 10) warning = 'Le logo prend trop de place.';
    else if (config.bgImage?.enabled) warning = 'L’image de fond gêne la lecture.';
    else warning = 'Ce mélange de réglages ne se lit pas.';
  } else if (touchesFinder) {
    warning = 'Un logo frôle un des trois grands coins.';
  } else if (contrastRatio < 4.5) {
    warning = 'Couleurs un peu pâles, surtout pour l’impression.';
  }

  return {
    scannable: Boolean(decodedText),
    level: !decodedText || contrastRatio < 3 ? 'bad' : warning ? 'warn' : 'ok',
    decodedText,
    moduleCount: matrix.size,
    logoCoveragePct: coveragePct,
    touchesFinder,
    contrastRatio,
    warning,
  };
}

/** Garde les teintes choisies, mais les fonce (ou les éclaircit sur fond sombre) jusqu'à un contraste sûr. */
function readableColors(style: QRStyleConfig): Partial<QRStyleConfig> {
  let bg = style.transparentBg ? '#FFFFFF' : style.bgColor;
  if (Math.max(computeContrastRatio('#000000', bg), computeContrastRatio('#FFFFFF', bg)) < 8) {
    bg = '#FFFFFF'; // fond ni clair ni foncé : aucune couleur ne s'en détache assez
  }
  const goal = computeContrastRatio('#000000', bg) >= 8 ? 0 : 255;
  const fix = (hex: string) => {
    const rgb = hexToRgb(hex);
    for (let k = 0; k <= 1; k += 0.05) {
      const c = '#' + rgb.map((v) => Math.round(v + k * (goal - v)).toString(16).padStart(2, '0')).join('');
      if (computeContrastRatio(c, bg) >= 5) return c.toUpperCase();
    }
    return goal === 0 ? '#000000' : '#FFFFFF';
  };
  return {
    bgColor: style.transparentBg ? style.bgColor : bg,
    fgColor: fix(style.fgColor),
    fgColorSecondary: fix(style.fgColorSecondary),
    fgColorThird: style.fgColorThird && fix(style.fgColorThird),
    eyeColor: fix(style.eyeColor),
    pupilColor: style.pupilColor && fix(style.pupilColor),
  };
}

/** Réglages sûrs d'un coup : correction et marge larges, points pleins, logos réduits et centrés. */
export function makeReadable(config: QRProjectConfig, contrastRatio: number): QRProjectConfig {
  const { style, bgImage } = config;
  const { touchesFinder, coveragePct } = checkLogosCoverage(
    config.logos,
    createQRMatrix(buildQRPayload(config.content), 'H').size
  );
  return {
    ...config,
    style: {
      ...style,
      errorCorrection: 'H',
      quietZone: Math.max(3, style.quietZone),
      moduleScale: 1,
      ...(contrastRatio < 4.5 ? readableColors(style) : {}),
    },
    logos: config.logos.map((logo) => ({
      ...logo,
      size: Math.min(22, logo.size),
      ...(touchesFinder || coveragePct > 10 ? { x: 50, y: 50 } : {}),
    })),
    bgImage: bgImage?.enabled
      ? { ...bgImage, washOpacity: Math.max(70, bgImage.washOpacity) }
      : bgImage,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** labelFont : police déjà chargée, pour écrire le texte du cadre en tracés (identique partout). */
export function generateQRSVG(
  config: QRProjectConfig,
  baseWidth = 1000,
  labelFont: Font | null = null
): string {
  const payload = buildQRPayload(config.content);
  const matrix = createQRMatrix(payload, config.style.errorCorrection);
  const { style, logos, bgImage, outerFrame } = config;
  const layout = getOuterFrameLayout(outerFrame, baseWidth);

  const totalModules = matrix.size + style.quietZone * 2;
  const m = layout.qrSize / totalModules;
  const offsetX = layout.qrX + style.quietZone * m;
  const offsetY = layout.qrY + style.quietZone * m;
  const matrixPx = matrix.size * m;

  let defs = '';
  let fgRef = style.fgColor;

  if (style.gradientType === 'linear-diagonal' || style.gradientType === 'linear-vertical') {
    const l = gradientLine(style, layout.qrX, layout.qrY, layout.qrSize);
    defs += `<linearGradient id="qrFgGrad" gradientUnits="userSpaceOnUse" x1="${l.x1.toFixed(2)}" y1="${l.y1.toFixed(2)}" x2="${l.x2.toFixed(2)}" y2="${l.y2.toFixed(2)}"><stop offset="0%" stop-color="${style.fgColor}"/><stop offset="100%" stop-color="${style.fgColorSecondary}"/></linearGradient>`;
    fgRef = 'url(#qrFgGrad)';
  } else if (style.gradientType === 'radial') {
    defs += `<radialGradient id="qrFgGrad" gradientUnits="userSpaceOnUse" cx="${layout.qrX + layout.qrSize / 2}" cy="${layout.qrY + layout.qrSize / 2}" r="${(matrixPx * 0.65).toFixed(2)}"><stop offset="12%" stop-color="${style.fgColor}"/><stop offset="100%" stop-color="${style.fgColorSecondary}"/></radialGradient>`;
    fgRef = 'url(#qrFgGrad)';
  }

  const eyeRef = style.customEyeColor ? style.eyeColor : fgRef;
  const activeLogos = logos.filter((l) => l.enabled && l.dataUrl);
  const logoMetricsList = activeLogos.map((logo) => ({
    logo,
    metrics: getLogoMetrics(logo, matrixPx, offsetX, offsetY),
  }));

  const isExcavated = (r: number, c: number) => {
    if (logoMetricsList.length === 0) return false;
    const cx = offsetX + (c + 0.5) * m;
    const cy = offsetY + (r + 0.5) * m;
    return logoMetricsList.some(
      ({ logo, metrics }) =>
        logo.excavate && isPointInsideLogoMask(cx, cy, metrics, logo.frameShape)
    );
  };

  const paths = buildQRPaths(matrix, style, offsetX, offsetY, m, isExcavated);
  const pupilRef = style.customPupilColor && style.pupilColor ? style.pupilColor : eyeRef;

  let logosSvg = '';
  logoMetricsList.forEach(({ logo, metrics }, index) => {
    if (!logo.dataUrl) return;
    const { cx, cy, w, h, pad } = metrics;
    const bw = w + pad * 2;
    const bh = h + pad * 2;
    const opacity = (Math.max(20, Math.min(100, logo.opacity)) / 100).toFixed(2);
    let backing = '';
    if (logo.frameShape === 'circle') {
      backing = `<circle cx="0" cy="0" r="${(Math.max(bw, bh) / 2).toFixed(2)}" fill="${logo.frameColor}" />`;
    } else if (logo.frameShape === 'rounded') {
      const c = Math.min(bw, bh) * 0.18;
      backing = `<rect x="${(-bw / 2).toFixed(2)}" y="${(-bh / 2).toFixed(2)}" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" rx="${c.toFixed(2)}" fill="${logo.frameColor}" />`;
    } else if (logo.frameShape === 'square') {
      backing = `<rect x="${(-bw / 2).toFixed(2)}" y="${(-bh / 2).toFixed(2)}" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" fill="${logo.frameColor}" />`;
    }

    const clipId = `qrLogoClip_${index}`;
    let clipAttr = '';
    if (logo.frameShape === 'circle') {
      const r = Math.max(w, h) / 2;
      defs += `<clipPath id="${clipId}"><circle cx="0" cy="0" r="${r.toFixed(2)}" /></clipPath>`;
      clipAttr = ` clip-path="url(#${clipId})"`;
    } else if (logo.frameShape === 'rounded') {
      const c = Math.min(w, h) * 0.14;
      defs += `<clipPath id="${clipId}"><rect x="${(-w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="${c.toFixed(2)}" /></clipPath>`;
      clipAttr = ` clip-path="url(#${clipId})"`;
    }

    const safeHref = logo.dataUrl.replace(/"/g, '&quot;');
    logosSvg += `
  <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${logo.rotation})" opacity="${opacity}">
    ${backing}
    <image href="${safeHref}" x="${(-w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" preserveAspectRatio="none"${clipAttr} />
  </g>`;
  });

  let frameSvg = '';
  const frameStyle = outerFrame?.style ?? 'none';
  const isCard = frameStyle === 'card' || frameStyle === 'outline';
  if (isCard && outerFrame) {
    const r = layout.canvasWidth * 0.055;
    frameSvg += `<rect width="${layout.canvasWidth}" height="${layout.canvasHeight}" rx="${r.toFixed(2)}" fill="${outerFrame.bgColor}" />`;
    if (frameStyle === 'outline') {
      const b = layout.canvasWidth * 0.018;
      frameSvg += `<rect x="${b}" y="${b}" width="${layout.canvasWidth - 2 * b}" height="${layout.canvasHeight - 2 * b}" rx="${(r - b).toFixed(2)}" fill="${style.bgColor}" />`;
    }
  }

  if (!style.transparentBg) {
    if (isCard) {
      const qrR = (layout.qrSize * 0.04).toFixed(2);
      frameSvg += `<rect x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrSize}" height="${layout.qrSize}" rx="${qrR}" fill="${style.bgColor}" />`;
    } else {
      frameSvg += `<rect x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrSize}" height="${layout.qrSize}" fill="${style.bgColor}" />`;
    }
  }

  let bgImageSvg = '';
  if (bgImage?.enabled && bgImage.dataUrl) {
    const bgClipId = 'qrBgClip';
    const qrR = isCard ? (layout.qrSize * 0.04).toFixed(2) : '0';
    defs += `<clipPath id="${bgClipId}"><rect x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrSize}" height="${layout.qrSize}" rx="${qrR}" /></clipPath>`;
    const bgOp = (Math.max(10, Math.min(100, bgImage.opacity)) / 100).toFixed(2);
    const washOp = (Math.max(0, Math.min(90, bgImage.washOpacity)) / 100).toFixed(2);
    const safeBgHref = bgImage.dataUrl.replace(/"/g, '&quot;');
    bgImageSvg = `<g clip-path="url(#${bgClipId})">
      <image href="${safeBgHref}" x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrSize}" height="${layout.qrSize}" preserveAspectRatio="xMidYMid slice" opacity="${bgOp}" />
      ${bgImage.washOpacity > 0 ? `<rect x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrSize}" height="${layout.qrSize}" fill="${style.transparentBg ? '#FFFFFF' : style.bgColor}" opacity="${washOp}" />` : ''}
    </g>`;
  }

  let bannerSvg = '';
  let labelSvg = '';
  if (frameStyle !== 'none' && outerFrame) {
    if (frameStyle === 'bottom-tag' || frameStyle === 'top-tag') {
      bannerSvg += `<rect x="${layout.bannerX}" y="${layout.bannerY}" width="${layout.bannerW}" height="${layout.bannerH}" fill="${outerFrame.bgColor}" />`;
    }
    const label = getLabel(outerFrame, layout);
    if (label.text) {
      const tx = layout.bannerX + layout.bannerW / 2;
      const ty = layout.bannerY + layout.bannerH / 2;
const known =
        labelFont && labelFont.stringToGlyphs(label.text).every((glyph) => glyph.index !== 0);
      if (labelFont && known) {
        const width = labelFont.getAdvanceWidth(label.text, label.fontSize);
        const fontSize = label.fontSize * Math.min(1, (layout.bannerW * 0.88) / width);
        const { ascender, descender, unitsPerEm } = labelFont;
        const baseline = ty + fontSize * (0.03 + (ascender + descender) / 2 / unitsPerEm);
        const x = tx - labelFont.getAdvanceWidth(label.text, fontSize) / 2;
        labelSvg = `<path fill="${label.color}" d="${labelFont.getPath(label.text, x, baseline, fontSize).toPathData(2)}"/>`;
      } else {
        // Police absente, ou lettre qu'elle n'a pas : texte normal, réduit s'il est long.
        const size = Math.min(label.fontSize, (layout.bannerW * 0.88) / (label.text.length * 0.66));
        labelSvg = `<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-family="${label.font.replace(/"/g, "'")}" font-weight="700" font-size="${size.toFixed(1)}" fill="${label.color}">${escapeXml(label.text)}</text>`;
      }
    }
    if (frameStyle === 'bubble') {
      labelSvg = `<path fill="${outerFrame.bgColor}" d="${bubblePath(layout)}" />${labelSvg}`;
    }
  }

  let backgroundSvg = `${frameSvg}${bgImageSvg}${bannerSvg}`;
  const cornerRadius = getCornerRadius(style, frameStyle, layout);
  if (cornerRadius > 0) {
    const h = frameStyle === 'bubble' ? layout.qrSize : layout.canvasHeight;
    defs += `<clipPath id="qrCorners"><rect width="${layout.canvasWidth}" height="${h}" rx="${cornerRadius.toFixed(2)}" /></clipPath>`;
    backgroundSvg = `<g clip-path="url(#qrCorners)">${backgroundSvg}</g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.canvasWidth} ${layout.canvasHeight}" width="${layout.canvasWidth}" height="${layout.canvasHeight}">
  ${defs ? `<defs>${defs}</defs>` : ''}
  ${backgroundSvg}
  ${labelSvg}
  <path fill="${eyeRef}" fill-rule="evenodd" d="${paths.frames}" />
  <path fill="${pupilRef}" d="${paths.pupils}" />
  ${paths.symbols ? `<path fill="${getEyeQuestionColor(style)}" d="${paths.symbols}" />` : ''}
  ${paths.modules.map(({ color, path }) => `<path fill="${color ?? fgRef}" d="${path}" />`).join('\n  ')}${logosSvg}
</svg>`;
}
