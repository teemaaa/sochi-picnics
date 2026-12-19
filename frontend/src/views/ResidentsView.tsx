import React, { useState, useEffect } from 'react';
import { User, UserFolder } from '../types';
import { api } from '../services/api';
import { openTelegramUrl } from '../utils/telegramLinks';
import { Search, Send, Flame, Sparkles, Trophy, Award, X, Mic, Folder, ChevronDown, ShieldCheck } from 'lucide-react';
import { ResidentCardModal } from '../components/ResidentCardModal';

interface ResidentsViewProps {
  currentUser?: User | null;
}

export const ResidentsView: React.FC<ResidentsViewProps> = ({ currentUser }) => {
  const [allResidents, setAllResidents] = useState<User[]>([]);
  const [residents, setResidents] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [carOnly, setCarOnly] = useState(false);
  const [podcastOnly, setPodcastOnly] = useState(false);
  const [inGameOnly, setInGameOnly] = useState(false);
  const [ambassadorOnly, setAmbassadorOnly] = useState(false);
  const [grillOnly, setGrillOnly] = useState(false);
  const [hostOnly, setHostOnly] = useState(false);
  const [organizerOnly, setOrganizerOnly] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<number | undefined>(undefined);
  const [folders, setFolders] = useState<UserFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedResident, setSelectedResident] = useState<User | null>(null);
  const [expandedProfileIds, setExpandedProfileIds] = useState<Set<number>>(new Set());
  const [visibleCount, setVisibleCount] = useState<number>(10);

  const isAdminOrMod = currentUser && (currentUser.role === 'admin' || currentUser.role === 'moderator');

  const toggleExpand = (id: number) => {
    setExpandedProfileIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Load user folders for CRM filtering (Admin/Moderator only)
  useEffect(() => {
    if (currentUser && isAdminOrMod) {
      api.getFolders(currentUser.id)
        .then(res => setFolders(res.folders || []))
        .catch(err => console.error('Failed to load folders:', err));
    }
  }, [currentUser, isAdminOrMod]);

  // Initial load of all verified residents
  const loadAll = async () => {
    try {
      setLoading(true);
      const res = await api.getResidents();
      if (res.residents) {
        const clean = res.residents.filter(
          (r: User) => Boolean(r.requests?.trim() && r.offers?.trim() && r.full_name !== 'Администратор')
        );
        setAllResidents(clean);
        setResidents(clean);
      }
    } catch (err) {
      console.error('Failed to load residents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Filter changes
  useEffect(() => {
    if (selectedFolderId !== undefined) {
      setLoading(true);
      api.getResidents(search, carOnly, podcastOnly, selectedFolderId)
        .then(res => {
          if (res.residents) {
            let list = res.residents.filter(
              (r: User) => Boolean(r.requests?.trim() && r.offers?.trim() && r.full_name !== 'Администратор')
            );
            // Фильтры чипов обязаны работать и внутри папки (сервер про "в игре" не знает)
            if (inGameOnly) {
              list = list.filter(r => Boolean(r.in_discipline_game));
            }
            if (ambassadorOnly) {
              list = list.filter(r => Boolean(r.ready_to_ambassador));
            }
            if (grillOnly) { list = list.filter(r => Boolean(r.ready_to_grill)); }
            if (hostOnly) { list = list.filter(r => Boolean(r.ready_to_host)); }
            if (organizerOnly) { list = list.filter(r => Boolean(r.can_organize)); }
            setResidents(list);
            setVisibleCount(10);
          }
        })
        .catch(err => console.error(err))
        .finally(() => setLoading(false));
      return;
    }

    let list = allResidents;
    if (carOnly) {
      list = list.filter(r => r.has_car || r.car_status === 'driver');
    }
    if (podcastOnly) {
      list = list.filter(r => r.ready_for_podcast);
    }
    if (inGameOnly) {
      list = list.filter(r => Boolean(r.in_discipline_game));
    }
    if (ambassadorOnly) {
      list = list.filter(r => Boolean(r.ready_to_ambassador));
    }
    if (grillOnly) { list = list.filter(r => Boolean(r.ready_to_grill)); }
    if (hostOnly) { list = list.filter(r => Boolean(r.ready_to_host)); }
    if (organizerOnly) { list = list.filter(r => Boolean(r.can_organize)); }
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(r =>
        (r.full_name || '').toLowerCase().includes(q) ||
        (r.niche || '').toLowerCase().includes(q) ||
        (r.requests || '').toLowerCase().includes(q) ||
        (r.offers || '').toLowerCase().includes(q) ||
        (r.car_details || '').toLowerCase().includes(q) ||
        (r.contact || '').toLowerCase().includes(q) ||
        (r.username || '').toLowerCase().includes(q)
      );
    }
    setResidents(list);
    setVisibleCount(10);
  }, [search, carOnly, podcastOnly, inGameOnly, ambassadorOnly, grillOnly, hostOnly, organizerOnly, selectedFolderId, allResidents]);

  const handleOpenGame = () => {
    const gameUrl = 'https://t.me/marafon_bogdiscipliny';
    openTelegramUrl(gameUrl);
  };

  const totalCount = allResidents.length;
  const carCount = allResidents.filter(r => r.has_car || r.car_status === 'driver').length;
  const podcastCount = allResidents.filter(r => r.ready_for_podcast).length;
  const inGameCount = allResidents.filter(r => Boolean(r.in_discipline_game)).length;
  const ambassadorCount = allResidents.filter(r => Boolean(r.ready_to_ambassador)).length;
  const grillCount = allResidents.filter(r => Boolean(r.ready_to_grill)).length;
  const hostCount = allResidents.filter(r => Boolean(r.ready_to_host)).length;
  const organizerCount = allResidents.filter(r => Boolean(r.can_organize)).length;

  return (
    <div className="p-4 space-y-4 pb-24 animate-fade-in">
      {/* ======================================================== */}
      {/* 1. CYBER-LUXURY HERO GAME CARD (НАД ЗАГОЛОВКОМ)           */}
      {/* ======================================================== */}
      <div 
        onClick={handleOpenGame}
        className="relative overflow-hidden rounded-3xl p-5 cursor-pointer transition-all duration-300 hover:scale-[1.01] active:scale-[0.99] shadow-2xl space-y-4 text-white"
        style={{
          background: 'linear-gradient(135deg, #0B132B 0%, #1C2541 50%, #0F172A 100%)',
          border: '1px solid rgba(56, 189, 248, 0.5)',
          boxShadow: '0 12px 30px -8px rgba(56, 189, 248, 0.3), inset 0 1px 2px rgba(255, 255, 255, 0.15)'
        }}
      >
        {/* Ambient glows */}
        <div 
          className="absolute -top-12 -right-12 w-48 h-48 rounded-full pointer-events-none blur-3xl opacity-70"
          style={{ background: 'radial-gradient(circle, rgba(56, 189, 248, 0.35) 0%, transparent 70%)' }}
        />
        <div 
          className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full pointer-events-none blur-3xl opacity-60"
          style={{ background: 'radial-gradient(circle, rgba(212, 175, 55, 0.25) 0%, transparent 70%)' }}
        />

        <div className="relative z-10 space-y-3.5">
          <div className="flex items-center">
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-sky-500/20 to-amber-500/20 border border-sky-400/40 text-sky-200 shadow-sm flex items-center gap-1.5">
              <span>⚡</span>
              <span>ЭКОСИСТЕМА • ГЕЙМИФИКАЦИЯ ЖИЗНИ</span>
            </span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed font-normal">
            Преврати свои цели, спорт и привычки в увлекательную RPG-игру. Выполняй ежедневные вызовы, копи энергию, открывай артефакты и расти вместе с сильным окружением резидентов клуба!
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
            <div className="p-2 rounded-xl bg-black/40 border border-sky-400/20 text-center flex flex-col items-center justify-center">
              <span className="text-base mb-0.5">🔥</span>
              <span className="font-bold text-white text-[10px] leading-tight">Ежедневные челленджи</span>
            </div>
            <div className="p-2 rounded-xl bg-black/40 border border-sky-400/20 text-center flex flex-col items-center justify-center">
              <span className="text-base mb-0.5">🏆</span>
              <span className="font-bold text-white text-[10px] leading-tight">Рейтинг и уровни</span>
            </div>
            <div className="p-2 rounded-xl bg-black/40 border border-[#D4AF37]/30 text-center flex flex-col items-center justify-center">
              <span className="text-base mb-0.5">💎</span>
              <span className="font-bold text-amber-200 text-[10px] leading-tight">Дисциплина без выгорания</span>
            </div>
          </div>

          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenGame();
              }}
              className="mx-auto w-fit px-6 py-2 text-xs font-bold rounded-lg text-white uppercase tracking-wider shadow-lg shadow-sky-500/25 flex items-center justify-center transition-all hover:brightness-110 active:scale-[0.99] cursor-pointer whitespace-nowrap"
              style={{
                background: 'linear-gradient(135deg, #0088FF 0%, #0055FF 50%, #D4AF37 100%)',
                border: '1px solid rgba(255, 255, 255, 0.25)'
              }}
            >
              <span>МАРАФОН БОГ ДИСЦИПЛИНЫ</span>
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. ЗАГОЛОВОК СТРАНИЦЫ (СТРОГО ПОД БАННЕРОМ)              */}
      {/* ======================================================== */}
      <div className="pt-1">
        <h1 className="text-xl font-extrabold text-white tracking-wide flex items-center gap-2">
          <span>👥 Все участники клуба</span>
        </h1>
        <p className="text-xs text-neutral-400 mt-1">
          Сообщество предпринимателей и активных людей Сочи
        </p>
      </div>

      {/* Smart Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Поиск по имени, нише, запросу, авто..."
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

      {/* Quick Filter Chips (All, Car, Podcast, Folders) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => {
            setCarOnly(false);
            setPodcastOnly(false);
            setInGameOnly(false);
            setAmbassadorOnly(false);
            setGrillOnly(false);
            setHostOnly(false);
            setOrganizerOnly(false);
            setSelectedFolderId(undefined);
          }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            !carOnly && !podcastOnly && !inGameOnly && selectedFolderId === undefined
              ? 'bg-[#D4AF37] text-black shadow-md shadow-[#D4AF37]/20 font-black'
              : 'bg-[#181B20] text-neutral-400 border border-white/10 hover:text-white'
          }`}
        >
          Все ({totalCount})
        </button>

        <button
          onClick={() => setCarOnly(!carOnly)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            carOnly
              ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20 font-black'
              : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-emerald-500/50 hover:text-white'
          }`}
        >
          <span>🚗 На авто ({carCount})</span>
        </button>

        {/* Task #99 Part 1: Podcast Filter Chip */}
        <button
          onClick={() => setPodcastOnly(!podcastOnly)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            podcastOnly
              ? 'bg-purple-500 text-black shadow-md shadow-purple-500/20 font-black'
              : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-purple-500/50 hover:text-white'
          }`}
        >
          <Mic className="w-3.5 h-3.5 text-purple-400" />
          <span>Подкаст ({podcastCount})</span>
        </button>

        {/* Task 166: In Game Filter Chip */}
        <button
          onClick={() => setInGameOnly(!inGameOnly)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            inGameOnly
              ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20 font-black'
              : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-blue-500/50 hover:text-white'
          }`}
        >
          <span>⚡ В игре ({inGameCount})</span>
        </button>

        {/* Ambassador Filter Chip */}
        <button
          onClick={() => setAmbassadorOnly(!ambassadorOnly)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            ambassadorOnly
              ? 'bg-[#D4AF37] text-black shadow-md font-black'
              : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-[#D4AF37]/50 hover:text-white'
          }`}
        >
          <span>🎤 Амбассадоры ({ambassadorCount})</span>
        </button>

        {/* Role Filter Chips: шашлык / хозяюшка / администраторы */}
        <button
          onClick={() => setGrillOnly(!grillOnly)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            grillOnly ? 'bg-[#D4AF37] text-black shadow-md font-black' : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-[#D4AF37]/50 hover:text-white'
          }`}
        >
          <span>🍢 Шашлык ({grillCount})</span>
        </button>
        <button
          onClick={() => setHostOnly(!hostOnly)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            hostOnly ? 'bg-[#D4AF37] text-black shadow-md font-black' : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-[#D4AF37]/50 hover:text-white'
          }`}
        >
          <span>🧺 Хозяюшки ({hostCount})</span>
        </button>
        <button
          onClick={() => setOrganizerOnly(!organizerOnly)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            organizerOnly ? 'bg-[#D4AF37] text-black shadow-md font-black' : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-[#D4AF37]/50 hover:text-white'
          }`}
        >
          <span>📣 Администраторы ({organizerCount})</span>
        </button>

        {/* Папки-фильтры (в т.ч. «Оплатили») убраны из списка участников —
            CRM-папки доступны во вкладке администратора */}
      </div>

      {/* Stats counter: Показано <отфильтровано> из <всего> and Task 166: В ИГРЕ рядом */}
      <div className="flex items-center justify-between text-xs text-neutral-400 px-1 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span>
            Показано: <b className="text-white">{Math.min(visibleCount, residents.length)}</b> из <b className="text-white">{residents.length}</b>
            {residents.length !== totalCount && <span className="text-neutral-500 font-normal"> (всего {totalCount})</span>}
          </span>
        </div>
        {(search || carOnly || podcastOnly || inGameOnly || selectedFolderId !== undefined) && (
          <span className="text-[#D4AF37]">Фильтр активен</span>
        )}
      </div>

      {/* Residents List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-7 h-7 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : residents.length > 0 ? (
        <>
          <div className="space-y-3">
            {residents.slice(0, visibleCount).map(res => {
            const cleanTg = (res.username || res.contact || '').replace('@', '').trim();
            const hasTelegram = cleanTg && !cleanTg.startsWith('+');
            const isExpanded = expandedProfileIds.has(res.id);
            const hasLongText =
              (res.requests?.length || 0) > 80 ||
              (res.offers?.length || 0) > 80 ||
              Boolean(res.requests?.includes('\n')) ||
              Boolean(res.offers?.includes('\n'));

            return (
              <div
                key={res.id}
                onClick={() => setSelectedResident(res)}
                className="p-4 rounded-2xl bg-gradient-to-b from-[#181B20] to-[#121417] border border-white/10 hover:border-[#D4AF37]/50 transition-all shadow-lg space-y-3 cursor-pointer"
              >
                {/* Top: Avatar, Name, Statuses, Badges */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {res.avatar_url && !res.avatar_url.includes('unsplash') ? (
                      <img
                        src={res.avatar_url}
                        alt={res.full_name}
                        className="w-12 h-12 rounded-full object-cover border-2 border-[#D4AF37]/40 shrink-0 shadow-md"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#14161A] via-[#1F232B] to-[#2A2E39] border-2 border-[#D4AF37]/60 flex items-center justify-center font-black text-base text-[#F3E5AB] shadow-md shrink-0">
                        {res.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-bold text-white truncate">
                          {res.full_name}
                        </h3>

                        {/* Role Badges */}
                        {res.role === 'admin' && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-[#D4AF37] text-black">
                            ADMIN
                          </span>
                        )}
                        {res.role === 'moderator' && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-sky-500 text-white flex items-center gap-0.5">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            МОДЕР
                          </span>
                        )}

                        {/* Status Badges: Network Master, Status 3, Status 2, Status 1 */}
                        {Boolean(res.status_network_master) ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-purple-500 text-white flex items-center gap-1 shadow-sm">
                            <span>👑</span>
                            МАСТЕР СЕТИ
                          </span>
                        ) : null}
                        {Boolean(res.status_3) ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#D4AF37] text-black flex items-center gap-1 shadow-sm">
                            <Trophy className="w-2.5 h-2.5 fill-black" />
                            Партнёр клуба
                          </span>
                        ) : null}
                        {Boolean(res.status_2) ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-500 text-black flex items-center gap-1 shadow-sm">
                            <Flame className="w-2.5 h-2.5 fill-black" />
                            Амбассадор
                          </span>
                        ) : null}
                        {Boolean(res.status_1) ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-500 text-black flex items-center gap-1 shadow-sm">
                            <Award className="w-2.5 h-2.5 fill-black" />
                            Завсегдатай
                          </span>
                        ) : null}

                        {/* Point 78: Discipline Game Badge */}
                        {Boolean(res.in_discipline_game) ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-500/20 text-blue-400 border border-blue-500/40 flex items-center gap-1 shadow-sm">
                            ⚡ В игре: Марафон Бог Дисциплины
                          </span>
                        ) : null}

                        {/* Task #99 Part 1: Podcast interview badge */}
                        {Boolean(res.ready_for_podcast) ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1 shadow-sm">
                            <Mic className="w-2.5 h-2.5" />
                            <span>Подкаст</span>
                          </span>
                        ) : null}

                        {/* Point 76: Car Badge */}
                        {Boolean(res.has_car || res.car_status === 'driver') ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-1 shadow-sm">
                            🚗 На авто{res.car_details ? `: ${res.car_details}` : ''}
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
                      onClick={(e) => e.stopPropagation()}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 shadow-md hover:opacity-95 active:scale-95 transition-all"
                    >
                      <Send className="w-3 h-3 fill-white" />
                      <span>Написать</span>
                    </a>
                  )}
                </div>

                {/* Questionnaires info: Requests & Offers with Collapsible Text */}
                <div className="space-y-1.5 text-xs pt-1">
                  {res.requests && (
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                      <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider block mb-0.5">
                        🔍 Ищу / Запрос:
                      </span>
                      <p className={`text-neutral-300 leading-snug break-words ${isExpanded ? '' : 'line-clamp-2'}`}>
                        {res.requests}
                      </p>
                    </div>
                  )}

                  {res.offers && (
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block mb-0.5">
                        🤝 Чем полезен:
                      </span>
                      <p className={`text-neutral-300 leading-snug break-words ${isExpanded ? '' : 'line-clamp-2'}`}>
                        {res.offers}
                      </p>
                    </div>
                  )}

                  {/* Toggle expand/collapse button for long texts */}
                  {hasLongText && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpand(res.id);
                      }}
                      className="w-full py-1.5 mt-1 rounded-xl bg-white/5 hover:bg-white/10 text-[#D4AF37] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors border border-white/5 cursor-pointer active:scale-[0.99]"
                    >
                      <span>{isExpanded ? 'Свернуть анкету' : 'Развернуть полностью'}</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-[#D4AF37] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination buttons: Show +10 or Expand All */}
        {residents.length > visibleCount && (
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount(prev => prev + 10)}
              className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#D4AF37]/25 via-[#D4AF37]/15 to-[#D4AF37]/25 hover:bg-[#D4AF37]/30 text-[#F3E5AB] border border-[#D4AF37]/50 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg active:scale-[0.99]"
            >
              <span>👇 Показать ещё (+10)</span>
              <span className="text-[10px] text-amber-300/80 font-normal">
                (осталось {residents.length - visibleCount})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(residents.length)}
              className="py-3 px-4 rounded-2xl bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white border border-white/10 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.99]"
            >
              <span>Развернуть весь список ({residents.length})</span>
            </button>
          </div>
        )}

        {/* Collapse button when expanded beyond 10 */}
        {visibleCount >= residents.length && residents.length > 10 && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => {
                setVisibleCount(10);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="py-2 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white text-xs font-medium cursor-pointer"
            >
              ↑ Свернуть до первых 10
            </button>
          </div>
        )}
      </>
      ) : (
        <div className="p-8 text-center rounded-2xl bg-[#181B20]/40 border border-dashed border-white/10 text-neutral-400 text-xs space-y-2">
          <p>По вашему запросу ничего не найдено.</p>
          {(search || carOnly || podcastOnly || selectedFolderId !== undefined) && (
            <button
              onClick={() => {
                setSearch('');
                setCarOnly(false);
                setPodcastOnly(false);
                setInGameOnly(false);
                setAmbassadorOnly(false);
                setSelectedFolderId(undefined);
              }}
              className="text-xs text-[#D4AF37] underline cursor-pointer"
            >
              Сбросить фильтры
            </button>
          )}
        </div>
      )}

      {selectedResident && (
        <ResidentCardModal
          resident={selectedResident}
          currentUser={currentUser}
          onClose={() => setSelectedResident(null)}
        />
      )}
    </div>
  );
};
