import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { Search, Send, Flame, Sparkles, Trophy, Award, MessageCircle, X } from 'lucide-react';
import { ResidentCardModal } from '../components/ResidentCardModal';

export const ResidentsView: React.FC = () => {
  const [residents, setResidents] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedResident, setSelectedResident] = useState<User | null>(null);

  const loadResidents = async (query?: string) => {
    try {
      setLoading(true);
      const res = await api.getResidents(query);
      if (res.residents) {
        setResidents(res.residents);
      }
    } catch (err) {
      console.error('Failed to load residents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadResidents(search);
    }, 250);
    return () => clearTimeout(timeout);
  }, [search]);

  return (
    <div className="p-4 space-y-4 pb-24 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-extrabold text-white tracking-wide flex items-center gap-2">
          <span>👥 Все участники клуба</span>
        </h1>
        <p className="text-xs text-neutral-400 mt-1">
          Единая база резидентов «Пикники Сочи». Находите партнеров, соинвесторов и единомышленников.
        </p>
      </div>

      {/* 7. Smart Real-time Search Across 5 Fields */}
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Поиск по имени, нише, запросу или предложению..."
          className="w-full bg-[#181B20] text-sm text-white pl-10 pr-9 py-3 rounded-2xl border border-white/10 focus:border-[#D4AF37] focus:outline-none transition-colors shadow-inner"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Stats counter */}
      <div className="flex items-center justify-between text-xs text-neutral-400 px-1">
        <span>Найдено участников: <b className="text-white">{residents.length}</b></span>
        {search && <span className="text-[#D4AF37]">Фильтр активен</span>}
      </div>

      {/* Residents List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-7 h-7 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : residents.length > 0 ? (
        <div className="space-y-3">
          {residents.map(res => {
            const cleanTg = (res.username || res.contact || '').replace('@', '').trim();
            const hasTelegram = cleanTg && !cleanTg.startsWith('+');

            return (
              <div
                key={res.id}
                onClick={() => setSelectedResident(res)}
                className="p-4 rounded-2xl bg-gradient-to-b from-[#181B20] to-[#121417] border border-white/10 hover:border-[#D4AF37]/50 transition-all shadow-lg space-y-3 cursor-pointer"
              >
                {/* Top: Avatar, Name, Statuses */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={res.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'}
                      alt={res.full_name}
                      className="w-12 h-12 rounded-full object-cover border-2 border-[#D4AF37]/40 shrink-0 shadow-md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-bold text-white truncate">
                          {res.full_name}
                        </h3>

                        {/* Status Badges 1-2-3 */}
                        {res.status_3 ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#D4AF37] text-black flex items-center gap-1 shadow-sm">
                            <Trophy className="w-2.5 h-2.5 fill-black" />
                            СТАТУС-3
                          </span>
                        ) : null}
                        {res.status_2 ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-500 text-black flex items-center gap-1 shadow-sm">
                            <Flame className="w-2.5 h-2.5 fill-black" />
                            СТАТУС-2
                          </span>
                        ) : null}
                        {res.status_1 ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-500 text-black flex items-center gap-1 shadow-sm">
                            <Award className="w-2.5 h-2.5 fill-black" />
                            СТАТУС-1
                          </span>
                        ) : null}
                      </div>

                      <p className="text-xs font-medium text-[#F3E5AB]/90 mt-0.5 truncate">
                        {res.niche || 'Резидент клуба'}
                      </p>
                    </div>
                  </div>

                  {/* Telegram Direct Action Button */}
                  {hasTelegram && (
                    <a
                      href={`https://t.me/${cleanTg}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 shadow-md hover:opacity-95 active:scale-95 transition-all"
                    >
                      <Send className="w-3 h-3 fill-white" />
                      <span>Написать</span>
                    </a>
                  )}
                </div>

                {/* Questionnaires info: Requests & Offers */}
                <div className="space-y-1.5 text-xs pt-1">
                  {res.requests && (
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                      <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider block mb-0.5">
                        🔍 Ищу / Запрос:
                      </span>
                      <p className="text-neutral-300 leading-snug">
                        {res.requests}
                      </p>
                    </div>
                  )}

                  {res.offers && (
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block mb-0.5">
                        🤝 Чем полезен:
                      </span>
                      <p className="text-neutral-300 leading-snug">
                        {res.offers}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-8 text-center rounded-2xl bg-[#181B20]/40 border border-dashed border-white/10 text-neutral-400 text-xs space-y-2">
          <p>По вашему запросу ничего не найдено.</p>
          <button
            onClick={() => setSearch('')}
            className="text-xs text-[#D4AF37] underline cursor-pointer"
          >
            Сбросить поиск
          </button>
        </div>
      )}

      {selectedResident && (
        <ResidentCardModal
          resident={selectedResident}
          onClose={() => setSelectedResident(null)}
        />
      )}
    </div>
  );
};
