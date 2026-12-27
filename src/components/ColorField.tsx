import { useEffect, useState } from 'react';

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  disabled?: boolean;
}

/** Pastille de couleur + code hexadécimal modifiable (pour coller la couleur d'une marque). */
export function ColorField({ label, value, onChange, disabled }: ColorFieldProps) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const handleText = (raw: string) => {
    setDraft(raw);
    const hex = raw.trim().replace(/^#?/, '#');
    if (/^#[0-9a-f]{6}$/i.test(hex)) onChange(hex.toUpperCase());
  };

  return (
    <div className={disabled ? 'opacity-50' : ''}>
      <span className="block text-xs font-medium text-slate-600 mb-1.5">{label}</span>
      <div className="flex items-center gap-2 px-2 py-1 bg-white border border-slate-200 rounded-lg focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
        <input
          type="color"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          aria-label={label}
          className="studio-color w-8 h-8 shrink-0 cursor-pointer"
        />
        <input
          type="text"
          value={draft}
          disabled={disabled}
          maxLength={7}
          spellCheck={false}
          autoCapitalize="characters"
          onChange={(e) => handleText(e.target.value)}
          onBlur={() => setDraft(value)}
          aria-label={`${label}, code hexadécimal`}
          className="w-full min-w-0 bg-transparent border-0 p-0 text-sm font-mono uppercase text-slate-800 focus:outline-none"
        />
      </div>
    </div>
  );
}
