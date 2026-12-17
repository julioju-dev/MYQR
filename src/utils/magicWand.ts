export interface MagicWandResult {
  dataUrl: string;
  removedPixelsPct: number;
}

export async function removeUniformBackground(
  sourceDataUrl: string,
  tolerance = 36
): Promise<MagicWandResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Impossible de charger le logo'));
    el.src = sourceDataUrl;
  });

  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round((img.width || 128) * scale));
  const h = Math.max(1, Math.round((img.height || 128) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas indisponible');

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample 4 corner pixels to find the dominant uniform background color
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];

  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let opaqueCornerCount = 0;

  for (const idx of corners) {
    if (data[idx + 3] > 20) {
      bgR += data[idx];
      bgG += data[idx + 1];
      bgB += data[idx + 2];
      opaqueCornerCount++;
    }
  }

  if (opaqueCornerCount === 0) {
    // Already transparent corners
    return { dataUrl: sourceDataUrl, removedPixelsPct: 0 };
  }

  bgR = Math.round(bgR / opaqueCornerCount);
  bgG = Math.round(bgG / opaqueCornerCount);
  bgB = Math.round(bgB / opaqueCornerCount);

  const maxDist = Math.max(8, tolerance * 2.3);
  const featherStart = maxDist * 0.68;

  const totalPixels = w * h;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const colorDist = (pIdx: number) => {
    const i = pIdx * 4;
    if (data[i + 3] <= 10) return 0;
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const enqueueIfMatches = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    if (colorDist(p) <= maxDist) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  // Seed flood-fill from all 4 borders so interior details are preserved
  for (let x = 0; x < w; x++) {
    enqueueIfMatches(x, 0);
    enqueueIfMatches(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueueIfMatches(0, y);
    enqueueIfMatches(w - 1, y);
  }

  let removedCount = 0;

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    const dist = colorDist(p);
    const i = p * 4;

    if (dist <= featherStart) {
      data[i + 3] = 0;
      removedCount++;
    } else {
      const ratio = (dist - featherStart) / Math.max(1, maxDist - featherStart);
      data[i + 3] = Math.min(data[i + 3], Math.round(ratio * 255));
      removedCount++;
    }

    if (x > 0) enqueueIfMatches(x - 1, y);
    if (x < w - 1) enqueueIfMatches(x + 1, y);
    if (y > 0) enqueueIfMatches(x, y - 1);
    if (y < h - 1) enqueueIfMatches(x, y + 1);
  }

  ctx.putImageData(imgData, 0, 0);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    removedPixelsPct: Math.round((removedCount / totalPixels) * 100),
  };
}
