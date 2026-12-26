import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  QROuterFrameConfig,
  QRLogoLayer,
  QRProjectConfig,
  QRStyleConfig,
  ScanVerificationResult,
} from '../types/qr';
import { buildQRPayload } from './qrPayload';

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

  // 'card'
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
function isAlignmentModule(r: number, c: number, size: number): boolean {
  const version = (size - 17) / 4;
  if (version < 2) return false;
  const count = Math.floor(version / 7) + 2;
  const step = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
  const centers = [6];
  for (let i = count - 2; i >= 0; i--) centers.push(size - 7 - i * step);
  const row = centers.find((p) => Math.abs(p - r) <= 2);
  const col = centers.find((p) => Math.abs(p - c) <= 2);
  if (row === undefined || col === undefined) return false;
  // Pas de repère sur les trois coins, déjà pris par les yeux.
  const last = size - 7;
  return !(
    (row === 6 && col === 6) ||
    (row === 6 && col === last) ||
    (row === last && col === 6)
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

// Le « ? » des coins est posé sur une pupille pleine. S'il s'en détache trop, les lecteurs
// ne reconnaissent plus le coin et le QR devient illisible : sa couleur est donc rapprochée
// de celle de la pupille tant que l'écart de gris dépasse 17 % de l'écart pupille / fond.
const MAX_EYE_QUESTION_GAP = 0.17;

export function getEyeQuestionColor(style: QRStyleConfig): string {
  const gray = ([r, g, b]: [number, number, number]) => 0.299 * r + 0.587 * g + 0.114 * b;
  const pupil = hexToRgb(style.customEyeColor ? style.eyeColor : style.fgColor);
  const wanted = hexToRgb(style.eyeQuestionColor ?? DEFAULT_EYE_QUESTION_COLOR);
  const range = gray(hexToRgb(style.transparentBg ? '#FFFFFF' : style.bgColor)) - gray(pupil);
  const gap = range === 0 ? 0 : (gray(wanted) - gray(pupil)) / range;
  const k = gap > MAX_EYE_QUESTION_GAP ? MAX_EYE_QUESTION_GAP / gap : 1;
  return (
    '#' +
    pupil
      .map((p, i) => Math.round(p + k * (wanted[i] - p)).toString(16).padStart(2, '0'))
      .join('')
  );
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

// Un « ? » épais dans un module de côté m. Dessiné en tracé (pas en police) pour être
// identique partout, canvas et SVG. Le centre du module reste plein : c'est là que
// les lecteurs de QR codes regardent.
function questionMarkPath(x: number, y: number, m: number): string {
  const p = (u: number, v: number) => `${(x + u * m).toFixed(2)},${(y + v * m).toFixed(2)}`;
  const r = (0.14 * m).toFixed(2);
  const d = (0.28 * m).toFixed(2);
  return (
    `M${p(0.06, 0.34)}C${p(0.06, 0.12)} ${p(0.25, 0)} ${p(0.5, 0)}` +
    `C${p(0.77, 0)} ${p(0.95, 0.13)} ${p(0.95, 0.34)}` +
    `C${p(0.95, 0.51)} ${p(0.82, 0.58)} ${p(0.68, 0.65)}` +
    `L${p(0.68, 0.71)}L${p(0.33, 0.71)}L${p(0.33, 0.52)}` +
    `C${p(0.33, 0.4)} ${p(0.6, 0.4)} ${p(0.6, 0.31)}` +
    `C${p(0.6, 0.26)} ${p(0.56, 0.23)} ${p(0.5, 0.23)}` +
    `C${p(0.42, 0.23)} ${p(0.38, 0.27)} ${p(0.38, 0.34)}Z` +
    `M${p(0.365, 0.87)}a${r},${r} 0 1,0 ${d},0a${r},${r} 0 1,0 -${d},0Z`
  );
}

function drawFinderPatternCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  m: number,
  style: QRStyleConfig,
  fillStyle: string | CanvasGradient
) {
  const outerSize = 7 * m;
  const innerCutout = 5 * m;
  const pupilSize = 3 * m;
  const cx = x + outerSize / 2;
  const cy = y + outerSize / 2;

  ctx.fillStyle = fillStyle;
  ctx.beginPath();

  if (style.eyeFrameShape === 'circle') {
    ctx.arc(cx, cy, 3.5 * m, 0, Math.PI * 2, false);
    ctx.arc(cx, cy, 2.5 * m, 0, Math.PI * 2, true);
    ctx.fill();
  } else {
    let outerRadii: [number, number, number, number] = [0, 0, 0, 0];
    let innerRadii: [number, number, number, number] = [0, 0, 0, 0];
    if (style.eyeFrameShape === 'rounded') {
      const ro = 1.65 * m;
      const ri = 1.05 * m;
      outerRadii = [ro, ro, ro, ro];
      innerRadii = [ri, ri, ri, ri];
    } else if (style.eyeFrameShape === 'leaf') {
      const ro = 2.2 * m;
      const ri = 1.4 * m;
      outerRadii = [ro, 0, ro, 0];
      innerRadii = [ri, 0, ri, 0];
    }

    drawRoundedRectPath(ctx, x, y, outerSize, outerSize, outerRadii);
    const ix = x + m;
    const iy = y + m;
    const [tl, tr, br, bl] = innerRadii;
    ctx.moveTo(ix + tl, iy);
    ctx.lineTo(ix + innerCutout - tr, iy);
    if (tr > 0) ctx.quadraticCurveTo(ix + innerCutout, iy, ix + innerCutout, iy + tr);
    ctx.lineTo(ix + innerCutout, iy + innerCutout - br);
    if (br > 0)
      ctx.quadraticCurveTo(
        ix + innerCutout,
        iy + innerCutout,
        ix + innerCutout - br,
        iy + innerCutout
      );
    ctx.lineTo(ix + bl, iy + innerCutout);
    if (bl > 0) ctx.quadraticCurveTo(ix, iy + innerCutout, ix, iy + innerCutout - bl);
    ctx.lineTo(ix, iy + tl);
    if (tl > 0) ctx.quadraticCurveTo(ix, iy, ix + tl, iy);
    ctx.closePath();
    ctx.fill('evenodd');
  }

  const px = x + 2 * m;
  const py = y + 2 * m;
  if (style.eyePupilShape === 'circle') {
    ctx.beginPath();
    ctx.arc(cx, cy, 1.5 * m, 0, Math.PI * 2);
    ctx.fill();
  } else if (style.eyePupilShape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(cx, py - 0.1 * m);
    ctx.lineTo(px + pupilSize + 0.1 * m, cy);
    ctx.lineTo(cx, py + pupilSize + 0.1 * m);
    ctx.lineTo(px - 0.1 * m, cy);
    ctx.closePath();
    ctx.fill();
  } else if (style.eyePupilShape === 'rounded' || style.eyePupilShape === 'question') {
    drawRoundedRectPath(ctx, px, py, pupilSize, pupilSize, [
      0.75 * m,
      0.75 * m,
      0.75 * m,
      0.75 * m,
    ]);
    ctx.fill();
    if (style.eyePupilShape === 'question') {
      ctx.fillStyle = getEyeQuestionColor(style);
      ctx.fill(new Path2D(questionMarkPath(cx - 1.3 * m, cy - 1.3 * m, 2.6 * m)));
    }
  } else {
    ctx.fillRect(px, py, pupilSize, pupilSize);
  }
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

  // Outer frame background if 'card'
  if (frameStyle === 'card' && outerFrame) {
    const r = layout.canvasWidth * 0.055;
    ctx.fillStyle = outerFrame.bgColor;
    drawRoundedRectPath(ctx, 0, 0, layout.canvasWidth, layout.canvasHeight, [
      r,
      r,
      r,
      r,
    ]);
    ctx.fill();
  }

  // QR area background
  ctx.save();
  if (frameStyle === 'card') {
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

    const caption = (outerFrame.label || '').trim();
    if (caption) {
      const fontSize = Math.round(layout.bannerH * 0.44);
      ctx.fillStyle = outerFrame.textColor;
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const maxTextWidth = layout.bannerW * 0.88;
      ctx.fillText(
        caption,
        layout.bannerX + layout.bannerW / 2,
        layout.bannerY + layout.bannerH / 2 + fontSize * 0.03,
        maxTextWidth
      );
    }
  }

  const totalModules = matrix.size + style.quietZone * 2;
  const m = layout.qrSize / totalModules;
  const offsetX = layout.qrX + style.quietZone * m;
  const offsetY = layout.qrY + style.quietZone * m;
  const matrixPx = matrix.size * m;

  // Foreground fill
  let fgFill: string | CanvasGradient = style.fgColor;
  if (style.gradientType === 'linear-diagonal') {
    const g = ctx.createLinearGradient(
      layout.qrX,
      layout.qrY,
      layout.qrX + layout.qrSize,
      layout.qrY + layout.qrSize
    );
    g.addColorStop(0, style.fgColor);
    g.addColorStop(1, style.fgColorSecondary);
    fgFill = g;
  } else if (style.gradientType === 'linear-vertical') {
    const g = ctx.createLinearGradient(
      layout.qrX,
      layout.qrY,
      layout.qrX,
      layout.qrY + layout.qrSize
    );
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

  const isDark = (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= matrix.size || c >= matrix.size) return false;
    return matrix.data[r * matrix.size + c] === 1;
  };

  const isExcavated = (r: number, c: number) => {
    if (logoMetricsList.length === 0) return false;
    const cx = offsetX + (c + 0.5) * m;
    const cy = offsetY + (r + 0.5) * m;
    return logoMetricsList.some(
      ({ logo, metrics }) =>
        logo.excavate && isPointInsideLogoMask(cx, cy, metrics, logo.frameShape)
    );
  };

  // Draw 3 Finder patterns
  drawFinderPatternCanvas(ctx, offsetX, offsetY, m, style, eyeFill);
  drawFinderPatternCanvas(
    ctx,
    offsetX + (matrix.size - 7) * m,
    offsetY,
    m,
    style,
    eyeFill
  );
  drawFinderPatternCanvas(
    ctx,
    offsetX,
    offsetY + (matrix.size - 7) * m,
    m,
    style,
    eyeFill
  );

  // Draw data modules
  ctx.fillStyle = fgFill;
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (isFinderModule(r, c, matrix.size)) continue;
      if (!isDark(r, c)) continue;
      if (isExcavated(r, c)) continue;

      const x = offsetX + c * m;
      const y = offsetY + r * m;

      if (style.moduleShape === 'square' || isAlignmentModule(r, c, matrix.size)) {
        ctx.fillRect(x - 0.15, y - 0.15, m + 0.3, m + 0.3);
      } else if (style.moduleShape === 'rounded') {
        const pad = m * 0.06;
        const s = m - pad * 2;
        const rad = s * 0.32;
        drawRoundedRectPath(ctx, x + pad, y + pad, s, s, [rad, rad, rad, rad]);
        ctx.fill();
      } else if (style.moduleShape === 'dots') {
        ctx.beginPath();
        ctx.arc(x + m / 2, y + m / 2, m * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (style.moduleShape === 'diamond') {
        const cx = x + m / 2;
        const cy = y + m / 2;
        const d = m * 0.46;
        ctx.beginPath();
        ctx.moveTo(cx, cy - d);
        ctx.lineTo(cx + d, cy);
        ctx.lineTo(cx, cy + d);
        ctx.lineTo(cx - d, cy);
        ctx.closePath();
        ctx.fill();
      } else if (style.moduleShape === 'question') {
        ctx.fill(new Path2D(questionMarkPath(x, y, m)));
      } else if (style.moduleShape === 'bars') {
        const leftDark =
          !isFinderModule(r, c - 1, matrix.size) &&
          isDark(r, c - 1) &&
          !isExcavated(r, c - 1);
        const rightDark =
          !isFinderModule(r, c + 1, matrix.size) &&
          isDark(r, c + 1) &&
          !isExcavated(r, c + 1);
        const padY = m * 0.11;
        const barH = m - padY * 2;
        const rad = barH * 0.48;
        const bx = leftDark ? x - 0.2 : x + m * 0.05;
        const bw =
          (rightDark ? m + 0.2 : m * 0.95) +
          (leftDark ? m * 0.05 + 0.2 : 0) -
          (leftDark ? 0.2 : 0);
        const tl = leftDark ? 0 : rad;
        const bl = leftDark ? 0 : rad;
        const tr = rightDark ? 0 : rad;
        const br = rightDark ? 0 : rad;
        drawRoundedRectPath(ctx, bx, y + padY, bw, barH, [tl, tr, br, bl]);
        ctx.fill();
      }
    }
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

export function verifyQRScannability(
  config: QRProjectConfig,
  loadedLogos: Record<string, HTMLImageElement>,
  loadedBgImage: HTMLImageElement | null
): ScanVerificationResult {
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
    const imgData = ctx.getImageData(0, 0, testSize, testSize);
    const decoded = jsQR(imgData.data, testSize, testSize, {
      inversionAttempts: 'attemptBoth',
    });
    if (decoded && decoded.data) {
      decodedText = decoded.data;
    }
  }

  const { touchesFinder, coveragePct } = checkLogosCoverage(
    config.logos,
    matrix.size
  );
  const effectiveBg = config.style.transparentBg ? '#FFFFFF' : config.style.bgColor;
  const contrastRatio = computeContrastRatio(config.style.fgColor, effectiveBg);

  let warning: string | null = null;
  if (!decodedText) {
    if (touchesFinder) {
      warning =
        'Un logo recouvre un coin de repérage (œil). Déplacez-le ou réduisez sa taille.';
    } else if (config.bgImage?.enabled && config.bgImage.washOpacity < 35) {
      warning =
        'L’image de fond réduit la lisibilité. Augmentez le voile de contraste.';
    } else if (contrastRatio < 3) {
      warning =
        'Contraste trop faible entre les modules et le fond pour garantir la lecture.';
    } else if (coveragePct > 28) {
      warning =
        'Surface des logos trop importante. Passez en correction H ou réduisez leur taille.';
    } else {
      warning =
        'Le code n’a pas pu être décodé. Essayez d’augmenter la correction d’erreur (H) ou d’ajuster le logo.';
    }
  } else if (touchesFinder) {
    warning =
      'Attention : un logo frôle un coin de repérage. Certains lecteurs peuvent être plus lents.';
  } else if (contrastRatio < 4.5) {
    warning =
      'Contraste modéré : privilégiez un contraste ≥ 4,5:1 pour l’impression.';
  }

  return {
    scannable: Boolean(decodedText),
    decodedText,
    moduleCount: matrix.size,
    logoCoveragePct: coveragePct,
    touchesFinder,
    contrastRatio,
    warning,
  };
}

function roundedRectSvgPath(
  x: number,
  y: number,
  w: number,
  h: number,
  [tl, tr, br, bl]: [number, number, number, number]
): string {
  return [
    `M${(x + tl).toFixed(2)},${y.toFixed(2)}`,
    `L${(x + w - tr).toFixed(2)},${y.toFixed(2)}`,
    tr > 0
      ? `Q${(x + w).toFixed(2)},${y.toFixed(2)} ${(x + w).toFixed(2)},${(y + tr).toFixed(2)}`
      : '',
    `L${(x + w).toFixed(2)},${(y + h - br).toFixed(2)}`,
    br > 0
      ? `Q${(x + w).toFixed(2)},${(y + h).toFixed(2)} ${(x + w - br).toFixed(2)},${(y + h).toFixed(2)}`
      : '',
    `L${(x + bl).toFixed(2)},${(y + h).toFixed(2)}`,
    bl > 0
      ? `Q${x.toFixed(2)},${(y + h).toFixed(2)} ${x.toFixed(2)},${(y + h - bl).toFixed(2)}`
      : '',
    `L${x.toFixed(2)},${(y + tl).toFixed(2)}`,
    tl > 0
      ? `Q${x.toFixed(2)},${y.toFixed(2)} ${(x + tl).toFixed(2)},${y.toFixed(2)}`
      : '',
    'Z',
  ]
    .filter(Boolean)
    .join(' ');
}

function finderSvgElements(
  x: number,
  y: number,
  m: number,
  style: QRStyleConfig,
  fillRef: string
): string {
  const outerSize = 7 * m;
  const innerCutout = 5 * m;
  const pupilSize = 3 * m;
  const cx = x + outerSize / 2;
  const cy = y + outerSize / 2;

  let framePath = '';
  if (style.eyeFrameShape === 'circle') {
    const rO = 3.5 * m;
    const rI = 2.5 * m;
    framePath = `<path fill="${fillRef}" fill-rule="evenodd" d="M${cx - rO},${cy} a${rO},${rO} 0 1,0 ${rO * 2},0 a${rO},${rO} 0 1,0 -${rO * 2},0 Z M${cx - rI},${cy} a${rI},${rI} 0 1,0 ${rI * 2},0 a${rI},${rI} 0 1,0 -${rI * 2},0 Z" />`;
  } else {
    let outerR: [number, number, number, number] = [0, 0, 0, 0];
    let innerR: [number, number, number, number] = [0, 0, 0, 0];
    if (style.eyeFrameShape === 'rounded') {
      outerR = [1.65 * m, 1.65 * m, 1.65 * m, 1.65 * m];
      innerR = [1.05 * m, 1.05 * m, 1.05 * m, 1.05 * m];
    } else if (style.eyeFrameShape === 'leaf') {
      outerR = [2.2 * m, 0, 2.2 * m, 0];
      innerR = [1.4 * m, 0, 1.4 * m, 0];
    }
    const outerD = roundedRectSvgPath(x, y, outerSize, outerSize, outerR);
    const innerD = roundedRectSvgPath(x + m, y + m, innerCutout, innerCutout, innerR);
    framePath = `<path fill="${fillRef}" fill-rule="evenodd" d="${outerD} ${innerD}" />`;
  }

  const px = x + 2 * m;
  const py = y + 2 * m;
  let pupilEl = '';
  if (style.eyePupilShape === 'circle') {
    pupilEl = `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(1.5 * m).toFixed(2)}" fill="${fillRef}" />`;
  } else if (style.eyePupilShape === 'diamond') {
    pupilEl = `<polygon fill="${fillRef}" points="${cx.toFixed(2)},${(py - 0.1 * m).toFixed(2)} ${(px + pupilSize + 0.1 * m).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(py + pupilSize + 0.1 * m).toFixed(2)} ${(px - 0.1 * m).toFixed(2)},${cy.toFixed(2)}" />`;
  } else if (style.eyePupilShape === 'rounded' || style.eyePupilShape === 'question') {
    const r = 0.75 * m;
    pupilEl = `<path fill="${fillRef}" d="${roundedRectSvgPath(px, py, pupilSize, pupilSize, [r, r, r, r])}" />`;
    if (style.eyePupilShape === 'question') {
      pupilEl += `<path fill="${getEyeQuestionColor(style)}" d="${questionMarkPath(cx - 1.3 * m, cy - 1.3 * m, 2.6 * m)}" />`;
    }
  } else {
    pupilEl = `<rect x="${px.toFixed(2)}" y="${py.toFixed(2)}" width="${pupilSize.toFixed(2)}" height="${pupilSize.toFixed(2)}" fill="${fillRef}" />`;
  }

  return `${framePath}\n  ${pupilEl}`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateQRSVG(config: QRProjectConfig, baseWidth = 1000): string {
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

  if (style.gradientType === 'linear-diagonal') {
    defs += `<linearGradient id="qrFgGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${style.fgColor}"/><stop offset="100%" stop-color="${style.fgColorSecondary}"/></linearGradient>`;
    fgRef = 'url(#qrFgGrad)';
  } else if (style.gradientType === 'linear-vertical') {
    defs += `<linearGradient id="qrFgGrad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${style.fgColor}"/><stop offset="100%" stop-color="${style.fgColorSecondary}"/></linearGradient>`;
    fgRef = 'url(#qrFgGrad)';
  } else if (style.gradientType === 'radial') {
    defs += `<radialGradient id="qrFgGrad" cx="50%" cy="50%" r="60%"><stop offset="0%" stop-color="${style.fgColor}"/><stop offset="100%" stop-color="${style.fgColorSecondary}"/></radialGradient>`;
    fgRef = 'url(#qrFgGrad)';
  }

  const eyeRef = style.customEyeColor ? style.eyeColor : fgRef;
  const activeLogos = logos.filter((l) => l.enabled && l.dataUrl);
  const logoMetricsList = activeLogos.map((logo) => ({
    logo,
    metrics: getLogoMetrics(logo, matrixPx, offsetX, offsetY),
  }));

  const isDark = (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= matrix.size || c >= matrix.size) return false;
    return matrix.data[r * matrix.size + c] === 1;
  };

  const isExcavated = (r: number, c: number) => {
    if (logoMetricsList.length === 0) return false;
    const cx = offsetX + (c + 0.5) * m;
    const cy = offsetY + (r + 0.5) * m;
    return logoMetricsList.some(
      ({ logo, metrics }) =>
        logo.excavate && isPointInsideLogoMask(cx, cy, metrics, logo.frameShape)
    );
  };

  const pathParts: string[] = [];

  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (isFinderModule(r, c, matrix.size)) continue;
      if (!isDark(r, c)) continue;
      if (isExcavated(r, c)) continue;

      const x = offsetX + c * m;
      const y = offsetY + r * m;

      if (style.moduleShape === 'square' || isAlignmentModule(r, c, matrix.size)) {
        pathParts.push(
          `M${x.toFixed(2)},${y.toFixed(2)}h${(m + 0.2).toFixed(2)}v${(m + 0.2).toFixed(2)}h-${(m + 0.2).toFixed(2)}Z`
        );
      } else if (style.moduleShape === 'rounded') {
        const pad = m * 0.06;
        const s = m - pad * 2;
        const rad = s * 0.32;
        pathParts.push(roundedRectSvgPath(x + pad, y + pad, s, s, [rad, rad, rad, rad]));
      } else if (style.moduleShape === 'dots') {
        const cx = x + m / 2;
        const cy = y + m / 2;
        const rad = m * 0.42;
        pathParts.push(
          `M${(cx - rad).toFixed(2)},${cy.toFixed(2)}a${rad.toFixed(2)},${rad.toFixed(2)} 0 1,0 ${(rad * 2).toFixed(2)},0a${rad.toFixed(2)},${rad.toFixed(2)} 0 1,0 -${(rad * 2).toFixed(2)},0Z`
        );
      } else if (style.moduleShape === 'diamond') {
        const cx = x + m / 2;
        const cy = y + m / 2;
        const d = m * 0.46;
        pathParts.push(
          `M${cx.toFixed(2)},${(cy - d).toFixed(2)}L${(cx + d).toFixed(2)},${cy.toFixed(2)}L${cx.toFixed(2)},${(cy + d).toFixed(2)}L${(cx - d).toFixed(2)},${cy.toFixed(2)}Z`
        );
      } else if (style.moduleShape === 'question') {
        pathParts.push(questionMarkPath(x, y, m));
      } else if (style.moduleShape === 'bars') {
        const leftDark =
          !isFinderModule(r, c - 1, matrix.size) &&
          isDark(r, c - 1) &&
          !isExcavated(r, c - 1);
        const rightDark =
          !isFinderModule(r, c + 1, matrix.size) &&
          isDark(r, c + 1) &&
          !isExcavated(r, c + 1);
        const padY = m * 0.11;
        const barH = m - padY * 2;
        const rad = barH * 0.48;
        const bx = leftDark ? x - 0.15 : x + m * 0.05;
        const bw = (rightDark ? m + 0.15 : m * 0.95) + (leftDark ? m * 0.05 : 0);
        const tl = leftDark ? 0 : rad;
        const bl = leftDark ? 0 : rad;
        const tr = rightDark ? 0 : rad;
        const br = rightDark ? 0 : rad;
        pathParts.push(roundedRectSvgPath(bx, y + padY, bw, barH, [tl, tr, br, bl]));
      }
    }
  }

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
  if (frameStyle === 'card' && outerFrame) {
    const r = (layout.canvasWidth * 0.055).toFixed(2);
    frameSvg += `<rect width="${layout.canvasWidth}" height="${layout.canvasHeight}" rx="${r}" fill="${outerFrame.bgColor}" />`;
  }

  if (!style.transparentBg) {
    if (frameStyle === 'card') {
      const qrR = (layout.qrSize * 0.04).toFixed(2);
      frameSvg += `<rect x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrSize}" height="${layout.qrSize}" rx="${qrR}" fill="${style.bgColor}" />`;
    } else {
      frameSvg += `<rect x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrSize}" height="${layout.qrSize}" fill="${style.bgColor}" />`;
    }
  }

  let bgImageSvg = '';
  if (bgImage?.enabled && bgImage.dataUrl) {
    const bgClipId = 'qrBgClip';
    const qrR = frameStyle === 'card' ? (layout.qrSize * 0.04).toFixed(2) : '0';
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
  if (frameStyle !== 'none' && outerFrame) {
    if (frameStyle === 'bottom-tag' || frameStyle === 'top-tag') {
      bannerSvg += `<rect x="${layout.bannerX}" y="${layout.bannerY}" width="${layout.bannerW}" height="${layout.bannerH}" fill="${outerFrame.bgColor}" />`;
    }
    const caption = (outerFrame.label || '').trim();
    if (caption) {
      const fontSize = Math.round(layout.bannerH * 0.44);
      const tx = layout.bannerX + layout.bannerW / 2;
      const ty = layout.bannerY + layout.bannerH / 2;
      bannerSvg += `<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="${outerFrame.textColor}">${escapeXml(caption)}</text>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.canvasWidth} ${layout.canvasHeight}" width="${layout.canvasWidth}" height="${layout.canvasHeight}">
  ${defs ? `<defs>${defs}</defs>` : ''}
  ${frameSvg}
  ${bgImageSvg}
  ${bannerSvg}
  ${finderSvgElements(offsetX, offsetY, m, style, eyeRef)}
  ${finderSvgElements(offsetX + (matrix.size - 7) * m, offsetY, m, style, eyeRef)}
  ${finderSvgElements(offsetX, offsetY + (matrix.size - 7) * m, m, style, eyeRef)}
  <path fill="${fgRef}" d="${pathParts.join('')}" />${logosSvg}
</svg>`;
}
