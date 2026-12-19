import React, { useState, useMemo } from 'react';
import { Search, X, Check } from 'lucide-react';

export interface GuestCandidate {
  id: number;
  full_name?: string;
  username?: string;
  niche?: string | null;
  avatar_url?: string | null;
}

interface Props {
  residents: GuestCandidate[];
  selectedIds: number[];
  max: number;
  onToggle: (id: number) => void;
  onClose: () => void;
}

/**
 * Мультивыбор участников клуба — используется, когда один человек оплачивает
 * бонусами несколько мест и указывает, за кого именно.
 */
export const GuestMultiPickerModal: React.FC<Props> = ({ residents, selectedIds, max, onToggle, onClose }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return residents.slice(0, 60);
    return residents
      .filter(r =>
        (r.full_name || '').toLowerCase().includes(q) ||
        (r.username || '').toLowerCase().includes(q) ||
        (r.niche || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [residents, query]);

  const full = selectedIds.length >= max;

  return (
    <div className="fixed inset-0 z-[72] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-md max-h-[85vh] flex flex-col rounded-3xl bg-[#121418] border border-[#D4AF37]/40 shadow-2xl overflow-hidden">
        <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-white">Кого записываем?</h3>
            <p className="text-[10px] text-neutral-400 mt-0.5">
              Выбрано {selectedIds.length} из {max} · можно отметить нескольких
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-neutral-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 pb-0 shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/50 border border-white/10">
            <Search className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Поиск по имени, @нику или нише"
              className="w-full bg-transparent text-xs text-white placeholder-neutral-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 min-h-0">
          {filtered.length === 0 && (
            <p className="text-[11px] text-neutral-500 text-center py-6">Никого не нашли по запросу</p>
          )}
          {filtered.map(r => {
            const isSelected = selectedIds.includes(r.id);
            const blocked = !isSelected && full;
            return (
              <button
                key={r.id}
                type="button"
                disabled={blocked}
                onClick={() => onToggle(r.id)}
                className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37]/60'
                    : blocked
                    ? 'bg-white/5 border-white/5 opacity-40 cursor-not-allowed'
                    : 'bg-black/40 border-white/10 hover:border-[#D4AF37]/40'
                }`}
              >
                {r.avatar_url && !r.avatar_url.includes('unsplash') ? (
                  <img
                    src={r.avatar_url}
                    alt={r.full_name || ''}
                    className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/30 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/30 flex items-center justify-center text-xs font-bold text-[#F3E5AB] shrink-0">
                    {(r.full_name || r.username || 'У').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">{r.full_name || `@${r.username || 'участник'}`}</div>
                  <div className="text-[10px] text-neutral-400 truncate">{r.niche || (r.username ? `@${r.username}` : 'Участник клуба')}</div>
                </div>
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-[#D4AF37] border-[#D4AF37] text-black' : 'border-white/25 text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-black text-xs font-black cursor-pointer"
          >
            Готово ({selectedIds.length})
          </button>
        </div>
      </div>
    </div>
  );
};
