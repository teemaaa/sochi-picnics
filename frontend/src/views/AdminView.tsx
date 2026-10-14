import React, { useState, useEffect } from 'react';
import { User } from '../types.js';
import { api } from '../services/api.js';
import { 
  BarChart3, Calendar, Users, Network, TrendingUp, 
  Plus, Check, X, ShieldAlert, Award, Flame, Search, ChevronRight, Utensils, Car
} from 'lucide-react';

interface AdminViewProps {
  user: User;
  onClose: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ user, onClose }) => {
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'events' | 'crm' | 'networking'>('overview');

  // Overview state
  const [overview, setOverview] = useState<any | null>(null);

  // Events state
  const [eventsStats, setEventsStats] = useState<any | null>(null);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [selectedEventSummary, setSelectedEventSummary] = useState<any | null>(null);
  const [newEvent, setNewEvent] = useState({
    title: '',
    category: 'bath',
    categoryName: 'Банные пикники',
    dateTime: '28 МАР | 18:00',
    location: 'Сочи, Красная Поляна',
    description: 'Новый клубный выезд с парением и нетворкингом',
    speaker: 'Алексей П.',
    imageUrl: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=80',
    stdPriceRub: 7500,
    stdPricePnc: 7500,
    stdSeatsTotal: 10,
    vipPriceRub: 15000,
    vipPricePnc: 15000,
    vipSeatsTotal: 4,
  });

  // CRM state
  const [crmData, setCrmData] = useState<any | null>(null);
  const [crmSearch, setCrmSearch] = useState('');
  const [crmFilter, setCrmFilter] = useState<'all' | 'vip'>('all');

  // Networking state
  const [networkingStats, setNetworkingStats] = useState<any | null>(null);

  // Broadcast state
  const [showBroadcastModal, setShowBroadcastModal] = useState<boolean>(false);
  const [broadcastText, setBroadcastText] = useState<string>('Уважаемые резиденты! Напоминаем, что в этот четверг состоится Банный пикник в Красной Поляне. Ждем всех!');
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | 'event'>('all');
  const [sendingBroadcast, setSendingBroadcast] = useState<boolean>(false);

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    setSendingBroadcast(true);
    try {
      const eventId = broadcastTarget === 'event' && eventsStats?.events?.[0]?.id ? eventsStats.events[0].id : undefined;
      const res = await api.sendAdminBroadcast(broadcastText, eventId);
      alert(res.message);
      setShowBroadcastModal(false);
    } catch (err: any) {
      alert(err.message || 'Ошибка рассылки');
    } finally {
      setSendingBroadcast(false);
    }
  };

  useEffect(() => {
    loadTabData();
  }, [activeSubTab]);

  const loadTabData = () => {
    if (activeSubTab === 'overview') {
      api.getAdminOverview().then(setOverview).catch(console.error);
    } else if (activeSubTab === 'events') {
      api.getAdminEventsStats().then(setEventsStats).catch(console.error);
    } else if (activeSubTab === 'crm') {
      api.getAdminResidents({ search: crmSearch, filter: crmFilter }).then(setCrmData).catch(console.error);
    } else if (activeSubTab === 'networking') {
      api.getAdminNetworkingStats().then(setNetworkingStats).catch(console.error);
    }
  };

  const handleAdjustPnc = async (targetUserId: number, amount: number) => {
    const reason = amount > 0 ? `+${amount} (Бонус от клуба)` : `${amount} (Списание)`;
    await api.adjustAdminPnc(targetUserId, amount, reason);
    loadTabData();
  };

  const handleToggleVip = async (targetUserId: number) => {
    await api.toggleAdminVip(targetUserId);
    loadTabData();
  };

  const handleMarkAttendance = async (targetUserId: number) => {
    const res = await api.markAttendance(targetUserId);
    alert(res.message);
    loadTabData();
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createAdminEvent(newEvent);
    setShowCreateModal(false);
    alert('Событие успешно создано!');
    loadTabData();
  };

  const openEventSummary = async (eventId: number) => {
    const summary = await api.getAdminEventSummary(eventId);
    setSelectedEventSummary(summary);
  };

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-200">
      {/* Admin Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-gold flex items-center justify-center text-black font-extrabold text-xs">
            ⚙️
          </div>
          <div>
            <h1 className="text-xs font-black uppercase tracking-wider text-white">
              ПАНЕЛЬ АДМИНИСТРАТОРА
            </h1>
            <div className="text-[10px] text-gold font-semibold">
              Управление клубом «Пикники Сочи»
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowBroadcastModal(true)}
            className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase bg-emerald-950/80 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-900 transition-colors flex items-center gap-1 shadow-sm"
          >
            <span>✉️</span>
            <span>Рассылка</span>
          </button>
          <button
            onClick={onClose}
            className="text-xs text-zinc-400 hover:text-white p-1 rounded-lg bg-zinc-800"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Admin Subtabs (4 tabs from task description) */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-[#121417] rounded-xl border border-zinc-800 mx-1">
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`py-2 rounded-lg text-[10px] font-bold uppercase transition-all flex flex-col items-center gap-1 ${
            activeSubTab === 'overview'
              ? 'bg-gold text-black shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <TrendingUp size={13} />
          <span>Обзор</span>
        </button>

        <button
          onClick={() => setActiveSubTab('events')}
          className={`py-2 rounded-lg text-[10px] font-bold uppercase transition-all flex flex-col items-center gap-1 ${
            activeSubTab === 'events'
              ? 'bg-gold text-black shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Calendar size={13} />
          <span>События</span>
        </button>

        <button
          onClick={() => setActiveSubTab('crm')}
          className={`py-2 rounded-lg text-[10px] font-bold uppercase transition-all flex flex-col items-center gap-1 ${
            activeSubTab === 'crm'
              ? 'bg-gold text-black shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Users size={13} />
          <span>CRM</span>
        </button>

        <button
          onClick={() => setActiveSubTab('networking')}
          className={`py-2 rounded-lg text-[10px] font-bold uppercase transition-all flex flex-col items-center gap-1 ${
            activeSubTab === 'networking'
              ? 'bg-gold text-black shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Network size={13} />
          <span>Мэтчи</span>
        </button>
      </div>

      {/* TAB 1: ОБЗОР / АНАЛИТИКА */}
      {activeSubTab === 'overview' && overview && (
        <div className="space-y-3.5 mx-1 animate-in fade-in duration-150">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="luxury-card p-3 space-y-1">
              <span className="text-[10px] uppercase font-bold text-zinc-400">Выручка (Месяц)</span>
              <div className="text-base font-black text-white">
                {Number(overview.revenueMonth).toLocaleString()} ₽
              </div>
              <span className="text-[10px] text-emerald-400 font-bold">
                {overview.revenueGrowthPct} к прошлому
              </span>
            </div>

            <div className="luxury-card p-3 space-y-1">
              <span className="text-[10px] uppercase font-bold text-zinc-400">Билетов продано</span>
              <div className="text-base font-black text-gold">
                {overview.ticketsSold} шт.
              </div>
              <span className="text-[10px] text-emerald-400 font-bold">
                {overview.ticketsGrowthPct} заполняемость
              </span>
            </div>

            <div className="luxury-card p-3 space-y-1">
              <span className="text-[10px] uppercase font-bold text-zinc-400">VIP Клиенты</span>
              <div className="text-base font-black text-white">
                {overview.vipClients} резидентов
              </div>
              <span className="text-[10px] text-gold font-bold">Статус подтвержден</span>
            </div>

            <div className="luxury-card p-3 space-y-1">
              <span className="text-[10px] uppercase font-bold text-zinc-400">Всего в комьюнити</span>
              <div className="text-base font-black text-white">
                {overview.totalResidents} чел.
              </div>
              <span className="text-[10px] text-emerald-400 font-bold">Активный нетворкинг</span>
            </div>
          </div>

          {/* Sales Dynamics Chart */}
          <div className="luxury-card p-4 space-y-3">
            <div className="text-xs font-black uppercase text-gold tracking-wide">
              ДИНАМИКА ПРОДАЖ ПО ДНЯМ НЕДЕЛИ
            </div>

            <div className="flex items-end justify-between h-32 pt-4 px-2">
              {overview.salesDynamics?.map((item: any) => (
                <div key={item.day} className="flex flex-col items-center gap-1.5 flex-1">
                  <span className="text-[8px] text-zinc-400">{item.occupancy}%</span>
                  <div className="w-6 bg-zinc-800 rounded-t-md h-24 flex items-end p-0.5">
                    <div
                      className="w-full bg-gradient-to-t from-gold-dark via-gold to-gold-light rounded-t-sm transition-all"
                      style={{ height: `${item.occupancy}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-bold text-zinc-300">{item.day}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top-5 Events */}
          <div className="luxury-card p-4 space-y-2.5">
            <div className="text-xs font-black uppercase text-white tracking-wide">
              ТОП-5 СОБЫТИЙ КЛУБА
            </div>
            <div className="space-y-1.5">
              {overview.topEvents?.map((ev: any, idx: number) => (
                <div
                  key={ev.id}
                  className="p-2.5 rounded-xl bg-[#121417] border border-zinc-800 flex items-center justify-between text-xs"
                >
                  <div className="truncate flex items-center gap-2">
                    <span className="text-gold font-bold">#{idx + 1}</span>
                    <span className="text-white font-medium truncate">{ev.title}</span>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                    {ev.sold} / {ev.total} мест
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: УПРАВЛЕНИЕ СОБЫТИЯМИ */}
      {activeSubTab === 'events' && eventsStats && (
        <div className="space-y-3.5 mx-1 animate-in fade-in duration-150">
          {/* Capacity Gauge */}
          <div className="luxury-card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase text-gold">ВМЕСТИМОСТЬ МЕРОПРИЯТИЙ</span>
              <span className="text-xs font-black text-white">{eventsStats.capacity?.ratioText}</span>
            </div>
            <div className="w-full bg-zinc-800 h-3 rounded-full overflow-hidden p-0.5 border border-gold/30">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-gold"
                style={{
                  width: `${Math.round((eventsStats.capacity?.takenSeats / eventsStats.capacity?.totalSeats) * 100)}%`
                }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-zinc-400">
              <span>Занято: {eventsStats.capacity?.takenSeats}</span>
              <span>Свободно: {eventsStats.capacity?.freeSeats} мест</span>
            </div>
          </div>

          {/* Create Button */}
          <button
            onClick={() => setShowCreateModal(true)}
            className="w-full gold-btn py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2"
          >
            <Plus size={16} />
            <span>+ НОВОЕ СОБЫТИЕ</span>
          </button>

          {/* Active events list */}
          <div className="space-y-2">
            {eventsStats.events?.map((ev: any) => (
              <div
                key={ev.id}
                className="luxury-card p-3.5 space-y-2 border border-zinc-800 hover:border-gold/50 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-white">{ev.title}</h3>
                    <div className="text-[10px] text-gold font-medium mt-0.5">
                      {ev.date_time} • {ev.location}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/40 px-2 py-0.5 rounded-full">
                    {ev.sold} из {ev.total} мест ({ev.occupancyPct}%)
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-zinc-800 text-[11px]">
                  <span className="text-zinc-400">
                    Стандарт: {ev.std_price_rub} ₽ | VIP: {ev.vip_price_rub} ₽
                  </span>
                  <button
                    onClick={() => openEventSummary(ev.id)}
                    className="text-gold font-bold hover:underline flex items-center gap-0.5"
                  >
                    <span>Сводка</span>
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CRM УЧАСТНИКОВ */}
      {activeSubTab === 'crm' && (
        <div className="space-y-3 mx-1 animate-in fade-in duration-150">
          {/* CRM Search & Filters */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={crmSearch}
                onChange={e => {
                  setCrmSearch(e.target.value);
                  api.getAdminResidents({ search: e.target.value, filter: crmFilter }).then(setCrmData);
                }}
                placeholder="Поиск резидента..."
                className="w-full bg-[#121417] border border-zinc-700 rounded-xl pl-8 pr-3 py-2 text-xs text-white"
              />
            </div>
            <button
              onClick={() => {
                const next = crmFilter === 'all' ? 'vip' : 'all';
                setCrmFilter(next);
                api.getAdminResidents({ search: crmSearch, filter: next }).then(setCrmData);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                crmFilter === 'vip' ? 'bg-gold border-gold text-black' : 'bg-zinc-800 border-zinc-700 text-zinc-300'
              }`}
            >
              VIP
            </button>
          </div>

          {/* CRM List */}
          <div className="space-y-2.5">
            {crmData?.residents?.map((res: any) => (
              <div key={res.id} className="luxury-card p-3.5 space-y-2.5 border border-zinc-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={res.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
                      alt={res.full_name}
                      className="w-9 h-9 rounded-full object-cover border border-gold"
                    />
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>{res.full_name}</span>
                        {res.is_vip && <span className="text-[9px] bg-gold text-black px-1 rounded font-black">VIP</span>}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {res.niche} • Баланс: <strong className="text-gold">{res.pnc_balance} PNC</strong>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-amber-400 font-bold flex items-center gap-0.5 justify-end">
                      <Flame size={12} className="fill-amber-500" />
                      <span>{res.attendance_streak || 0} бани</span>
                    </div>
                    <div className="text-[9px] text-zinc-400">{res.level}</div>
                  </div>
                </div>

                {/* Quick actions for user */}
                <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-zinc-800">
                  <button
                    onClick={() => handleAdjustPnc(res.id, 200)}
                    className="py-1 bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 rounded-lg text-[10px] font-bold"
                  >
                    +200 PNC
                  </button>
                  <button
                    onClick={() => handleAdjustPnc(res.id, -200)}
                    className="py-1 bg-red-950/60 text-red-400 border border-red-500/40 rounded-lg text-[10px] font-bold"
                  >
                    -200 PNC
                  </button>
                  <button
                    onClick={() => handleToggleVip(res.id)}
                    className="py-1 bg-zinc-800 text-zinc-300 border border-zinc-700 rounded-lg text-[10px] font-bold"
                  >
                    {res.is_vip ? 'Снять VIP' : 'Дать VIP'}
                  </button>
                  <button
                    onClick={() => handleMarkAttendance(res.id)}
                    className="py-1 bg-gold/20 text-gold border border-gold/40 rounded-lg text-[10px] font-bold"
                  >
                    +1 Стрик
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: АНАЛИТИКА НЕТВОРКИНГА */}
      {activeSubTab === 'networking' && networkingStats && (
        <div className="space-y-3.5 mx-1 animate-in fade-in duration-150">
          <div className="grid grid-cols-2 gap-2">
            <div className="luxury-card p-3 text-center">
              <span className="text-[10px] uppercase font-bold text-zinc-400">Успешных связей</span>
              <div className="text-xl font-black text-emerald-400">{networkingStats.acceptedMatches}</div>
            </div>
            <div className="luxury-card p-3 text-center">
              <span className="text-[10px] uppercase font-bold text-zinc-400">Средний отклик</span>
              <div className="text-xl font-black text-gold">{networkingStats.responseRatePct}</div>
            </div>
          </div>

          {/* Top categories breakdown */}
          <div className="luxury-card p-4 space-y-2.5">
            <div className="text-xs font-black uppercase text-gold tracking-wide">
              ТОП КАТЕГОРИЙ (МЭТЧИ)
            </div>
            <div className="space-y-2">
              {networkingStats.categoryShares?.map((cat: any) => (
                <div key={cat.name} className="space-y-1">
                  <div className="flex justify-between text-xs text-zinc-300">
                    <span>{cat.name}</span>
                    <span className="font-bold text-white">{cat.pct}%</span>
                  </div>
                  <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-gold h-full rounded-full" style={{ width: `${cat.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Connection Logs */}
          <div className="luxury-card p-4 space-y-2">
            <div className="text-xs font-black uppercase text-white tracking-wide">
              ЛОГ НЕДАВНИХ МЭТЧЕЙ
            </div>
            <div className="space-y-1.5 text-xs">
              {networkingStats.connectionLogs?.map((log: any) => (
                <div
                  key={log.id}
                  className="p-2 rounded-lg bg-[#121417] border border-zinc-800 flex items-center justify-between"
                >
                  <span className="text-zinc-200">
                    {log.userA} &lt;&gt; {log.userB}
                  </span>
                  <span className="text-emerald-400 font-bold">{log.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Event Form */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateEvent}
            className="luxury-card p-5 max-w-sm w-full space-y-3 border border-gold shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-sm font-extrabold uppercase text-white">+ Новое событие</h3>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase">Название</label>
              <input
                type="text"
                value={newEvent.title}
                onChange={e => setNewEvent({ ...newEvent, title: e.target.value })}
                placeholder="Банный пикник в горах"
                className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs text-white"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Дата и время</label>
                <input
                  type="text"
                  value={newEvent.dateTime}
                  onChange={e => setNewEvent({ ...newEvent, dateTime: e.target.value })}
                  placeholder="28 МАР | 18:00"
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Локация</label>
                <input
                  type="text"
                  value={newEvent.location}
                  onChange={e => setNewEvent({ ...newEvent, location: e.target.value })}
                  placeholder="Красная Поляна"
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Цена Стандарт (₽)</label>
                <input
                  type="number"
                  value={newEvent.stdPriceRub}
                  onChange={e => setNewEvent({ ...newEvent, stdPriceRub: parseInt(e.target.value, 10), stdPricePnc: parseInt(e.target.value, 10) })}
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Цена VIP (₽)</label>
                <input
                  type="number"
                  value={newEvent.vipPriceRub}
                  onChange={e => setNewEvent({ ...newEvent, vipPriceRub: parseInt(e.target.value, 10), vipPricePnc: parseInt(e.target.value, 10) })}
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Мест Стандарт</label>
                <input
                  type="number"
                  value={newEvent.stdSeatsTotal}
                  onChange={e => setNewEvent({ ...newEvent, stdSeatsTotal: parseInt(e.target.value, 10) })}
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Мест VIP</label>
                <input
                  type="number"
                  value={newEvent.vipSeatsTotal}
                  onChange={e => setNewEvent({ ...newEvent, vipSeatsTotal: parseInt(e.target.value, 10) })}
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="py-2 rounded-xl text-xs bg-zinc-800 text-zinc-400"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="gold-btn py-2 rounded-xl text-xs uppercase font-bold"
              >
                Создать
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Organizer Event Summary */}
      {selectedEventSummary && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="luxury-card p-5 max-w-sm w-full space-y-3.5 border border-gold shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div>
                <h3 className="text-xs font-bold text-white uppercase">
                  Сводка для организатора
                </h3>
                <div className="text-[10px] text-gold">{selectedEventSummary.event.title}</div>
              </div>
              <button onClick={() => setSelectedEventSummary(null)} className="text-zinc-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            {/* Food summary */}
            <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 space-y-1.5">
              <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
                <Utensils size={13} className="text-gold" />
                <span>Предпочтения по столу:</span>
              </div>
              <div className="text-xs text-zinc-300 space-y-0.5">
                {Object.entries(selectedEventSummary.dietaryCounts).map(([key, count]: [string, any]) => (
                  <div key={key} className="flex justify-between">
                    <span>{key}:</span>
                    <strong className="text-gold">{count} чел.</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Attendees list */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-white">Список участников ({selectedEventSummary.totalAttendees} чел.):</span>
              {selectedEventSummary.attendees?.map((a: any) => (
                <div key={a.id} className="p-2 bg-[#121417] rounded-lg border border-zinc-800 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src={a.avatar_url || ''} className="w-5 h-5 rounded-full object-cover" />
                    <span>{a.full_name}</span>
                  </div>
                  <span className="text-[10px] text-zinc-400">{a.ticket_type === 'vip' ? 'VIP' : 'Стандарт'}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => setSelectedEventSummary(null)}
              className="w-full py-2 bg-zinc-800 text-white rounded-xl text-xs font-semibold"
            >
              Закрыть
            </button>
          </div>
        </div>
      )}

      {/* Modal: Broadcast Message */}
      {showBroadcastModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSendBroadcast}
            className="luxury-card p-5 max-w-sm w-full space-y-3.5 border border-gold shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                <span>✉️</span>
                <span>Рассылка резидентам в Telegram</span>
              </div>
              <button
                type="button"
                onClick={() => setShowBroadcastModal(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase">Получатели</label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setBroadcastTarget('all')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    broadcastTarget === 'all'
                      ? 'bg-gold border-gold text-black shadow-sm'
                      : 'bg-[#121417] border-zinc-700 text-zinc-300'
                  }`}
                >
                  Все резиденты
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastTarget('event')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    broadcastTarget === 'event'
                      ? 'bg-gold border-gold text-black shadow-sm'
                      : 'bg-[#121417] border-zinc-700 text-zinc-300'
                  }`}
                >
                  Участники банного выезда
                </button>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase">Текст сообщения</label>
              <textarea
                rows={4}
                value={broadcastText}
                onChange={e => setBroadcastText(e.target.value)}
                placeholder="Текст рассылки от имени бота..."
                className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-gold resize-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBroadcastModal(false)}
                className="py-2.5 rounded-xl text-xs bg-zinc-800 text-zinc-400"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={sendingBroadcast}
                className="gold-btn py-2.5 rounded-xl text-xs uppercase font-black"
              >
                {sendingBroadcast ? 'Отправка...' : 'Отправить пуш'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
