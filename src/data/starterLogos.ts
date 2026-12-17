export interface StarterLogo {
  id: string;
  label: string;
  dataUrl: string;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function createMonogramLogoDataUrl(
  initials: string,
  bgColor: string,
  textColor: string,
  shape: 'circle' | 'rounded' | 'square' = 'rounded'
): string {
  const clean = (initials.trim() || 'QR').slice(0, 3).toUpperCase();
  const rx = shape === 'circle' ? 64 : shape === 'rounded' ? 24 : 0;
  const fontSize = clean.length === 1 ? 62 : clean.length === 2 ? 48 : 36;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <rect x="0" y="0" width="128" height="128" rx="${rx}" fill="${bgColor}" />
      <text x="64" y="66" text-anchor="middle" dominant-baseline="central"
        font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="700"
        font-size="${fontSize}" fill="${textColor}" letter-spacing="-0.02em">${clean}</text>
    </svg>
  `;
  return svgToDataUrl(svg);
}

export const STARTER_LOGOS: StarterLogo[] = [
  {
    id: 'spark',
    label: 'Éclair',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <rect width="128" height="128" rx="28" fill="#1D4ED8"/>
        <path d="M72 22L34 70h26l-6 36 40-50H68l4-34z" fill="#FFFFFF"/>
      </svg>
    `),
  },
  {
    id: 'coffee',
    label: 'Café',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <rect width="128" height="128" rx="28" fill="#1E293B"/>
        <path d="M32 48h50v26c0 14-11 24-25 24S32 88 32 74V48z" fill="#FFFFFF"/>
        <path d="M82 54h10c7 0 12 5 12 11s-5 11-12 11H82" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/>
        <path d="M46 28c0 6 4 8 4 12M62 24c0 6 4 8 4 12" fill="none" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <circle cx="64" cy="64" r="64" fill="#0F766E"/>
        <path d="M26 52c21-19 55-19 76 0" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
        <path d="M40 68c13-12 35-12 48 0" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
        <circle cx="64" cy="86" r="8" fill="#FFFFFF"/>
      </svg>
    `),
  },
  {
    id: 'shop',
    label: 'Boutique',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <rect width="128" height="128" rx="28" fill="#0F172A"/>
        <path d="M34 46h60l6 52H28l6-52z" fill="#FFFFFF"/>
        <path d="M48 46V38c0-9 7-16 16-16s16 7 16 16v8" fill="none" stroke="#38BDF8" stroke-width="8" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'heart',
    label: 'Cœur',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <circle cx="64" cy="64" r="64" fill="#DC2626"/>
        <path d="M64 96S30 74 30 50c0-11 9-20 20-20 6 0 11 3 14 7 3-4 8-7 14-7 11 0 20 9 20 20 0 24-34 46-34 46z" fill="#FFFFFF"/>
      </svg>
    `),
  },
  {
    id: 'globe',
    label: 'Web',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <rect width="128" height="128" rx="28" fill="#312E81"/>
        <circle cx="64" cy="64" r="34" fill="none" stroke="#FFFFFF" stroke-width="7"/>
        <ellipse cx="64" cy="64" rx="16" ry="34" fill="none" stroke="#FFFFFF" stroke-width="6"/>
        <line x1="30" y1="64" x2="98" y2="64" stroke="#FFFFFF" stroke-width="6"/>
      </svg>
    `),
  },
  {
    id: 'camera',
    label: 'Photo',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <rect width="128" height="128" rx="28" fill="#18181B"/>
        <rect x="26" y="42" width="76" height="54" rx="12" fill="#FFFFFF"/>
        <path d="M46 42l6-10h24l6 10" fill="#FFFFFF"/>
        <circle cx="64" cy="69" r="15" fill="#18181B"/>
        <circle cx="64" cy="69" r="7" fill="#38BDF8"/>
      </svg>
    `),
  },
  {
    id: 'star',
    label: 'Étoile',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
        <circle cx="64" cy="64" r="64" fill="#B45309"/>
        <path d="M64 24l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="#FFFFFF"/>
      </svg>
    `),
  },
];
