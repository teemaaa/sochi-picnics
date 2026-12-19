import React, { useEffect, useState } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { Search, X, Users } from 'lucide-react';

interface Props {
  user: User;
  booking: {
    booking_id: number;
    ticket_count: number;
    event_title: string;
    event_date: string;
  };
  onDone: () => void;
  onClose: () => void;
}

/**
 * Покупатель оплатил несколько билетов, но не сказал, кому второй.
 * Модалка закрывает эту дыру: второй билет привязывается к реальному участнику клуба,
 * и только тогда человек появляется в списке участников на дату.
 */
export const SecondGuestModal: React.FC<Props> = ({ user, booking, onDone, onClose }) => {
  const [residents, setResidents] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.getResidents()
      .then(res => {
        if (!cancelled) setResidents(res.residents || []);
      })
      .catch(() => {
        if (!cancelled) setError('Не удалось загрузить список участников');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const q = search.trim().toLowerCase();
  const list = (q
    ? residents.filter(r =>
        (r.full_name || '').toLowerCase().includes(q) ||
        (r.niche || '').toLowerCase().includes(q) ||
        (r.username || '').toLowerCase().includes(q))
    : residents
  ).filter(r => r.id !== user.id);

  const pick = async (guest: User) => {
    if (savingId) return;
    setSavingId(guest.id);
    setError(null);
    try {
      await api.setBookingSecondGuest(booking.booking_id, user.id, guest.id);
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Не удалось сохранить выбор');
      setSavingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl shadow-2xl flex flex-col max-h-[85vh]">
        <div className="p-5 border-b border-[#D4AF37]/20 flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="text-sm font-black text-[#F3E5AB] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#D4AF37]" />
              <span>Кому второй билет?</span>
            </div>
            <p className="text-[11px] text-neutral-400 mt-1.5 leading-snug">
              Вы оплатили {booking.ticket_count} билета на {booking.event_date} ({booking.event_title}).
              Выберите участника — иначе место закрепится только за вами, а второй человек
              не появится в списке участников.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по имени, нише, @username"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        <div className="overflow-y-auto px-3 pb-3 space-y-1.5 min-h-0">
          {loading && (
            <div className="py-8 text-center text-xs text-neutral-500">Загрузка участников…</div>
          )}
          {!loading && error && (
            <div className="py-6 text-center text-xs text-red-400">{error}</div>
          )}
          {!loading && !error && list.length === 0 && (
            <div className="py-6 text-center text-xs text-neutral-500">Никого не найдено</div>
          )}
          {!loading && list.map(r => (
            <button
              key={r.id}
              type="button"
              onClick={() => pick(r)}
              disabled={savingId !== null}
              className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-black/40 hover:bg-[#D4AF37]/10 border border-white/5 hover:border-[#D4AF37]/40 transition-all text-left cursor-pointer disabled:opacity-50"
            >
              {r.avatar_url ? (
                <img src={r.avatar_url} alt={r.full_name} className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/40 shrink-0" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-xs text-[#F3E5AB] shrink-0">
                  {(r.full_name || 'Р').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{r.full_name}</div>
                <div className="text-[10px] text-neutral-400 truncate">
                  {r.niche || (r.username ? `@${r.username}` : 'участник клуба')}
                </div>
              </div>
              <span className="ml-auto text-[10px] font-bold text-[#D4AF37] shrink-0">
                {savingId === r.id ? '…' : 'Выбрать'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
