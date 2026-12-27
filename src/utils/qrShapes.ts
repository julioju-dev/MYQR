import { EyeFrameShape, EyePupilShape, ModuleShape, QRStyleConfig } from '../types/qr';

// Toutes les formes sont des tracés SVG : le canvas (Path2D), le fichier SVG et les
// vignettes des boutons partagent ainsi exactement le même dessin.

type Radii = [number, number, number, number]; // haut-gauche, haut-droit, bas-droit, bas-gauche
export type Neighbours = { top: boolean; right: boolean; bottom: boolean; left: boolean };

const NO_NEIGHBOURS: Neighbours = { top: false, right: false, bottom: false, left: false };
const f = (n: number) => n.toFixed(2);

function polygon(points: [number, number][]): string {
  return `M${points.map(([x, y]) => `${f(x)},${f(y)}`).join('L')}Z`;
}

function circle(cx: number, cy: number, r: number): string {
  return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,1 ${f(r * 2)},0a${f(r)},${f(r)} 0 1,1 ${f(-r * 2)},0Z`;
}

export function roundedRect(x: number, y: number, w: number, h: number, radii: Radii): string {
  const [tl, tr, br, bl] = radii;
  const q = (r: number, cx: number, cy: number, ex: number, ey: number) =>
    r > 0 ? `Q${f(cx)},${f(cy)} ${f(ex)},${f(ey)}` : '';
  return (
    `M${f(x + tl)},${f(y)}L${f(x + w - tr)},${f(y)}` +
    q(tr, x + w, y, x + w, y + tr) +
    `L${f(x + w)},${f(y + h - br)}` +
    q(br, x + w, y + h, x + w - br, y + h) +
    `L${f(x + bl)},${f(y + h)}` +
    q(bl, x, y + h, x, y + h - bl) +
    `L${f(x)},${f(y + tl)}` +
    q(tl, x, y, x + tl, y) +
    'Z'
  );
}

function star(cx: number, cy: number, r: number, inner: number): string {
  const points: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 === 0 ? r : r * inner;
    points.push([cx + d * Math.cos(a), cy + d * Math.sin(a)]);
  }
  return polygon(points);
}

function hexagon(cx: number, cy: number, r: number): string {
  return polygon(
    [0, 1, 2, 3, 4, 5].map((i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number];
    })
  );
}

function octagon(x: number, y: number, s: number, cut: number): string {
  return polygon([
    [x + cut, y], [x + s - cut, y], [x + s, y + cut], [x + s, y + s - cut],
    [x + s - cut, y + s], [x + cut, y + s], [x, y + s - cut], [x, y + cut],
  ]);
}

function unit(x: number, y: number, s: number) {
  return (u: number, v: number) => `${f(x + u * s)},${f(y + v * s)}`;
}

function heart(x: number, y: number, s: number): string {
  const p = unit(x, y, s);
  return (
    `M${p(0.5, 0.97)}C${p(0.14, 0.7)} ${p(0, 0.5)} ${p(0, 0.3)}` +
    `C${p(0, 0.12)} ${p(0.13, 0.03)} ${p(0.27, 0.03)}C${p(0.38, 0.03)} ${p(0.46, 0.08)} ${p(0.5, 0.16)}` +
    `C${p(0.54, 0.08)} ${p(0.62, 0.03)} ${p(0.73, 0.03)}C${p(0.87, 0.03)} ${p(1, 0.12)} ${p(1, 0.3)}` +
    `C${p(1, 0.5)} ${p(0.86, 0.7)} ${p(0.5, 0.97)}Z`
  );
}

// « ? » épais, centre du module plein : c'est là que les lecteurs de QR codes regardent.
function questionMark(x: number, y: number, s: number): string {
  const p = unit(x, y, s);
  return (
    `M${p(0.06, 0.34)}C${p(0.06, 0.12)} ${p(0.25, 0)} ${p(0.5, 0)}` +
    `C${p(0.77, 0)} ${p(0.95, 0.13)} ${p(0.95, 0.34)}` +
    `C${p(0.95, 0.51)} ${p(0.82, 0.58)} ${p(0.68, 0.65)}` +
    `L${p(0.68, 0.71)}L${p(0.33, 0.71)}L${p(0.33, 0.52)}` +
    `C${p(0.33, 0.4)} ${p(0.6, 0.4)} ${p(0.6, 0.31)}` +
    `C${p(0.6, 0.26)} ${p(0.56, 0.23)} ${p(0.5, 0.23)}` +
    `C${p(0.42, 0.23)} ${p(0.38, 0.27)} ${p(0.38, 0.34)}Z` +
    circle(x + 0.505 * s, y + 0.87 * s, 0.14 * s)
  );
}

/** Formes sans réglage de taille : elles se collent à leurs voisines, ou (« ? ») deviennent illisibles réduites. */
export const FIXED_SIZE_SHAPES: ModuleShape[] = ['bars', 'bars-v', 'fluid', 'question'];

export function modulePath(
  shape: ModuleShape,
  x: number,
  y: number,
  m: number,
  n: Neighbours = NO_NEIGHBOURS,
  scale = 1
): string {
  const o = 0.15; // léger recouvrement, pour ne pas voir de joint entre deux modules
  if (shape === 'fluid') {
    const r = m * 0.5;
    const l = n.left ? o : 0;
    const t = n.top ? o : 0;
    return roundedRect(x - l, y - t, m + l + (n.right ? o : 0), m + t + (n.bottom ? o : 0), [
      n.top || n.left ? 0 : r,
      n.top || n.right ? 0 : r,
      n.bottom || n.right ? 0 : r,
      n.bottom || n.left ? 0 : r,
    ]);
  }
  if (shape === 'bars' || shape === 'bars-v') {
    const vertical = shape === 'bars-v';
    const before = vertical ? n.top : n.left;
    const after = vertical ? n.bottom : n.right;
    const thick = m * 0.78;
    const r = thick * 0.48;
    const start = before ? -o : m * 0.05;
    const length = (after ? m + o : m * 0.95) - start;
    const a = before ? 0 : r;
    const b = after ? 0 : r;
    return vertical
      ? roundedRect(x + m * 0.11, y + start, thick, length, [a, a, b, b])
      : roundedRect(x + start, y + m * 0.11, length, thick, [a, b, b, a]);
  }

  const s = m * scale;
  const cx = x + m / 2;
  const cy = y + m / 2;
  const sx = cx - s / 2;
  const sy = cy - s / 2;
  switch (shape) {
    case 'rounded': {
      const w = s * 0.88;
      const r = w * 0.32;
      return roundedRect(cx - w / 2, cy - w / 2, w, w, [r, r, r, r]);
    }
    case 'dots':
      return circle(cx, cy, s * 0.42);
    case 'diamond': {
      const d = s * 0.46;
      return polygon([[cx, cy - d], [cx + d, cy], [cx, cy + d], [cx - d, cy]]);
    }
    case 'question':
      return questionMark(x, y, m);
    case 'leaf': {
      const w = s * 0.94;
      const r = w * 0.5;
      return roundedRect(cx - w / 2, cy - w / 2, w, w, [r, 0, r, 0]);
    }
    case 'star':
      return star(cx, cy + s * 0.03, s * 0.56, 0.56);
    case 'heart':
      return heart(sx, sy, s);
    case 'cross': {
      const a = s * 0.23;
      const b = s * 0.48;
      return polygon([
        [cx - a, cy - b], [cx + a, cy - b], [cx + a, cy - a], [cx + b, cy - a],
        [cx + b, cy + a], [cx + a, cy + a], [cx + a, cy + b], [cx - a, cy + b],
        [cx - a, cy + a], [cx - b, cy + a], [cx - b, cy - a], [cx - a, cy - a],
      ]);
    }
    case 'hexagon':
      return hexagon(cx, cy, s * 0.5);
    default: {
      const e = scale >= 1 ? o : 0;
      return roundedRect(sx - e, sy - e, s + 2 * e, s + 2 * e, [0, 0, 0, 0]);
    }
  }
}

/** Anneau de 7 × 7 modules. À remplir en « evenodd ». */
export function eyeFramePath(shape: EyeFrameShape, x: number, y: number, m: number): string {
  if (shape === 'circle') {
    const c = 3.5 * m;
    return circle(x + c, y + c, 3.5 * m) + circle(x + c, y + c, 2.5 * m);
  }
  if (shape === 'octagon') {
    return octagon(x, y, 7 * m, 1.9 * m) + octagon(x + m, y + m, 5 * m, 1.32 * m);
  }
  const corners: Partial<Record<EyeFrameShape, [Radii, Radii]>> = {
    rounded: [[1.65, 1.65, 1.65, 1.65], [1.05, 1.05, 1.05, 1.05]],
    soft: [[2.7, 2.7, 2.7, 2.7], [1.85, 1.85, 1.85, 1.85]],
    leaf: [[2.2, 0, 2.2, 0], [1.4, 0, 1.4, 0]],
    bubble: [[2.7, 2.7, 2.7, 0], [1.85, 1.85, 1.85, 0]],
  };
  const [outer, inner] = corners[shape] ?? [[0, 0, 0, 0], [0, 0, 0, 0]];
  const scaled = (r: Radii) => r.map((v) => v * m) as Radii;
  return (
    roundedRect(x, y, 7 * m, 7 * m, scaled(outer)) +
    roundedRect(x + m, y + m, 5 * m, 5 * m, scaled(inner))
  );
}

/** Petit repère de 5 × 5 modules, aux angles adoucis comme les grands coins. À remplir en « evenodd ». */
export function alignmentMarkPath(x: number, y: number, m: number): string {
  const ring = (d: number, r: number) =>
    roundedRect(x + d * m, y + d * m, (5 - 2 * d) * m, (5 - 2 * d) * m, [r * m, r * m, r * m, r * m]);
  return ring(0, 1.1) + ring(1, 0.6) + ring(2, 0.25);
}

/** Pupille : 3 × 3 modules, au centre du coin dont (x, y) est l'angle haut-gauche. */
export function eyePupilPath(shape: EyePupilShape, x: number, y: number, m: number): string {
  const cx = x + 3.5 * m;
  const cy = y + 3.5 * m;
  const px = x + 2 * m;
  const py = y + 2 * m;
  const s = 3 * m;
  const r = 0.75 * m;
  switch (shape) {
    case 'circle':
      return circle(cx, cy, 1.5 * m);
    case 'diamond': {
      const d = 1.6 * m;
      return polygon([[cx, cy - d], [cx + d, cy], [cx, cy + d], [cx - d, cy]]);
    }
    case 'octagon':
      return octagon(px, py, s, 0.75 * m);
    case 'leaf':
      return roundedRect(px, py, s, s, [1.3 * m, 0, 1.3 * m, 0]);
    case 'square':
      return roundedRect(px, py, s, s, [0, 0, 0, 0]);
    default: // arrondie, et support des symboles « ? », cœur, étoile
      return roundedRect(px, py, s, s, [r, r, r, r]);
  }
}

/** Symbole posé sur la pupille pleine, ou null si cette pupille n'en a pas. */
export function eyeSymbolPath(
  shape: EyePupilShape,
  x: number,
  y: number,
  m: number
): string | null {
  const cx = x + 3.5 * m;
  const cy = y + 3.5 * m;
  if (shape === 'question') return questionMark(cx - 1.3 * m, cy - 1.3 * m, 2.6 * m);
  if (shape === 'heart') return heart(cx - 1.15 * m, cy - 1.1 * m, 2.3 * m);
  if (shape === 'star') return star(cx, cy + 0.08 * m, 1.4 * m, 0.48);
  return null;
}

/** Couleurs utilisées par les modules de données. */
export function moduleColors(style: QRStyleConfig): string[] {
  if (style.gradientType === 'solid') return [style.fgColor];
  if (style.gradientType === 'mix') {
    return [style.fgColor, style.fgColorSecondary, style.fgColorThird ?? style.fgColorSecondary];
  }
  return [style.fgColor, style.fgColorSecondary];
}

/** Direction du dégradé en degrés : 0 = vers la droite, 90 = vers le bas. */
export function gradientAngle(style: QRStyleConfig): number {
  return style.gradientAngle ?? (style.gradientType === 'linear-vertical' ? 90 : 45);
}

/** Deux extrémités du dégradé, d'un bord à l'autre du carré du QR code. */
export function gradientLine(style: QRStyleConfig, x: number, y: number, size: number) {
  const a = (gradientAngle(style) * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const half = ((Math.abs(dx) + Math.abs(dy)) * size) / 2;
  const cx = x + size / 2;
  const cy = y + size / 2;
  return { x1: cx - dx * half, y1: cy - dy * half, x2: cx + dx * half, y2: cy + dy * half };
}
