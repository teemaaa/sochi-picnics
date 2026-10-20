import React, { useState, useEffect } from 'react';
import { User, BookingAdminItem, ReferralStatsResponse } from '../types';
import { api } from '../services/api';
import {
  ShieldCheck, Check, X, Calendar, Trophy, Users,
  Flame, Plus, RefreshCw, Eye, Sparkles, ExternalLink,
  ChevronDown, ChevronUp, Gift, Award
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  user: User;
}

export const AdminView: React.FC<Props> = ({ user }) => {
  const [tab, setTab] = useState<'bookings' | 'raffle' | 'referrals' | 'events' | 'users'>('bookings');
  const [bookings, setBookings] = useState<BookingAdminItem[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [referralStats, setReferralStats] = useState<ReferralStatsResponse | null>(null);
  const [expandedInviterIds, setExpandedInviterIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  // Modal / preview states
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Raffle State (Пункт 4)
  const [raffleEventId, setRaffleEventId] = useState<number | null>(null);
  const [isRaffling, setIsRaffling] = useState(false);
  const [raffleDisplayCandidate, setRaffleDisplayCandidate] = useState<string>('');
  const [raffleWinner, setRaffleWinner] = useState<{ winner: User; nextEvent: any } | null>(null);

  // New Event Form State
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('Банный Пикник в Красной Поляне');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventTime, setNewEventTime] = useState('18:00 - 23:00');
  const [newEventCapacity, setNewEventCapacity] = useState(15);
  const [newEventPrice, setNewEventPrice] = useState(5000);

  const loadData = async () => {
    try {
      setLoading(true);
      const [bookingsRes, eventsRes, usersRes, refStatsRes] = await Promise.all([
        api.adminGetBookings(),
        api.adminGetEvents(),
        api.adminGetUsers(),
        api.adminGetReferralStats().catch(() => null)
      ]);
      setBookings(bookingsRes.bookings || []);
      setEvents(eventsRes.events || []);
      setUsersList(usersRes.users || []);
      if (refStatsRes) setReferralStats(refStatsRes);

      if (eventsRes.events && eventsRes.events.length > 0 && !raffleEventId) {
        setRaffleEventId(eventsRes.events[0].id);
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // 1. Approve Booking
  const handleApprove = async (id: number) => {
    try {
      const res = await api.adminApproveBooking(id);
      setActionMessage('Оплата подтверждена! Участник добавлен в список.');
      setTimeout(() => setActionMessage(null), 3000);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  // 2. Reject Booking
  const handleReject = async (id: number) => {
    try {
      const res = await api.adminRejectBooking(id);
      setActionMessage('Заявка отклонена.');
      setTimeout(() => setActionMessage(null), 3000);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  // 3. Run Raffle Drum Animation & Call API (Пункт 4)
  const handleRunRaffle = async () => {
    if (!raffleEventId) return;

    try {
      setIsRaffling(true);
      setRaffleWinner(null);

      // Find current event attendees
      const ev = events.find(e => e.id === raffleEventId);
      const candidates = bookings
        .filter(b => b.event_id === raffleEventId && b.status === 'confirmed')
        .map(b => b.user_name);

      if (candidates.length < 2) {
        alert('Для проведения розыгрыша нужно минимум 2 подтвержденных участника');
        setIsRaffling(false);
        return;
      }

      // Drum spinning animation (3.5 seconds)
      let counter = 0;
      const interval = setInterval(() => {
        setRaffleDisplayCandidate(candidates[counter % candidates.length]);
        counter++;
      }, 100);

      // Call server after spinning
      setTimeout(async () => {
        clearInterval(interval);
        try {
          const res = await api.adminRunRaffle(raffleEventId);
          setIsRaffling(false);
          setRaffleWinner({ winner: res.winner, nextEvent: res.nextEvent });

          // Fireworks confetti
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 }
          });

          loadData();
        } catch (err: any) {
          setIsRaffling(false);
          alert(err?.response?.data?.error || 'Ошибка розыгрыша');
        }
      }, 3500);
    } catch (err) {
      console.error(err);
      setIsRaffling(false);
    }
  };

  const toggleExpandInviter = (inviterId: number) => {
    setExpandedInviterIds(prev =>
      prev.includes(inviterId) ? prev.filter(id => id !== inviterId) : [...prev, inviterId]
    );
  };

  // 4. Create Event
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventDate) {
      alert('Укажите дату');
      return;
    }

    try {
      await api.adminCreateEvent({
        title: newEventTitle,
        date: newEventDate,
        time: newEventTime,
        capacity: newEventCapacity,
        price_rub: newEventPrice
      });
      setShowNewEvent(false);
      setNewEventDate('');
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  // 5. Adjust Bonus
  const handleBonusAdjust = async (userId: number, currentBonus: number) => {
    const input = prompt('Введите сумму изменения бонусов (например +100 или -500):', '+100');
    if (!input) return;
    const num = parseInt(input, 10);
    if (isNaN(num)) return;

    try {
      await api.adminAdjustBonus(userId, num, 'Ручная корректировка администратором');
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-4 space-y-4 pb-24 animate-fade-in">
      {/* Admin Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-wide flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
            <span>Панель Администратора</span>
          </h1>
          <p className="text-xs text-neutral-400">
            Управление пикниками, проверка чеков СБП и запуск рандомайзера
          </p>
        </div>
        <button
          onClick={loadData}
          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300"
          title="Обновить данные"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {actionMessage && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-500/50 rounded-xl text-xs text-emerald-200">
          {actionMessage}
        </div>
      )}

      {/* Tabs */}
      <div className="flex rounded-xl bg-black/40 p-1 border border-white/5 gap-1 overflow-x-auto">
        <button
          onClick={() => setTab('bookings')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'bookings'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          Оплаты ({bookings.filter(b => b.status === 'pending_verification').length})
        </button>
        <button
          onClick={() => setTab('raffle')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'raffle'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          🎰 Рандомайзер
        </button>
        <button
          onClick={() => setTab('referrals')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'referrals'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          📊 Рефералы ({referralStats?.total_invites || 0})
        </button>
        <button
          onClick={() => setTab('events')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'events'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          Пикники ({events.length})
        </button>
        <button
          onClick={() => setTab('users')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'users'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          Участники
        </button>
      </div>

      {/* TAB 1: BOOKINGS & RECEIPTS */}
      {tab === 'bookings' && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-400">
              Заявок на оплату пока нет.
            </div>
          ) : (
            bookings.map(b => (
              <div
                key={b.id}
                className={`p-4 rounded-2xl border space-y-3 shadow-lg ${
                  b.status === 'pending_verification'
                    ? 'bg-[#1C1F26] border-amber-500/50'
                    : 'bg-[#14161A] border-white/5 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={b.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'}
                      alt={b.user_name}
                      className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/30"
                    />
                    <div>
                      <div className="text-xs font-bold text-white">
                        {b.user_name}
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        {b.user_contact || `@${b.user_username || 'user'}`}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      b.status === 'confirmed'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : b.status === 'pending_verification'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                        : 'bg-red-500/20 text-red-400'
                    }`}
                  >
                    {b.status === 'confirmed'
                      ? 'Подтверждено'
                      : b.status === 'pending_verification'
                      ? 'На проверке'
                      : 'Отклонено'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-black/40 text-xs text-neutral-300 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Событие:</span>
                    <span className="font-semibold text-white">{b.event_title}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Дата:</span>
                    <span>{b.event_date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Способ:</span>
                    <span className="text-[#D4AF37] font-semibold">
                      {b.payment_method === 'bonus_1000'
                        ? '1 000 бонусов (Бесплатно)'
                        : b.payment_method === 'raffle_winner'
                        ? '🎁 Победитель розыгрыша'
                        : 'Перевод СБП'}
                    </span>
                  </div>
                </div>

                {/* Receipt Preview */}
                {b.receipt_url && (
                  <div>
                    <button
                      onClick={() => setSelectedReceipt(b.receipt_url)}
                      className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-sky-400 flex items-center justify-center gap-1.5 border border-white/10"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Посмотреть прикрепленный чек</span>
                    </button>
                  </div>
                )}

                {/* Actions */}
                {b.status === 'pending_verification' && (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleReject(b.id)}
                      className="flex-1 py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900 border border-red-500/40 text-red-300 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <X className="w-4 h-4" />
                      <span>Отклонить</span>
                    </button>
                    <button
                      onClick={() => handleApprove(b.id)}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg"
                    >
                      <Check className="w-4 h-4" />
                      <span>Подтвердить</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: RAFFLE DRUM (Пункт 4) */}
      {tab === 'raffle' && (
        <div className="p-5 rounded-3xl bg-[#181B20] border border-[#D4AF37]/40 shadow-2xl space-y-5">
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-2 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-lg shadow-[#D4AF37]/30">
              <Trophy className="w-7 h-7 fill-black" />
            </div>
            <h2 className="text-lg font-extrabold text-white">
              🎲 РОЗЫГРЫШ ПРОХОДКИ НА БАНЕ
            </h2>
            <p className="text-xs text-neutral-400 mt-1 max-w-xs mx-auto">
              Криптостойкий выбор 1 победителя среди участников текущего пикника с автоматической записью на следующий!
            </p>
          </div>

          {/* Select Event */}
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Выберите пикник для розыгрыша:
            </label>
            <select
              value={raffleEventId || ''}
              onChange={e => {
                setRaffleEventId(Number(e.target.value));
                setRaffleWinner(null);
              }}
              className="w-full bg-black/60 text-xs text-white p-3 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
            >
              {events.map(ev => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} — {ev.date}
                </option>
              ))}
            </select>
          </div>

          {/* Spinning Drum Animation Container */}
          <div className="p-6 rounded-2xl bg-black/70 border-2 border-dashed border-[#D4AF37]/50 text-center min-h-[140px] flex flex-col items-center justify-center relative overflow-hidden">
            {isRaffling ? (
              <div className="space-y-2">
                <Sparkles className="w-8 h-8 text-[#D4AF37] animate-spin mx-auto" />
                <div className="text-lg font-black text-[#F3E5AB] tracking-wider animate-pulse">
                  {raffleDisplayCandidate || 'Крутим барабан...'}
                </div>
                <p className="text-[11px] text-neutral-400">
                  Выбираем случайного победителя...
                </p>
              </div>
            ) : raffleWinner ? (
              <div className="space-y-2 animate-bounce">
                <span className="text-2xl">🏆</span>
                <div className="text-xs font-bold text-[#D4AF37] uppercase tracking-widest">
                  Победитель сегодняшнего розыгрыша:
                </div>
                <div className="text-xl font-black text-white">
                  {raffleWinner.winner.full_name}
                </div>
                <p className="text-xs text-emerald-400 font-semibold">
                  🎁 Бесплатная проходка на {raffleWinner.nextEvent?.date || 'следующий пикник'} начислена в Telegram!
                </p>
              </div>
            ) : (
              <div className="text-xs text-neutral-400 space-y-1">
                <p>Нажмите кнопку ниже, чтобы запустить барабан рулетки.</p>
                <p className="text-[10px] text-neutral-500">
                  Участвуют все подтвержденные гости пикника
                </p>
              </div>
            )}
          </div>

          {/* Start Raffle Button */}
          <button
            onClick={handleRunRaffle}
            disabled={isRaffling}
            className={`w-full py-4 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer ${
              !isRaffling
                ? 'bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black shadow-[#D4AF37]/30 hover:opacity-95 active:scale-[0.99]'
                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
            }`}
          >
            <Trophy className="w-5 h-5 fill-current" />
            <span>{isRaffling ? 'Идет розыгрыш...' : '🎰 Запустить рандомайзер среди участников'}</span>
          </button>
        </div>
      )}

      {/* TAB: REFERRAL ANALYTICS */}
      {tab === 'referrals' && (
        <div className="space-y-4">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 text-center space-y-1">
              <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-wider">
                Всего приглашений
              </span>
              <span className="text-2xl font-black text-[#F3E5AB]">
                {referralStats?.total_invites || 0}
              </span>
              <span className="text-[10px] text-neutral-500 block">
                перешли по реф-ссылкам
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#181B20] border border-emerald-500/30 text-center space-y-1">
              <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-wider">
                Оплативших выезды
              </span>
              <span className="text-2xl font-black text-emerald-400">
                {referralStats?.paying_referrals || 0}
              </span>
              <span className="text-[10px] text-neutral-500 block">
                купили хотя бы 1 пикник
              </span>
            </div>
          </div>

          {/* Inviters List Table */}
          <div className="p-4 rounded-3xl bg-[#181B20] border border-white/10 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#D4AF37]" />
                Топ резидентов по приглашениям
              </h3>
              <span className="text-[10px] text-neutral-400">
                {referralStats?.inviters?.length || 0} амбассадоров
              </span>
            </div>

            {(!referralStats?.inviters || referralStats.inviters.length === 0) ? (
              <div className="p-6 text-center text-xs text-neutral-400">
                Пока никто не пригласил новых участников.
              </div>
            ) : (
              <div className="space-y-2.5">
                {referralStats.inviters.map(inviter => {
                  const isExpanded = expandedInviterIds.includes(inviter.id);
                  return (
                    <div
                      key={inviter.id}
                      className="rounded-2xl bg-black/40 border border-white/5 overflow-hidden transition-all"
                    >
                      {/* Inviter Row Header */}
                      <div
                        onClick={() => toggleExpandInviter(inviter.id)}
                        className="p-3 flex items-center justify-between cursor-pointer hover:bg-white/5 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={inviter.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                            alt={inviter.full_name}
                            className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/30 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {inviter.full_name}
                            </div>
                            <div className="text-[10px] text-neutral-400 truncate">
                              @{inviter.username || 'user'} • Баланс: {inviter.bonus_balance} бонусов
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
                            👥 {inviter.invitees_count} чел
                          </span>
                          <button className="text-neutral-400 hover:text-white p-1">
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Expandable Invitees List */}
                      {isExpanded && (
                        <div className="px-3 pb-3 pt-1 border-t border-white/5 space-y-2 bg-black/60">
                          <div className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider">
                            Приглашенные участники ({inviter.invitees.length}):
                          </div>

                          <div className="space-y-1.5">
                            {inviter.invitees.map(invitee => (
                              <div
                                key={invitee.id}
                                className="p-2.5 rounded-xl bg-[#14161A] border border-white/5 flex items-center justify-between text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <img
                                    src={invitee.avatar_url || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80'}
                                    alt={invitee.full_name}
                                    className="w-7 h-7 rounded-full object-cover border border-white/10 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-white truncate">
                                      {invitee.full_name}
                                      {invitee.username && (
                                        <span className="text-neutral-400 text-[10px] ml-1.5 font-normal">
                                          (@{invitee.username})
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-neutral-400">
                                      Регистрация: {invitee.created_at ? new Date(invitee.created_at).toLocaleDateString('ru-RU') : 'недавно'}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                                  {/* Onboarding Badge */}
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                      invitee.onboarding_completed
                                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-neutral-800 text-neutral-400 border border-white/5'
                                    }`}
                                  >
                                    {invitee.onboarding_completed ? '✅ Анкета' : '⏳ Без анкеты'}
                                  </span>

                                  {/* Payment Status Badge */}
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                      invitee.has_paid
                                        ? 'bg-emerald-500 text-black shadow-sm'
                                        : 'bg-white/5 text-neutral-400'
                                    }`}
                                  >
                                    {invitee.has_paid ? '🟢 Оплачен' : '⚪️ Не оплачен'}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EVENTS CRUD */}
      {tab === 'events' && (
        <div className="space-y-3">
          <button
            onClick={() => setShowNewEvent(true)}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-bold flex items-center justify-center gap-1.5 shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить новую дату пикника</span>
          </button>

          {showNewEvent && (
            <form onSubmit={handleCreateEvent} className="p-4 rounded-2xl bg-[#1C1F26] border border-[#D4AF37]/40 space-y-3">
              <h3 className="text-xs font-bold text-white uppercase">Новый пикник</h3>
              <input
                type="text"
                value={newEventTitle}
                onChange={e => setNewEventTitle(e.target.value)}
                placeholder="Название события"
                className="w-full bg-black/60 text-xs text-white p-2.5 rounded-xl border border-white/10"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={newEventDate}
                  onChange={e => setNewEventDate(e.target.value)}
                  className="w-full bg-black/60 text-xs text-white p-2.5 rounded-xl border border-white/10"
                />
                <input
                  type="text"
                  value={newEventTime}
                  onChange={e => setNewEventTime(e.target.value)}
                  placeholder="18:00 - 23:00"
                  className="w-full bg-black/60 text-xs text-white p-2.5 rounded-xl border border-white/10"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={newEventCapacity}
                  onChange={e => setNewEventCapacity(Number(e.target.value))}
                  placeholder="Лимит мест (15)"
                  className="w-full bg-black/60 text-xs text-white p-2.5 rounded-xl border border-white/10"
                />
                <input
                  type="number"
                  value={newEventPrice}
                  onChange={e => setNewEventPrice(Number(e.target.value))}
                  placeholder="Цена в рублях (5000)"
                  className="w-full bg-black/60 text-xs text-white p-2.5 rounded-xl border border-white/10"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewEvent(false)}
                  className="flex-1 py-2 rounded-xl bg-white/5 text-neutral-400 text-xs"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-bold"
                >
                  Создать
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {events.map(ev => (
              <div key={ev.id} className="p-3.5 rounded-xl bg-[#14161A] border border-white/5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">{ev.title}</div>
                  <div className="text-[11px] text-neutral-400">
                    📅 {ev.date} ({ev.time}) • Вместимость: {ev.capacity} чел • {ev.price_rub} ₽
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: USERS MANAGEMENT */}
      {tab === 'users' && (
        <div className="space-y-2">
          {usersList.map(u => (
            <div key={u.id} className="p-3 rounded-xl bg-[#14161A] border border-white/5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>{u.full_name}</span>
                  {u.role === 'admin' && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#D4AF37] text-black">
                      ADMIN
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-neutral-400">
                  {u.niche || 'Резидент'} • {u.contact || `@${u.username || 'user'}`}
                </div>
                <div className="text-[10px] text-[#F3E5AB]">
                  Баланс: {u.bonus_balance} бонусов • Посещено бань: {u.total_attended_baths || 0}
                </div>
              </div>

              <button
                onClick={() => handleBonusAdjust(u.id, u.bonus_balance)}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-[#D4AF37] border border-white/10"
              >
                Бонусы ±
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Receipt Image Modal */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="max-w-md w-full bg-[#181B20] rounded-2xl p-4 border border-[#D4AF37]/50 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-white">Квитанция СБП</span>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="p-1 text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={selectedReceipt}
              alt="Чек"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
