import React, { useState, useEffect } from 'react';
import { User, Resident } from '../types.js';
import { api } from '../services/api.js';
import { Search, Sparkles, MessageCircle, UserPlus, Bookmark, Check, MapPin, Briefcase } from 'lucide-react';

interface NetworkingViewProps {
  user: User;
}

export const NetworkingView: React.FC<NetworkingViewProps> = ({ user }) => {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [filterType, setFilterType] = useState<'smart' | 'location' | 'niche'>('smart');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedNiche, setSelectedNiche] = useState<string>('all');
  const [aiMatches, setAiMatches] = useState<any[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadData = () => {
    api.getResidents({
      search: searchQuery || undefined,
      filter: filterType,
      location: selectedLocation !== 'all' ? selectedLocation : undefined,
      niche: selectedNiche !== 'all' ? selectedNiche : undefined,
    }).then(setResidents);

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

  return (
    <div className="space-y-3.5 pb-24 animate-in fade-in duration-200">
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
        {residents.map(res => (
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

            {/* 3 Action Buttons matching screenshot 5 */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-zinc-800/80">
              {/* Button 1: Запросить встречу */}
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

              {/* Button 2: Чат в TG */}
              <a
                href={res.username ? `https://t.me/${res.username}` : `https://t.me/PicnicsSochiBot?start=user_${res.id}`}
                target="_blank"
                rel="noreferrer"
                className="py-2 bg-zinc-800/80 hover:bg-zinc-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-zinc-700"
              >
                <MessageCircle size={13} className="text-blue-400" />
                <span>Чат в TG</span>
              </a>
            </div>

            {/* Button 3: Сохранить визитку */}
            <button
              onClick={() => handleToggleSave(res)}
              className={`w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                res.is_saved
                  ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-500/50'
                  : 'bg-zinc-900/60 text-zinc-300 hover:text-white border border-zinc-800 hover:border-gold/40'
              }`}
            >
              <span>📇</span>
              <span>{res.is_saved ? 'Визитка сохранена' : 'Сохранить визитку'}</span>
            </button>
          </div>
        ))}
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
                Максимальный синергетический эффект
              </div>
            </div>
          </div>

          <div className="flex -space-x-2">
            {aiMatches.slice(0, 3).map((match, i) => (
              <img
                key={i}
                src={match.avatarUrl}
                alt={match.fullName}
                className="w-7 h-7 rounded-full object-cover border-2 border-emerald-500"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
