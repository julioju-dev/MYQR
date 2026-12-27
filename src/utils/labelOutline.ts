import type { Font } from 'opentype.js';
import type { LabelFont } from '../types/qr';
import monoUrl from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff?url';
import serifUrl from '@fontsource/lora/files/lora-latin-700-normal.woff?url';
import sansUrl from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff?url';

const FONT_URLS: Record<LabelFont, string> = { sans: sansUrl, serif: serifUrl, mono: monoUrl };
const cache = new Map<LabelFont, Promise<Font>>();

/** Police du texte du cadre, chargée seulement à l'export SVG. null si elle ne peut pas l'être. */
export async function loadLabelFont(name: LabelFont): Promise<Font | null> {
  let font = cache.get(name);
  if (!font) {
    font = Promise.all([import('opentype.js'), fetch(FONT_URLS[name])]).then(
      async ([{ parse }, res]) => {
        if (!res.ok) throw new Error(`Police indisponible (${res.status})`);
        return parse(await res.arrayBuffer());
      }
    );
    cache.set(name, font);
  }
  try {
    return await font;
  } catch {
    cache.delete(name);
    return null;
  }
}
