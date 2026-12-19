import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface AppSelectOption {
  value: string;
  label: string;
}

interface AppSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: AppSelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * Выпадающий список в дизайне приложения: чёрный фон + золото.
 * Заменяет системный <select>, чтобы список выглядел одинаково на всех устройствах.
 */
export default function AppSelect({
  value,
  onChange,
  options,
  placeholder = 'Выберите…',
  className = '',
  disabled = false,
}: AppSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find(o => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0D0F12] border text-xs text-left transition-colors cursor-pointer ${
          open ? 'border-[#D4AF37]' : 'border-[#D4AF37]/25 hover:border-[#D4AF37]/60'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span className={`truncate ${selected ? 'text-[#F3E5AB]' : 'text-neutral-500'}`}>
          {selected?.label || placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[#D4AF37] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-xl bg-[#0D0F12] border border-[#D4AF37]/40 shadow-2xl shadow-black/70 py-1">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-neutral-500">Нет вариантов</div>
          ) : (
            options.map(o => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  o.value === value
                    ? 'bg-[#D4AF37]/15 text-[#F3E5AB] font-bold'
                    : 'text-neutral-300 hover:bg-[#D4AF37]/10 hover:text-[#F3E5AB]'
                }`}
              >
                <span className="truncate">{o.label}</span>
                {o.value === value && <Check className="w-3 h-3 shrink-0 text-[#D4AF37]" />}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
