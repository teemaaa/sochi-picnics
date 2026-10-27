import React, { useState, useEffect } from 'react';
import { User, BookingAdminItem, ReferralStatsResponse, UserFolder, AnalyticsData } from '../types';
import { api } from '../services/api';
import {
  ShieldCheck, Check, X, Calendar, Trophy, Users,
  Flame, Plus, RefreshCw, Eye, Sparkles, ExternalLink,
  ChevronDown, ChevronUp, Gift, Award, Send, Folder, Trash2, CheckCircle2, Mic,
  ZoomIn, ZoomOut, Download, RotateCcw, Search, Edit3, TrendingUp, AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  user: User;
  onReceiptsUpdated?: () => void;
}

export const AdminView: React.FC<Props> = ({ user, onReceiptsUpdated }) => {
  const [tab, setTab] = useState<'bookings' | 'analytics' | 'broadcast' | 'crm_folders' | 'raffle' | 'referrals' | 'events' | 'users'>('bookings');
  const [paymentsSubTab, setPaymentsSubTab] = useState<'pending' | 'confirmed'>('pending');
  const [bookings, setBookings] = useState<BookingAdminItem[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [searchUsers, setSearchUsers] = useState('');
  const [referralStats, setReferralStats] = useState<ReferralStatsResponse | null>(null);
  const [expandedInviterIds, setExpandedInviterIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  // Analytics State (Скриншот 3)
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'today' | 'yesterday' | '7days' | '30days' | 'all'>('7days');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Modal / preview states
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);
  const [receiptZoom, setReceiptZoom] = useState<number>(1);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Rejection modal state
  const [rejectingBooking, setRejectingBooking] = useState<BookingAdminItem | null>(null);
  const [selectedRejectReason, setSelectedRejectReason] = useState<string>('🔍 Чек не читается / размыт');
  const [customRejectReason, setCustomRejectReason] = useState<string>('');

  // Raffle State (Пункт 4)
  const [raffleEventId, setRaffleEventId] = useState<number | null>(null);
  const [isRaffling, setIsRaffling] = useState(false);
  const [raffleDisplayCandidate, setRaffleDisplayCandidate] = useState<string>('');
  const [raffleWinner, setRaffleWinner] = useState<{ winner: User; nextEvent: any } | null>(null);

  // New Event Form State
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('Банный Нетворкинг');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventTime, setNewEventTime] = useState('18:00 - 23:00');
  const [newEventCapacity, setNewEventCapacity] = useState(40);
  const [newEventPrice, setNewEventPrice] = useState(990);

  // Broadcast State (Task #99 Part 4 & Task #128)
  const [broadcastAudience, setBroadcastAudience] = useState<'all' | 'all_raw' | 'no_onboarding' | 'attended' | 'not_attended' | 'date' | 'folder' | 'drivers' | 'podcast'>('all');
  const [broadcastEventDate, setBroadcastEventDate] = useState('');
  const [broadcastFolderId, setBroadcastFolderId] = useState<number | undefined>(undefined);
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastMediaBase64, setBroadcastMediaBase64] = useState<string | null>(null);
  const [broadcastMediaType, setBroadcastMediaType] = useState<'photo' | 'video' | null>(null);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastReport, setBroadcastReport] = useState<{ total: number; sent: number } | null>(null);

  // CRM Folders State (Task #99 Part 2)
  const [folders, setFolders] = useState<UserFolder[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedFolderForMembers, setSelectedFolderForMembers] = useState<UserFolder | null>(null);
  const [folderMembers, setFolderMembers] = useState<User[]>([]);
  const [loadingFolderMembers, setLoadingFolderMembers] = useState(false);
  const [addMemberUserId, setAddMemberUserId] = useState<number | ''>('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [bookingsRes, eventsRes, usersRes, refStatsRes, foldersRes] = await Promise.all([
        api.adminGetBookings(),
        api.adminGetEvents(),
        api.adminGetUsers(),
        api.adminGetReferralStats().catch(() => null),
        api.getFolders(user.id).catch(() => ({ folders: [] }))
      ]);
      setBookings(bookingsRes.bookings || []);
      setEvents(eventsRes.events || []);
      setUsersList(usersRes.users || []);
      if (refStatsRes) setReferralStats(refStatsRes);
      if (foldersRes && foldersRes.folders) setFolders(foldersRes.folders);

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

  const verifiedResidents = usersList.filter(
    u => Boolean(u.onboarding_completed && u.requests?.trim() && u.offers?.trim() && u.full_name !== 'Администратор')
  );
  const noOnboardingCount = Math.max(0, usersList.length - verifiedResidents.length);

  // Load Analytics Data
  const loadAnalytics = async (period: string) => {
    try {
      setAnalyticsLoading(true);
      const data = await api.adminGetAnalytics(period);
      setAnalyticsData(data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'analytics') {
      loadAnalytics(analyticsPeriod);
    }
  }, [tab, analyticsPeriod]);

  // Set Role (Moderator / Admin / User)
  const handleSetRole = async (userId: number, role: 'user' | 'moderator' | 'admin') => {
    try {
      await api.adminSetUserRole(userId, role);
      setUsersList(prev => prev.map(u => u.id === userId ? { ...u, role } : u));
      setActionMessage(`Роль участника изменена на: ${role === 'moderator' ? '🛡️ Модератор' : role === 'admin' ? 'Администратор' : 'Участник'}`);
      setTimeout(() => setActionMessage(null), 3000);
    } catch (err: any) {
      alert(err?.response?.data?.error || err?.message || 'Ошибка обновления роли');
    }
  };

  // 1. Approve Booking
  const handleApprove = async (id: number) => {
    try {
      const res = await api.adminApproveBooking(id);
      setActionMessage('Оплата подтверждена! Участник добавлен в список.');
      setTimeout(() => setActionMessage(null), 3000);
      loadData();
      if (onReceiptsUpdated) onReceiptsUpdated();
    } catch (err) {
      console.error(err);
    }
  };

  // 2. Reject Booking with Reason
  const handleOpenRejectModal = (b: BookingAdminItem) => {
    setRejectingBooking(b);
    setSelectedRejectReason('🔍 Чек не читается / размыт');
    setCustomRejectReason('');
  };

  const handleConfirmReject = async () => {
    if (!rejectingBooking) return;
    try {
      const reasonToSubmit = selectedRejectReason === 'custom'
        ? (customRejectReason.trim() || 'Оплата не подтверждена')
        : selectedRejectReason;
      await api.adminRejectBooking(rejectingBooking.id, reasonToSubmit);
      setActionMessage(`Заявка отклонена: ${reasonToSubmit}`);
      setTimeout(() => setActionMessage(null), 3000);
      setRejectingBooking(null);
      setCustomRejectReason('');
      loadData();
      if (onReceiptsUpdated) onReceiptsUpdated();
    } catch (err: any) {
      console.error(err);
      alert(err?.response?.data?.error || 'Ошибка отклонения заявки');
    }
  };

  // Delete User Handler
  const handleDeleteUser = async (targetUser: User) => {
    if (!window.confirm(`Вы уверены, что хотите полностью удалить участника «${targetUser.full_name}» (ID: ${targetUser.id}) и все его связанные данные? Это действие необратимо!`)) {
      return;
    }
    try {
      setLoading(true);
      await api.adminDeleteUser(targetUser.id);
      setActionMessage(`Участник ${targetUser.full_name} успешно удален`);
      setTimeout(() => setActionMessage(null), 3000);
      loadData();
    } catch (err: any) {
      console.error(err);
      alert(err?.response?.data?.error || 'Ошибка удаления участника');
    } finally {
      setLoading(false);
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

  // Broadcast Handler (Task #99 Part 4)
  const handleSendBroadcast = async () => {
    if (!broadcastText.trim()) {
      alert('Пожалуйста, введите текст сообщения.');
      return;
    }
    if (!confirm(`Отправить рассылку по выбранной аудитории (${broadcastAudience})?`)) return;

    try {
      setBroadcastSending(true);
      setBroadcastReport(null);
      const res = await api.adminBroadcast({
        audience: broadcastAudience,
        text: broadcastText,
        media_base64: broadcastMediaBase64 || undefined,
        media_type: broadcastMediaType || undefined,
        event_date: broadcastEventDate || undefined,
        folder_id: broadcastFolderId
      });
      setBroadcastReport({ total: res.total, sent: res.sent });
      setActionMessage(`Рассылка отправлена! Доставлено: ${res.sent} из ${res.total}`);
      setBroadcastText('');
      setBroadcastMediaBase64(null);
      setBroadcastMediaType(null);
    } catch (err: any) {
      alert('Ошибка при отправке рассылки: ' + (err.message || 'Сбой сервера'));
    } finally {
      setBroadcastSending(false);
    }
  };

  // CRM Folder Handlers (Task #99 Part 2)
  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await api.createFolder(user.id, newFolderName.trim());
      setNewFolderName('');
      const res = await api.getFolders(user.id);
      setFolders(res.folders || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteFolder = async (folderId: number) => {
    if (!confirm('Удалить эту папку?')) return;
    try {
      await api.deleteFolder(folderId);
      if (selectedFolderForMembers?.id === folderId) {
        setSelectedFolderForMembers(null);
      }
      const res = await api.getFolders(user.id);
      setFolders(res.folders || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectFolder = async (folder: UserFolder) => {
    setSelectedFolderForMembers(folder);
    try {
      setLoadingFolderMembers(true);
      const res = await api.getResidents(undefined, false, false, folder.id);
      setFolderMembers(res.residents || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingFolderMembers(false);
    }
  };

  const handleAddMemberToFolder = async () => {
    if (!selectedFolderForMembers || !addMemberUserId) return;
    try {
      await api.addFolderMember(selectedFolderForMembers.id, Number(addMemberUserId));
      setAddMemberUserId('');
      handleSelectFolder(selectedFolderForMembers);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveMemberFromFolder = async (userId: number) => {
    if (!selectedFolderForMembers) return;
    try {
      await api.removeFolderMember(selectedFolderForMembers.id, userId);
      handleSelectFolder(selectedFolderForMembers);
    } catch (e) {
      console.error(e);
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
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 ${
            tab === 'bookings'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <span>Оплаты</span>
          {bookings.filter(b => b.status === 'pending_verification' || b.status === 'pending').length > 0 ? (
            <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[9px] font-black animate-pulse">
              {bookings.filter(b => b.status === 'pending_verification' || b.status === 'pending').length}
            </span>
          ) : (
            <span className="text-[10px] text-neutral-400 font-normal">
              ({bookings.filter(b => b.status === 'confirmed').length})
            </span>
          )}
        </button>
        <button
          onClick={() => setTab('analytics')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'analytics'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          📈 Аналитика
        </button>
        <button
          onClick={() => setTab('broadcast')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'broadcast'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          📢 Рассылка
        </button>
        <button
          onClick={() => setTab('crm_folders')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'crm_folders'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          📁 CRM Папки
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
      {tab === 'bookings' && (() => {
        const pendingBookings = bookings.filter(b => b.status === 'pending_verification' || b.status === 'pending');
        const confirmedBookings = bookings.filter(b => b.status === 'confirmed');

        return (
          <div className="space-y-3">
            {/* Sub-tabs: ⏳ Ожидают проверки vs ✅ Подтвержденные */}
            <div className="flex gap-2 p-1.5 bg-black/50 rounded-2xl border border-white/10 mb-3">
              <button
                type="button"
                onClick={() => setPaymentsSubTab('pending')}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  paymentsSubTab === 'pending'
                    ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20 font-black'
                    : 'text-neutral-400 hover:text-white bg-transparent'
                }`}
              >
                <span>⏳ Ожидают проверки</span>
                {pendingBookings.length > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black animate-pulse">
                    {pendingBookings.length}
                  </span>
                ) : (
                  <span className="text-[10px] opacity-60">(0)</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPaymentsSubTab('confirmed')}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  paymentsSubTab === 'confirmed'
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 font-black'
                    : 'text-neutral-400 hover:text-white bg-transparent'
                }`}
              >
                <span>✅ Подтвержденные</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                  {confirmedBookings.length}
                </span>
              </button>
            </div>

            {/* Sub-tab 1: Pending Verification */}
            {paymentsSubTab === 'pending' && (
              pendingBookings.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[#14161A] border border-white/5 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center">
                    <Check className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-white">Все оплаты проверены!</div>
                  <p className="text-xs text-neutral-400 max-w-xs mx-auto">
                    Новых чеков, ожидающих проверки администратора, сейчас нет.
                  </p>
                  {confirmedBookings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPaymentsSubTab('confirmed')}
                      className="mt-2 py-2 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-[#D4AF37] text-xs font-bold border border-[#D4AF37]/30 transition-all cursor-pointer"
                    >
                      Посмотреть подтвержденные оплаты ({confirmedBookings.length}) ➡️
                    </button>
                  )}
                </div>
              ) : (
                pendingBookings.map(b => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl border space-y-3 shadow-lg bg-[#1C1F26] border-amber-500/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {b.avatar_url && !b.avatar_url.includes('unsplash') ? (
                          <img
                            src={b.avatar_url}
                            alt={b.user_name}
                            className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/30"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-sm text-[#F3E5AB]">
                            {b.user_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                          </div>
                        )}
                        <div>
                          <div className="text-xs font-bold text-white">
                            {b.user_name}
                          </div>
                          <div className="text-[11px] text-neutral-400">
                            {b.user_contact || `@${b.user_username || 'user'}`}
                          </div>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                        На проверке
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-black/40 text-xs text-neutral-300 space-y-1">
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Событие:</span>
                        <span className="font-semibold text-white">{b.event_title}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Дата пикника:</span>
                        <span>{b.event_date}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Сумма:</span>
                        <span className="text-white font-bold">{b.amount_rub || b.event_price || 990} ₽</span>
                      </div>
                      {(b.ticket_count && b.ticket_count > 1) ? (
                        <div className="flex justify-between text-amber-400 font-bold text-xs">
                          <span>Билетов:</span>
                          <span>🎟️ {b.ticket_count} шт</span>
                        </div>
                      ) : null}
                      {b.second_guest_name && (
                        <div className="flex justify-between text-neutral-300 text-xs">
                          <span className="text-neutral-400">Второй гость:</span>
                          <span className="text-[#F3E5AB] font-semibold">{b.second_guest_name}</span>
                        </div>
                      )}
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
                      {b.created_at && (
                        <div className="flex justify-between text-[10px] text-neutral-500 pt-0.5">
                          <span>Отправлен:</span>
                          <span>{new Date(b.created_at).toLocaleString('ru-RU')}</span>
                        </div>
                      )}
                    </div>

                    {/* Receipt Preview */}
                    {b.receipt_url && (
                      <div>
                        <button
                          onClick={() => setSelectedReceipt(b.receipt_url)}
                          className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-sky-400 flex items-center justify-center gap-1.5 border border-white/10 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Посмотреть прикрепленный чек</span>
                        </button>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleOpenRejectModal(b)}
                        className="flex-1 py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900 border border-red-500/40 text-red-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        <span>Отклонить</span>
                      </button>
                      <button
                        onClick={() => handleApprove(b.id)}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>Подтвердить</span>
                      </button>
                    </div>
                  </div>
                ))
              )
            )}

            {/* Sub-tab 2: Confirmed Bookings */}
            {paymentsSubTab === 'confirmed' && (
              confirmedBookings.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[#14161A] border border-white/5 text-xs text-neutral-400">
                  Подтвержденных оплат пока нет.
                </div>
              ) : (
                confirmedBookings.map(b => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl border space-y-3 shadow-lg bg-[#14161A] border-white/5 hover:border-white/10 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {b.avatar_url && !b.avatar_url.includes('unsplash') ? (
                          <img
                            src={b.avatar_url}
                            alt={b.user_name}
                            className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/30"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-sm text-[#F3E5AB]">
                            {b.user_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                          </div>
                        )}
                        <div>
                          <div className="text-xs font-bold text-white">
                            {b.user_name}
                          </div>
                          <div className="text-[11px] text-neutral-400">
                            {b.user_contact || `@${b.user_username || 'user'}`}
                          </div>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        ✅ Подтверждено
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-black/40 text-xs text-neutral-300 space-y-1">
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Событие:</span>
                        <span className="font-semibold text-white">{b.event_title}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Дата пикника:</span>
                        <span>{b.event_date}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Сумма:</span>
                        <span className="text-white font-bold">{b.amount_rub || b.event_price || 990} ₽</span>
                      </div>
                      {(b.ticket_count && b.ticket_count > 1) ? (
                        <div className="flex justify-between text-amber-400 font-bold text-xs">
                          <span>Билетов:</span>
                          <span>🎟️ {b.ticket_count} шт</span>
                        </div>
                      ) : null}
                      {b.second_guest_name && (
                        <div className="flex justify-between text-neutral-300 text-xs">
                          <span className="text-neutral-400">Второй гость:</span>
                          <span className="text-[#F3E5AB] font-semibold">{b.second_guest_name}</span>
                        </div>
                      )}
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
                      {b.created_at && (
                        <div className="flex justify-between text-[10px] text-neutral-500 pt-0.5">
                          <span>Дата бронирования:</span>
                          <span>{new Date(b.created_at).toLocaleString('ru-RU')}</span>
                        </div>
                      )}
                    </div>

                    {/* Receipt Preview */}
                    {b.receipt_url && (
                      <div>
                        <button
                          onClick={() => setSelectedReceipt(b.receipt_url)}
                          className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-sky-400 flex items-center justify-center gap-1.5 border border-white/10 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Посмотреть прикрепленный чек</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )
            )}
          </div>
        );
      })()}

      {/* TAB: ANALYTICS (Скриншот 3) */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          {/* Period selector */}
          <div className="flex bg-black/40 p-1 rounded-xl border border-white/5 gap-1 overflow-x-auto">
            {[
              { id: 'today', label: 'Сегодня' },
              { id: 'yesterday', label: 'Вчера' },
              { id: '7days', label: '7 дней' },
              { id: '30days', label: '30 дней' },
              { id: 'all', label: 'Все время' },
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setAnalyticsPeriod(p.id as any)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  analyticsPeriod === p.id
                    ? 'bg-[#D4AF37] text-black shadow-md'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {analyticsLoading && !analyticsData ? (
            <div className="p-8 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#D4AF37]" />
              <span>Загрузка аналитики...</span>
            </div>
          ) : analyticsData ? (
            <>
              {/* Metrics Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {/* Revenue */}
                <div className="p-3.5 rounded-2xl bg-[#14161A] border border-white/5 space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                    💰 Выручка
                  </div>
                  <div className="text-lg font-black text-[#D4AF37]">
                    {analyticsData.revenueRub.toLocaleString('ru-RU')} ₽
                  </div>
                  <div className="text-[10px] text-neutral-500">
                    + {analyticsData.revenuePnc} PNC бонусов
                  </div>
                </div>

                {/* Paid Bookings */}
                <div className="p-3.5 rounded-2xl bg-[#14161A] border border-white/5 space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                    🎟️ Билетов продано
                  </div>
                  <div className="text-lg font-black text-white">
                    {analyticsData.totalBookings} <span className="text-xs font-normal text-neutral-400">шт</span>
                  </div>
                  <div className="text-[10px] text-emerald-400 font-semibold">
                    Конверсия: {analyticsData.conversionRate}%
                  </div>
                </div>

                {/* App Visits */}
                <div className="p-3.5 rounded-2xl bg-[#14161A] border border-white/5 space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                    👁️ Просмотры / Визиты
                  </div>
                  <div className="text-lg font-black text-white">
                    {analyticsData.totalVisits}
                  </div>
                  <div className="text-[10px] text-neutral-500">
                    Уникальных: {analyticsData.uniqueVisitors}
                  </div>
                </div>

                {/* New Users */}
                <div className="p-3.5 rounded-2xl bg-[#14161A] border border-white/5 space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                    👥 Новые участники
                  </div>
                  <div className="text-lg font-black text-sky-400">
                    +{analyticsData.newUsers}
                  </div>
                  <div className="text-[10px] text-neutral-500">
                    За выбранный период
                  </div>
                </div>
              </div>

              {/* Chart Card */}
              <div className="p-4 rounded-2xl bg-[#14161A] border border-white/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
                    <span>Динамика просмотров и переходов</span>
                  </div>
                  <span className="text-[10px] text-neutral-500">
                    {analyticsData.chartFormat === 'hour' ? 'По часам' : 'По дням'}
                  </span>
                </div>

                {/* SVG Graph */}
                {(() => {
                  const data = analyticsData.chartData;
                  if (!data || data.length === 0) {
                    return (
                      <div className="h-32 flex items-center justify-center text-xs text-neutral-500">
                        Нет данных за выбранный период
                      </div>
                    );
                  }

                  const width = 320;
                  const height = 120;
                  const padX = 16;
                  const padTop = 16;
                  const padBottom = 24;
                  const chartW = width - padX * 2;
                  const chartH = height - padTop - padBottom;

                  const maxVal = Math.max(1, ...data.map(d => d.views));
                  const stepX = data.length > 1 ? chartW / (data.length - 1) : chartW;

                  const points = data.map((d, i) => ({
                    x: padX + i * stepX,
                    y: padTop + chartH - (d.views / maxVal) * chartH,
                    views: d.views,
                    label: d.label
                  }));

                  // Generate smooth bezier curve path
                  const pathD = points.reduce((acc, pt, i, arr) => {
                    if (i === 0) return `M ${pt.x},${pt.y}`;
                    const prev = arr[i - 1];
                    const cp1x = prev.x + (pt.x - prev.x) / 2;
                    const cp1y = prev.y;
                    const cp2x = prev.x + (pt.x - prev.x) / 2;
                    const cp2y = pt.y;
                    return `${acc} C ${cp1x},${cp1y} ${cp2x},${cp2y} ${pt.x},${pt.y}`;
                  }, '');

                  const areaD = `${pathD} L ${points[points.length - 1].x},${padTop + chartH} L ${points[0].x},${padTop + chartH} Z`;

                  return (
                    <div className="w-full overflow-hidden">
                      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36">
                        <defs>
                          <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.35" />
                            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {/* Baseline */}
                        <line
                          x1={padX}
                          y1={padTop + chartH}
                          x2={width - padX}
                          y2={padTop + chartH}
                          stroke="#ffffff15"
                          strokeDasharray="2 2"
                        />

                        {/* Area Fill */}
                        <path d={areaD} fill="url(#curveGradient)" />

                        {/* Curve Line */}
                        <path d={pathD} fill="none" stroke="#D4AF37" strokeWidth="2.5" strokeLinecap="round" />

                        {/* Data Points */}
                        {points.map((pt, i) => (
                          <g key={i}>
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="3.5"
                              fill="#14161A"
                              stroke="#D4AF37"
                              strokeWidth="2"
                            />
                            {/* Value label on top of point if views > 0 */}
                            {pt.views > 0 && (
                              <text
                                x={pt.x}
                                y={pt.y - 7}
                                textAnchor="middle"
                                fill="#F3E5AB"
                                fontSize="9"
                                fontWeight="bold"
                              >
                                {pt.views}
                              </text>
                            )}
                            {/* X-axis labels (render subset to avoid overlap) */}
                            {(data.length <= 8 || i % Math.ceil(data.length / 6) === 0 || i === data.length - 1) && (
                              <text
                                x={pt.x}
                                y={padTop + chartH + 15}
                                textAnchor="middle"
                                fill="#71717A"
                                fontSize="8"
                              >
                                {pt.label}
                              </text>
                            )}
                          </g>
                        ))}
                      </svg>
                    </div>
                  );
                })()}
              </div>
            </>
          ) : null}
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
                          {inviter.avatar_url && !inviter.avatar_url.includes('unsplash') ? (
                            <img
                              src={inviter.avatar_url}
                              alt={inviter.full_name}
                              className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/30 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-xs text-[#F3E5AB] shrink-0">
                              {inviter.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                            </div>
                          )}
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
                                  {invitee.avatar_url && !invitee.avatar_url.includes('unsplash') ? (
                                    <img
                                      src={invitee.avatar_url}
                                      alt={invitee.full_name}
                                      className="w-7 h-7 rounded-full object-cover border border-white/10 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-white/20 flex items-center justify-center font-bold text-[10px] text-[#F3E5AB] shrink-0">
                                      {invitee.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                                    </div>
                                  )}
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

      {/* TAB 4: USERS MANAGEMENT (#111, #112) */}
      {tab === 'users' && (() => {
        const filteredUsers = usersList.filter(u => {
          if (!searchUsers.trim()) return true;
          const q = searchUsers.toLowerCase();
          return (
            u.full_name?.toLowerCase().includes(q) ||
            u.contact?.toLowerCase().includes(q) ||
            u.username?.toLowerCase().includes(q) ||
            u.niche?.toLowerCase().includes(q) ||
            String(u.id) === q ||
            String(u.telegram_id) === q
          );
        });

        return (
          <div className="space-y-3">
            {/* Search bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchUsers}
                onChange={e => setSearchUsers(e.target.value)}
                placeholder="Поиск по имени, нише, контакту, ID..."
                className="w-full bg-[#181B20] text-xs text-white pl-9 pr-8 py-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              />
              {searchUsers && (
                <button
                  onClick={() => setSearchUsers('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="text-[11px] text-neutral-400 px-1">
              Всего участников: <span className="text-white font-bold">{filteredUsers.length}</span>
              {filteredUsers.length !== usersList.length && ` (из ${usersList.length})`}
            </div>

            <div className="space-y-2">
              {filteredUsers.map(u => {
                const cleanTg = (u.username || u.contact || '').replace('@', '').trim();
                const isTgLink = cleanTg && !cleanTg.startsWith('+');

                return (
                  <div key={u.id} className="p-3.5 rounded-2xl bg-[#14161A] border border-white/5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-neutral-800 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-[#D4AF37]">
                          {u.avatar_url ? (
                            <img src={u.avatar_url} alt={u.full_name} className="w-full h-full object-cover" />
                          ) : (
                            u.full_name?.charAt(0) || 'U'
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span className="truncate">{u.full_name}</span>
                            <span className="text-[10px] text-neutral-500 font-mono">ID:{u.id}</span>
                            {u.role === 'admin' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-[#D4AF37] text-black">
                                ADMIN
                              </span>
                            )}
                            {u.role === 'moderator' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-sky-500 text-white">
                                🛡️ МОДЕР
                              </span>
                            )}
                            {!u.onboarding_completed && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-neutral-800 text-neutral-400 border border-white/5">
                                Не заполнил анкету
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-neutral-400 truncate">
                            {u.niche || 'Резидент'} • {isTgLink ? (
                              <a
                                href={`https://t.me/${cleanTg}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sky-400 hover:underline"
                              >
                                @{cleanTg}
                              </a>
                            ) : (
                              u.contact || `@${u.username || 'user'}`
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-[#F3E5AB]">
                          {u.bonus_balance} <span className="text-[10px] text-neutral-400">PNC</span>
                        </div>
                        <div className="text-[10px] text-neutral-500">
                          Бани: {u.total_attended_baths || 0}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/5">
                      {user.role === 'admin' && u.role !== 'admin' && (
                        <button
                          onClick={() => handleSetRole(u.id, u.role === 'moderator' ? 'user' : 'moderator')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] border flex items-center gap-1 transition-colors cursor-pointer ${
                            u.role === 'moderator'
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/30 hover:bg-sky-500/25'
                              : 'bg-white/5 text-neutral-300 border-white/10 hover:bg-white/10'
                          }`}
                          title={u.role === 'moderator' ? 'Снять статус модератора' : 'Назначить модератором'}
                        >
                          <ShieldCheck className="w-3 h-3 text-sky-400" />
                          <span>{u.role === 'moderator' ? 'Снять модера' : 'Сделать модером'}</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleBonusAdjust(u.id, u.bonus_balance)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-[#D4AF37] border border-white/10 flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>✏️ Баланс PNC</span>
                      </button>

                      <button
                        onClick={() => handleDeleteUser(u)}
                        className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-[11px] text-red-400 border border-red-500/20 flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>🗑️ Удалить</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* TAB 5: BROADCAST CONSTRUCTOR (Task #99 Part 4) */}
      {tab === 'broadcast' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#14161A] border border-white/5 space-y-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-[#D4AF37]" />
              <span>Конструктор рассылки в Telegram</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Отправляет сообщение и медиафайл резидентам прямо в бот @Pikniki_Sochi_bot с учетом фильтров аудитории.
            </p>

            {/* Audience Filter Selector */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold text-neutral-300">
                1. Выберите сегмент аудитории:
              </label>
              <select
                value={broadcastAudience}
                onChange={e => setBroadcastAudience(e.target.value as any)}
                className="w-full bg-[#1C1F26] text-xs text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="all">👥 Всем резидентам ({verifiedResidents.length} чел)</option>
                <option value="no_onboarding">📝 Только без анкеты ({noOnboardingCount} чел)</option>
                <option value="all_raw">📣 Всем в боте, включая без анкеты ({usersList.length} чел)</option>
                <option value="attended">✅ Тем, кто БЫЛ на пикниках</option>
                <option value="not_attended">🆕 Тем, кто ЕЩЁ НЕ БЫЛ (новички)</option>
                <option value="date">📅 Участникам конкретной даты</option>
                <option value="folder">📁 По выбранной CRM-папке</option>
                <option value="drivers">🚗 Только водителям (на авто)</option>
                <option value="podcast">🎙 Готовым к подкасту / интервью</option>
              </select>
            </div>

            {/* If audience is 'date', show event selector */}
            {broadcastAudience === 'date' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-neutral-300">
                  Дата мероприятия:
                </label>
                <select
                  value={broadcastEventDate}
                  onChange={e => setBroadcastEventDate(e.target.value)}
                  className="w-full bg-[#1C1F26] text-xs text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="">-- Выберите пикник --</option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.date}>
                      {ev.date} — {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* If audience is 'folder', show folder selector */}
            {broadcastAudience === 'folder' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-neutral-300">
                  CRM-папка:
                </label>
                <select
                  value={broadcastFolderId || ''}
                  onChange={e => setBroadcastFolderId(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full bg-[#1C1F26] text-xs text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="">-- Выберите папку --</option>
                  {folders.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Text message */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold text-neutral-300">
                2. Текст рассылки:
              </label>
              <textarea
                value={broadcastText}
                onChange={e => setBroadcastText(e.target.value)}
                rows={5}
                placeholder="Привет! Напоминаем о субботнем пикнике..."
                className="w-full bg-[#1C1F26] text-xs text-white p-3 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            {/* Media Attachment */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold text-neutral-300 flex items-center gap-1.5">
                <span>3. Прикрепить фото или видео (необязательно):</span>
              </label>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) {
                    setBroadcastMediaBase64(null);
                    setBroadcastMediaType(null);
                    return;
                  }
                  const isVideo = file.type.startsWith('video');
                  setBroadcastMediaType(isVideo ? 'video' : 'photo');
                  const reader = new FileReader();
                  reader.onload = () => {
                    setBroadcastMediaBase64(reader.result as string);
                  };
                  reader.readAsDataURL(file);
                }}
                className="w-full text-xs text-neutral-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#D4AF37]/20 file:text-[#F3E5AB] hover:file:bg-[#D4AF37]/30 cursor-pointer"
              />
              {broadcastMediaBase64 && (
                <div className="p-2 bg-black/40 rounded-xl border border-white/10 flex items-center justify-between text-xs text-neutral-300">
                  <span>Прикреплен файл: {broadcastMediaType === 'video' ? '📹 Видео' : '🖼 Фото'}</span>
                  <button
                    onClick={() => {
                      setBroadcastMediaBase64(null);
                      setBroadcastMediaType(null);
                    }}
                    className="text-red-400 hover:text-red-300 text-[10px]"
                  >
                    Удалить
                  </button>
                </div>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                onClick={handleSendBroadcast}
                disabled={broadcastSending || !broadcastText.trim()}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-[#D4AF37]/20 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4 fill-black" />
                <span>{broadcastSending ? 'Отправка...' : '🚀 Отправить рассылку'}</span>
              </button>
            </div>

            {/* Broadcast report */}
            {broadcastReport && (
              <div className="p-3 bg-emerald-950/70 border border-emerald-500/50 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Рассылка завершена: доставлено {broadcastReport.sent} из {broadcastReport.total} получателей.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: CRM FOLDERS (Task #99 Part 2) */}
      {tab === 'crm_folders' && (
        <div className="space-y-4">
          {/* Create Folder Card */}
          <div className="p-4 rounded-2xl bg-[#14161A] border border-white/5 space-y-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Folder className="w-4 h-4 text-[#D4AF37]" />
              <span>CRM Папки участников</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Создавайте папки для сегментации (Партнеры, VIP, Спикеры) и добавляйте в них участников.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={e => setNewFolderName(e.target.value)}
                placeholder="Название новой папки..."
                className="flex-1 bg-[#1C1F26] text-xs text-white px-3 py-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                onClick={handleCreateFolder}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-black font-bold text-xs flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Создать</span>
              </button>
            </div>

            {/* List of folders */}
            <div className="space-y-1.5 pt-2">
              {folders.map(f => (
                <div
                  key={f.id}
                  onClick={() => handleSelectFolder(f)}
                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                    selectedFolderForMembers?.id === f.id
                      ? 'bg-amber-400/10 border-amber-400/50 text-amber-200'
                      : 'bg-[#1C1F26] border-white/5 text-white hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Folder className="w-4 h-4 text-[#D4AF37]" />
                    <span className="text-xs font-bold">{f.name}</span>
                    <span className="text-[10px] text-neutral-400">({f.member_count || 0})</span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFolder(f.id);
                    }}
                    className="p-1 text-red-400 hover:text-red-300"
                    title="Удалить папку"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Selected Folder Members details */}
          {selectedFolderForMembers && (
            <div className="p-4 rounded-2xl bg-[#14161A] border border-[#D4AF37]/30 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-white uppercase tracking-wider">
                  Участники папки «{selectedFolderForMembers.name}»
                </h4>
                <span className="text-xs text-neutral-400">{folderMembers.length} чел</span>
              </div>

              {/* Add member select */}
              <div className="flex gap-2">
                <select
                  value={addMemberUserId}
                  onChange={e => setAddMemberUserId(e.target.value ? Number(e.target.value) : '')}
                  className="flex-1 bg-[#1C1F26] text-xs text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="">-- Добавить участника --</option>
                  {usersList.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.niche || 'Резидент'})
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleAddMemberToFolder}
                  disabled={!addMemberUserId}
                  className="px-3 py-2.5 rounded-xl bg-[#D4AF37] text-black font-bold text-xs disabled:opacity-50 cursor-pointer"
                >
                  Добавить
                </button>
              </div>

              {/* Members list */}
              {loadingFolderMembers ? (
                <div className="text-center py-4 text-xs text-neutral-400">Загрузка...</div>
              ) : folderMembers.length === 0 ? (
                <div className="text-center py-4 text-xs text-neutral-500">В этой папке пока нет участников.</div>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {folderMembers.map(m => (
                    <div key={m.id} className="p-2.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-white block truncate">{m.full_name}</span>
                        <span className="text-[10px] text-neutral-400 truncate block">{m.niche || 'Резидент'}</span>
                      </div>
                      <button
                        onClick={() => handleRemoveMemberFromFolder(m.id)}
                        className="text-[10px] text-red-400 hover:text-red-300 ml-2 shrink-0"
                      >
                        Исключить
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Receipt Image Modal with Zoom and Lightbox (#118) */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 sm:p-4 backdrop-blur-md">
          <div className="max-w-2xl w-full bg-[#181B20] rounded-2xl border border-[#D4AF37]/50 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-fade-in">
            {/* Header with zoom tools and close */}
            <div className="p-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#121417]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">Квитанция СБП</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/50 text-[#F3E5AB] font-mono">
                  {Math.round(receiptZoom * 100)}%
                </span>
              </div>

              {/* Tools */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setReceiptZoom(prev => Math.max(0.6, Number((prev - 0.25).toFixed(2))))}
                  title="Уменьшить"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptZoom(1)}
                  title="Сброс (100%)"
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] text-neutral-300 hover:text-white transition-colors cursor-pointer"
                >
                  100%
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptZoom(prev => Math.min(3, Number((prev + 0.25).toFixed(2))))}
                  title="Увеличить"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <a
                  href={selectedReceipt}
                  download="receipt_sbp.jpg"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Скачать"
                  className="p-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#F3E5AB] transition-colors ml-1 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  onClick={() => {
                    setSelectedReceipt(null);
                    setReceiptZoom(1);
                  }}
                  title="Закрыть"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-neutral-400 hover:text-white transition-colors ml-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable image container */}
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-black/60 min-h-[300px]">
              <img
                src={selectedReceipt}
                alt="Чек"
                style={{
                  transform: `scale(${receiptZoom})`,
                  transformOrigin: 'center center',
                  transition: 'transform 0.15s ease'
                }}
                className="max-h-[68vh] object-contain rounded-xl shadow-xl transition-all select-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-[#181B20] border border-red-500/40 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span>Причина отклонения</span>
              </h3>
              <button
                type="button"
                onClick={() => setRejectingBooking(null)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-xs text-neutral-300 space-y-1">
              <div>
                Участник: <span className="font-bold text-white">{rejectingBooking.user_name}</span>
              </div>
              <div>
                Сумма: <span className="font-bold text-[#F3E5AB]">{rejectingBooking.amount_rub || rejectingBooking.event_price || 990} ₽</span>
                {rejectingBooking.ticket_count && rejectingBooking.ticket_count > 1 ? ` (${rejectingBooking.ticket_count} билета)` : ''}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] text-neutral-400 font-semibold">
                Выберите причину для отправки в бот участнику:
              </div>
              {[
                '🔍 Чек не читается / размыт',
                '💳 Перевод не поступил на счет',
                '⚠️ Сумма перевода не совпадает',
                '❌ Оплата не подтверждена'
              ].map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setSelectedRejectReason(reason)}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-semibold text-left transition-all border cursor-pointer ${
                    selectedRejectReason === reason
                      ? 'bg-red-500/20 border-red-500 text-white font-bold'
                      : 'bg-black/30 border-white/5 text-neutral-300 hover:border-white/20'
                  }`}
                >
                  {reason}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setSelectedRejectReason('custom')}
                className={`w-full py-2 px-3 rounded-xl text-xs font-semibold text-left transition-all border cursor-pointer ${
                  selectedRejectReason === 'custom'
                    ? 'bg-red-500/20 border-red-500 text-white font-bold'
                    : 'bg-black/30 border-white/5 text-neutral-300 hover:border-white/20'
                }`}
              >
                ✍️ Своя причина...
              </button>

              {selectedRejectReason === 'custom' && (
                <input
                  type="text"
                  value={customRejectReason}
                  onChange={(e) => setCustomRejectReason(e.target.value)}
                  placeholder="Укажите причину для участника..."
                  className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/20 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-red-500"
                  autoFocus
                />
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectingBooking(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-neutral-300 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-600/30 cursor-pointer"
              >
                Отклонить чек
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
