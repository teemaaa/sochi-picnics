import React, { useState, useEffect } from 'react';
import { User, Resident } from '../types.js';
import { api } from '../services/api.js';
import { Search, Sparkles, MessageCircle, Check, X, Bookmark, UserPlus } from 'lucide-react';

interface NetworkingViewProps {
  user: User;
}

export const NetworkingView: React.FC<NetworkingViewProps> = ({ user }) => {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [filterType, setFilterType] = useState<'smart' | 'location' | 'niche' | 'saved'>('smart');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedNiche, setSelectedNiche] = useState<string>('all');
  const [aiMatches, setAiMatches] = useState<any[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedAiMatch, setSelectedAiMatch] = useState<any | null>(null);

  const loadData = () => {
    api.getResidents({
      search: searchQuery || undefined,
      filter: filterType === 'saved' ? undefined : filterType,
      location: selectedLocation !== 'all' ? selectedLocation : undefined,
      niche: selectedNiche !== 'all' ? selectedNiche : undefined,
    }).then(resList => {
      if (filterType === 'saved') {
        setResidents(resList.filter(r => r.is_saved));
      } else {
        setResidents(resList);
      }
    });

    api.getAiMatches().then(setAiMatches);
  };

  useEffect(() => {
    loadData();
  }, [filterType, searchQuery, selectedLocation, selectedNiche, user.id]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleMatchRequest = async (resident: Resident) => {
    try {
      const res = await api.sendMatchRequest(resident.id);
      showToast(res.message || 'Запрос отправлен!');
      loadData();
    } catch (e: any) {
      showToast(e.message || 'Ошибка отправки запроса');
    }
  };

  const handleToggleSave = async (resident: Resident) => {
    try {
      const res = await api.toggleSaveContact(resident.id);
      showToast(res.message || 'Визитка обновлена');
      loadData();
    } catch (e: any) {
      showToast(e.message || 'Ошибка');
    }
  };

  const openTgChat = (username: string | null, userId: number) => {
    const url = username ? `https://t.me/${username}` : `https://t.me/PicnicsSochiBot?start=card_${userId}`;
    if (window.Telegram?.WebApp?.openTelegramLink) {
      window.Telegram.WebApp.openTelegramLink(url);
    } else {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="space-y-3.5 pb-28 animate-in fade-in duration-200">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-gold text-black font-extrabold px-4 py-2 rounded-full text-xs shadow-2xl shadow-gold/50 flex items-center gap-1.5 animate-bounce">
          <Sparkles size={14} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 px-1">
        <span className="text-sm">📅</span>
        <h1 className="text-xs font-black uppercase tracking-wider text-white">
          КАТАЛОГ РЕЗИДЕНТОВ И НЕТВОРКИНГ
        </h1>
      </div>

      {/* Filters Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 px-1 no-scrollbar">
        <button
          onClick={() => setFilterType('smart')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
            filterType === 'smart'
              ? 'gold-btn shadow-md shadow-gold/30'
              : 'bg-[#181A1E] text-zinc-300 border border-gold/30 hover:border-gold'
          }`}
        >
          <span>🤝</span>
          <span>Умный поиск ИИ</span>
        </button>

        <button
          onClick={() => {
            setFilterType('location');
            setSelectedLocation(selectedLocation === 'all' ? 'Сочи' : 'all');
          }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
            filterType === 'location'
              ? 'gold-btn shadow-md shadow-gold/30'
              : 'bg-[#181A1E] text-zinc-300 border border-gold/30 hover:border-gold'
          }`}
        >
          <span>📍</span>
          <span>По локациям (Сочи)</span>
        </button>

        <button
          onClick={() => {
            setFilterType('niche');
            setSelectedNiche(selectedNiche === 'all' ? 'IT' : 'all');
          }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
            filterType === 'niche'
              ? 'gold-btn shadow-md shadow-gold/30'
              : 'bg-[#181A1E] text-zinc-300 border border-gold/30 hover:border-gold'
          }`}
        >
          <span>👥</span>
          <span>По нишам (IT/Финансы/Маркетинг)</span>
        </button>

        <button
          onClick={() => setFilterType(filterType === 'saved' ? 'smart' : 'saved')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
            filterType === 'saved'
              ? 'gold-btn shadow-md shadow-gold/30'
              : 'bg-[#181A1E] text-zinc-300 border border-gold/30 hover:border-gold'
          }`}
        >
          <span>⭐</span>
          <span>Избранные</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative mx-1">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gold/70" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Поиск по имени или компании"
          className="w-full bg-[#181A1E] border border-gold/30 rounded-xl pl-9 pr-4 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-gold shadow-sm"
        />
      </div>

      {/* Residents List */}
      <div className="space-y-3 mx-1">
        {residents.length === 0 ? (
          <div className="text-xs text-zinc-400 py-6 text-center luxury-card">
            Резидентов по заданным критериям не найдено
          </div>
        ) : (
          residents.map(res => (
            <div
              key={res.id}
              className="luxury-card p-4 space-y-3 border border-gold/30 hover:border-gold/60 transition-all"
            >
              {/* Top row: Avatar, Name + Niche, Level Badge */}
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <div className="w-13 h-13 rounded-full border-2 border-emerald-500 p-0.5 shadow-sm shadow-emerald-500/20">
                    <img
                      src={res.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200'}
                      alt={res.full_name}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  </div>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[7px] font-black uppercase bg-[#0f2415] text-emerald-400 border border-emerald-500/50 px-1 py-0.1 rounded-full whitespace-nowrap">
                    • ONLINE
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-xs font-extrabold text-white truncate flex items-center gap-1.5">
                    <span>{res.full_name}</span>
                    <span className="text-zinc-500">|</span>
                    <span className="text-gold font-bold truncate">{res.niche}</span>
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] text-zinc-300 bg-zinc-800/80 px-2 py-0.5 rounded-md border border-zinc-700/60 font-semibold flex items-center gap-1">
                      <span>{res.level === 'Амбассадор' ? '🥇' : '🥈'}</span>
                      <span>{res.level}</span>
                    </span>
                    {res.has_car && (
                      <span className="text-[10px] text-blue-400 bg-blue-950/40 px-1.5 py-0.5 rounded-md border border-blue-500/30">
                        🚗 Авто
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Profile fields: Запросы & Помощь */}
              <div className="space-y-1 text-xs pt-1">
                {res.requests && (
                  <div className="text-zinc-300">
                    <strong className="text-zinc-400 font-semibold">Запросы:</strong>{' '}
                    <span>{res.requests}</span>
                  </div>
                )}
                {res.offers && (
                  <div className="text-zinc-300">
                    <strong className="text-zinc-400 font-semibold">Помощь:</strong>{' '}
                    <span>{res.offers}</span>
                  </div>
                )}
              </div>

              {/* 3 Action Buttons strictly matching layout from section 5 */}
              <div className="space-y-2 pt-1 border-t border-zinc-800/80">
                {/* Row 1: 2 buttons */}
                <div className="grid grid-cols-2 gap-2">
                  {/* Button 1: 🤝 Запросить встречу */}
                  <button
                    onClick={() => handleMatchRequest(res)}
                    className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      res.match_status === 'pending'
                        ? 'bg-amber-950/50 text-amber-300 border border-amber-500/50'
                        : res.match_status === 'accepted'
                        ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/50'
                        : 'bg-gold/15 text-gold border border-gold/40 hover:bg-gold/25'
                    }`}
                  >
                    <span>🤝</span>
                    <span>{res.match_status ? 'Запрос отправлен' : 'Запросить встречу'}</span>
                  </button>

                  {/* Button 2: 💬 Чат в TG */}
                  <button
                    onClick={() => openTgChat(res.username, res.id)}
                    className="py-2 bg-zinc-800/80 hover:bg-zinc-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-zinc-700"
                  >
                    <MessageCircle size={13} className="text-blue-400" />
                    <span>Чат в TG</span>
                  </button>
                </div>

                {/* Row 2 (full width): 📔 Сохранить визитку */}
                <button
                  onClick={() => handleToggleSave(res)}
                  className={`w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    res.is_saved
                      ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/50'
                      : 'bg-zinc-900/60 text-zinc-300 hover:text-white border border-zinc-800 hover:border-gold/40'
                  }`}
                >
                  <span>{res.is_saved ? '✅' : '📔'}</span>
                  <span>{res.is_saved ? 'Визитка сохранена' : 'Сохранить визитку'}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Floating Bottom Pinned Widget: 🔥 ИИ-Мэтчинг: 3 Рекомендации дня */}
      <div className="fixed bottom-16 left-3 right-3 z-30 max-w-md mx-auto">
        <div className="bg-[#121417]/95 backdrop-blur-xl border border-gold/50 rounded-2xl p-2.5 shadow-2xl shadow-black flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base">🔥</span>
            <div>
              <div className="text-[11px] font-extrabold uppercase text-gold tracking-wide">
                ИИ-Мэтчинг: 3 Рекомендации дня
              </div>
              <div className="text-[9px] text-zinc-400">
                Кликните на аватар для разбора синергии
              </div>
            </div>
          </div>

          <div className="flex -space-x-2">
            {aiMatches.slice(0, 3).map((match, i) => (
              <button
                key={i}
                onClick={() => setSelectedAiMatch(match)}
                className="relative group transition-transform hover:scale-110 active:scale-95"
              >
                <img
                  src={match.avatarUrl}
                  alt={match.fullName}
                  className="w-8 h-8 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* AI Match Details Preview Modal */}
      {selectedAiMatch && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="luxury-card p-5 max-w-sm w-full space-y-3.5 border border-gold shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={selectedAiMatch.avatarUrl}
                  alt={selectedAiMatch.fullName}
                  className="w-11 h-11 rounded-full object-cover border-2 border-emerald-500"
                />
                <div>
                  <h3 className="text-xs font-black uppercase text-white">{selectedAiMatch.fullName}</h3>
                  <div className="text-[10px] text-gold font-bold">{selectedAiMatch.niche}</div>
                </div>
              </div>
              <button onClick={() => setSelectedAiMatch(null)} className="text-zinc-400 hover:text-white p-1">
                <X size={16} />
              </button>
            </div>

            <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 space-y-1.5 text-xs">
              <div className="text-emerald-400 font-black flex items-center gap-1.5 text-xs">
                <Sparkles size={14} />
                <span>Индекс совместимости: {selectedAiMatch.score}%</span>
              </div>
              <p className="text-zinc-300 text-xs">
                {selectedAiMatch.matchReasons?.join('. ') || 'Совпадение по деловым запросам и ценностям клуба.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => {
                  api.sendMatchRequest(selectedAiMatch.userId);
                  showToast(`Запрос на встречу отправлен ${selectedAiMatch.fullName}!`);
                  setSelectedAiMatch(null);
                }}
                className="gold-btn py-2.5 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-1"
              >
                <span>🤝</span>
                <span>Встреча</span>
              </button>
              <button
                onClick={() => {
                  api.toggleSaveContact(selectedAiMatch.userId);
                  showToast(`Визитка сохранена!`);
                  setSelectedAiMatch(null);
                }}
                className="bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl text-xs font-bold border border-zinc-700"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
