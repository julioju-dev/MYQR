import jsQR from 'jsqr';

// Second lecteur, plus tolérant. Environ 1 Mo : chargé seulement quand jsQR échoue,
// et servi par notre site (par défaut, zxing-wasm irait le chercher sur un CDN).
let zxing: Promise<typeof import('zxing-wasm/reader')> | null = null;

function loadZXing() {
  zxing ??= Promise.all([
    import('zxing-wasm/reader'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ]).then(([reader, wasm]) => {
    reader.prepareZXingModule({ overrides: { locateFile: () => wasm.default } });
    return reader;
  });
  return zxing;
}

/** Texte du QR code, ou null si aucun des deux lecteurs ne le lit. */
export async function decodeQR(image: ImageData): Promise<string | null> {
  const first = jsQR(image.data, image.width, image.height, {
    inversionAttempts: 'attemptBoth',
  });
  if (first?.data) return first.data;
  try {
    const { readBarcodes } = await loadZXing();
    const results = await readBarcodes(image, {
      formats: ['QRCode'],
      maxNumberOfSymbols: 1,
    });
    return results.find((r) => r.isValid && r.text)?.text ?? null;
  } catch {
    zxing = null; // hors ligne, par exemple : nouvel essai la prochaine fois
    return null;
  }
}
