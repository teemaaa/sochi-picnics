import React, { useState, useEffect } from 'react';
import { User, ClubEvent } from '../types.js';
import { api } from '../services/api.js';
import { Play, Sparkles, MapPin, Calendar, Gift, Map, Trophy, CreditCard, ChevronRight, X, UserPlus, MessageCircle, Bookmark } from 'lucide-react';

interface DashboardViewProps {
  user: User;
  onNavigateTab: (tab: 'events' | 'networking' | 'bonuses' | 'profile') => void;
  onSelectEvent: (event: ClubEvent) => void;
  onOpenMap: () => void;
  onOpenChallenges: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  onNavigateTab,
  onSelectEvent,
  onOpenMap,
  onOpenChallenges,
}) => {
  const [nearestEvent, setNearestEvent] = useState<ClubEvent | null>(null);
  const [aiMatches, setAiMatches] = useState<any[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<any | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    // Fetch events
    api.getEvents('bath').then(events => {
      if (events && events.length > 0) {
        setNearestEvent(events[0]);
      }
    });

    // Fetch AI Matches
    api.getAiMatches().then(matches => {
      setAiMatches(matches);
    });
  }, [user.id]);

  const handleAction = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3000);
  };

  return (
    <div className="space-y-4 pb-20 animate-in fade-in duration-200">
      {/* Action toast */}
      {actionNotice && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-gold/90 text-black font-bold px-4 py-2 rounded-full text-xs shadow-2xl shadow-gold/50 flex items-center gap-2 animate-bounce">
          <Sparkles size={14} />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* 1. Panoramic Mountain Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-gold/30 shadow-lg shadow-black/60 mx-1">
        <img
          src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80"
          alt="Сочи Горы и Море"
          className="w-full h-28 object-cover brightness-75 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0F12] via-transparent to-black/40 flex flex-col justify-between p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold tracking-widest text-gold bg-black/60 px-2 py-0.5 rounded-full border border-gold/40 flex items-center gap-1">
              <span>🏝</span>
              <span>ГЛАВНАЯ | ПИКНИКИ РОССИИ</span>
              <span>🏝</span>
            </span>
            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-500/40">
              СОЧИ CLUB
            </span>
          </div>
          <div>
            <div className="text-xs font-black tracking-wider text-white uppercase drop-shadow-md">
              ПИКНИКИ СОЧИ: БЛИЖАЙШЕЕ
            </div>
            <div className="text-[10px] text-zinc-300">
              Закрытые банные выезды и камерный оффлайн-нетворкинг
            </div>
          </div>
        </div>
      </div>

      {/* 2. Блок «Ближайшее событие» */}
      {nearestEvent && (
        <div className="luxury-card p-4 mx-1 relative overflow-hidden">
          {/* Subtle marble vein background effect */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-gold/5 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center gap-1 text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
            <span>📅</span>
            <span>БЛИЖАЙШЕЕ СОБЫТИЕ</span>
          </div>

          <h2 className="text-base font-extrabold text-white uppercase tracking-tight flex items-center gap-1.5 mb-2.5">
            <span>🪵</span>
            <span>{nearestEvent.title}</span>
          </h2>

          <div className="flex items-start gap-3.5 mb-3.5">
            {/* Round vibe photo preview with play button */}
            <div className="relative group shrink-0">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-gold/40 shadow-md">
                <img
                  src={nearestEvent.image_url}
                  alt={nearestEvent.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                />
              </div>
              <div className="absolute inset-0 bg-black/30 rounded-2xl flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-gold/90 text-black flex items-center justify-center shadow-lg shadow-gold/50">
                  <Play size={14} className="ml-0.5 fill-black" />
                </div>
              </div>
            </div>

            {/* Event Info */}
            <div className="space-y-1.5 flex-1">
              <div className="text-xs font-bold text-gold flex items-center gap-1">
                <Calendar size={13} />
                <span>{nearestEvent.date_time}</span>
              </div>
              <div className="text-[11px] text-zinc-300 flex items-center gap-1">
                <MapPin size={13} className="text-red-400 shrink-0" />
                <span className="truncate">{nearestEvent.location}</span>
              </div>
              <div className="text-[11px] font-extrabold text-zinc-200 tracking-wide flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-zinc-300 animate-pulse" />
                <span>{nearestEvent.badge}</span>
              </div>
            </div>
          </div>

          {/* Book button */}
          <button
            onClick={() => onSelectEvent(nearestEvent)}
            className="w-full emerald-btn py-3 rounded-xl font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
          >
            <span>ЗАБРОНИРОВАТЬ</span>
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* 3. Блок «Лучшие мэтчи (ИИ-Мэтчинг Дня)» */}
      <div className="luxury-card p-3.5 mx-1">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <span className="text-gold">🤝</span>
            <span className="text-xs font-extrabold uppercase tracking-wide text-white">
              ИИ-МЭТЧИНГ ДНЯ
            </span>
          </div>
          <button
            onClick={() => onNavigateTab('networking')}
            className="text-[10px] text-gold hover:underline font-semibold flex items-center gap-0.5"
          >
            <span>Все резиденты</span>
            <ChevronRight size={12} />
          </button>
        </div>

        {/* Horizontal Avatars */}
        <div className="flex items-center justify-around gap-2 pt-1 pb-1">
          {aiMatches.slice(0, 4).map((match, idx) => {
            const isGolden = idx === 1; // Match screenshot where second resident has glowing gold ring
            return (
              <button
                key={match.userId}
                onClick={() => setSelectedMatch(match)}
                className="flex flex-col items-center group transition-transform active:scale-95"
              >
                <div className="relative">
                  <div
                    className={`w-14 h-14 rounded-full p-[2px] transition-all ${
                      isGolden
                        ? 'bg-gradient-to-tr from-gold-dark via-gold to-gold-light shadow-md shadow-gold/40'
                        : 'border-2 border-emerald-500 shadow-sm shadow-emerald-500/30'
                    }`}
                  >
                    <img
                      src={match.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200'}
                      alt={match.fullName}
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>

                  {/* Online Badge */}
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 text-[8px] uppercase font-black bg-[#102418] text-emerald-400 border border-emerald-500/60 px-1.5 py-0.2 rounded-full whitespace-nowrap">
                    • ОНЛАЙН
                  </span>
                </div>

                <div className="mt-2 text-center max-w-[70px]">
                  <div className="text-[11px] font-bold text-white truncate">
                    {match.fullName.split(' ')[0]}
                  </div>
                  <div className="text-[9px] text-zinc-400 truncate">
                    {match.niche.split(' ')[0]}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Грид-меню быстрых разделов (2х2) */}
      <div className="grid grid-cols-2 gap-2.5 mx-1">
        {/* 1. БОНУСЫ */}
        <button
          onClick={() => onNavigateTab('bonuses')}
          className="luxury-card p-3 flex items-center gap-3 text-left hover:border-gold transition-all active:scale-98"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-gold/30 border border-gold/40 flex items-center justify-center text-gold shrink-0">
            <Gift size={20} />
          </div>
          <div>
            <div className="text-xs font-extrabold text-white uppercase tracking-tight">
              БОНУСЫ
            </div>
            <div className="text-[10px] text-gold font-semibold">
              ({user.pnc_balance} PNC)
            </div>
          </div>
        </button>

        {/* 2. КАРТА */}
        <button
          onClick={onOpenMap}
          className="luxury-card p-3 flex items-center gap-3 text-left hover:border-gold transition-all active:scale-98"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-400/30 border border-blue-400/40 flex items-center justify-center text-blue-400 shrink-0">
            <Map size={20} />
          </div>
          <div>
            <div className="text-xs font-extrabold text-white uppercase tracking-tight">
              КАРТА
            </div>
            <div className="text-[10px] text-zinc-400">
              Локации встреч
            </div>
          </div>
        </button>

        {/* 3. ВЫЗОВЫ / АЧИВКИ */}
        <button
          onClick={onOpenChallenges}
          className="luxury-card p-3 flex items-center gap-3 text-left hover:border-gold transition-all active:scale-98"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-500/20 to-amber-600/30 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <Trophy size={20} />
          </div>
          <div>
            <div className="text-xs font-extrabold text-white uppercase tracking-tight">
              ВЫЗОВЫ
            </div>
            <div className="text-[10px] text-zinc-400">
              Стрик: {user.attendance_streak} бани
            </div>
          </div>
        </button>

        {/* 4. ЛОЯЛЬНОСТЬ */}
        <button
          onClick={() => onNavigateTab('profile')}
          className="luxury-card p-3 flex items-center gap-3 text-left hover:border-gold transition-all active:scale-98"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-400/30 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
            <CreditCard size={20} />
          </div>
          <div>
            <div className="text-xs font-extrabold text-white uppercase tracking-tight">
              ЛОЯЛЬНОСТЬ
            </div>
            <div className="text-[10px] text-emerald-400 font-semibold">
              {user.level}
            </div>
          </div>
        </button>
      </div>

      {/* Match Details Quick Modal */}
      {selectedMatch && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="luxury-card p-5 max-w-sm w-full space-y-4 border border-gold/60 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={selectedMatch.avatarUrl}
                  alt={selectedMatch.fullName}
                  className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500"
                />
                <div>
                  <h3 className="text-sm font-bold text-white">{selectedMatch.fullName}</h3>
                  <div className="text-xs text-gold font-medium">{selectedMatch.niche}</div>
                </div>
              </div>
              <button onClick={() => setSelectedMatch(null)} className="text-zinc-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 space-y-1.5 text-xs">
              <div className="text-emerald-400 font-bold flex items-center gap-1">
                <Sparkles size={13} />
                <span>Совместимость: {selectedMatch.score}%</span>
              </div>
              <ul className="text-zinc-300 space-y-1 list-disc list-inside">
                {selectedMatch.matchReasons?.map((r: string, i: number) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => {
                  api.sendMatchRequest(selectedMatch.userId);
                  handleAction(`Запрос на встречу отправлен ${selectedMatch.fullName}!`);
                  setSelectedMatch(null);
                }}
                className="gold-btn py-2.5 rounded-xl text-xs uppercase font-bold flex items-center justify-center gap-1.5"
              >
                <UserPlus size={14} />
                <span>Встреча</span>
              </button>
              <button
                onClick={() => {
                  api.toggleSaveContact(selectedMatch.userId);
                  handleAction(`Визитка ${selectedMatch.fullName} сохранена!`);
                  setSelectedMatch(null);
                }}
                className="bg-zinc-800 text-white border border-zinc-700 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-gold"
              >
                <Bookmark size={14} />
                <span>Сохранить</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
