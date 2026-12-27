interface ShapePickerProps<T extends string> {
  label: string;
  value: T;
  options: { id: T; label: string; path: string; symbol?: string | null }[];
  viewBox: string;
  ring?: boolean; // dessin en anneau (cadre des coins)
  onChange: (id: T) => void;
}

/** Grille de formes : chaque bouton montre le vrai dessin, avec son nom dessous. */
export function ShapePicker<T extends string>({
  label,
  value,
  options,
  viewBox,
  ring,
  onChange,
}: ShapePickerProps<T>) {
  return (
    <div role="group" aria-label={label}>
      <span className="block text-xs font-medium text-slate-600 mb-1.5">{label}</span>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1.5">
        {options.map((option) => {
          const active = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.id)}
              className={`flex flex-col items-center gap-1.5 pt-2.5 pb-2 px-1 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                active
                  ? 'border-blue-700 bg-blue-50 text-blue-800 ring-1 ring-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
              }`}
            >
              <svg viewBox={viewBox} className="w-8 h-8" aria-hidden="true">
                <path d={option.path} fill="currentColor" fillRule={ring ? 'evenodd' : 'nonzero'} />
                {option.symbol && <path d={option.symbol} fill="#fff" />}
              </svg>
              <span className="text-xs font-medium leading-tight text-center">
                {option.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
