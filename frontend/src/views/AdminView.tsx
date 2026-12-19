import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { User, BookingAdminItem, ReferralStatsResponse, UserFolder, AnalyticsData } from '../types';
import { api } from '../services/api';
import {
  ShieldCheck, Check, X, Calendar, Trophy, Users,
  Flame, Plus, RefreshCw, Eye, Sparkles, ExternalLink,
  ChevronDown, ChevronUp, ChevronRight, Gift, Award, Send, Folder, Trash2, CheckCircle2, Mic, Clock,
  ZoomIn, ZoomOut, Download, RotateCcw, Search, Edit3, TrendingUp, AlertCircle, Handshake
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ResidentCardModal } from '../components/ResidentCardModal';
import AppSelect from '../components/AppSelect';
import { QrCodeView } from '../components/QrCodeView';

interface Props {
  user: User;
  onReceiptsUpdated?: () => void;
}

export const AdminView: React.FC<Props> = ({ user, onReceiptsUpdated }) => {
  const [tab, setTab] = useState<'bookings' | 'analytics' | 'broadcast' | 'crm_folders' | 'raffle' | 'referrals' | 'events' | 'users' | 'finances' | 'partners'>('bookings');
  const [paymentsSubTab, setPaymentsSubTab] = useState<'pending' | 'confirmed'>('pending');
  const [bookings, setBookings] = useState<BookingAdminItem[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [searchUsers, setSearchUsers] = useState('');
  const [referralStats, setReferralStats] = useState<ReferralStatsResponse | null>(null);
  const [expandedInviterIds, setExpandedInviterIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const main = document.querySelector('main');
    if (main) main.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [tab]);

  // Daily Finances State
  const [financesData, setFinancesData] = useState<any>(null);
  const [financesLoading, setFinancesLoading] = useState(false);
  const [showManualIncomeModal, setShowManualIncomeModal] = useState(false);
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualTickets, setManualTickets] = useState(1);
  const [manualAmount, setManualAmount] = useState(990);
  const [manualPaymentMethod, setManualPaymentMethod] = useState('Наличные на месте');
  const [manualDescription, setManualDescription] = useState('');
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Расходы и прибыль
  const [financePeriod, setFinancePeriod] = useState<'today' | '7days' | '30days' | 'all'>('all');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expenseAmount, setExpenseAmount] = useState(0);
  const [expenseCategory, setExpenseCategory] = useState('');
  const [expenseNote, setExpenseNote] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');

  // Analytics State (Скриншот 3)
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'today' | 'yesterday' | '7days' | '30days' | 'all'>('7days');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Second guest picker (paid 2 tickets, guest not specified)
  const [guestPickerBookingId, setGuestPickerBookingId] = useState<number | null>(null);
  const [guestSearch, setGuestSearch] = useState('');
  const [guestResidents, setGuestResidents] = useState<User[]>([]);
  const [packs, setPacks] = useState<any[]>([]);
  const [showPacksModal, setShowPacksModal] = useState(false);
  const [packResident, setPackResident] = useState<User | null>(null);

  // Партнёры и подарочные сертификаты
  const [partners, setPartners] = useState<any[]>([]);
  const [partnerQR, setPartnerQR] = useState<{ name: string; url: string; dataUrl: string } | null>(null);
  const [pForm, setPForm] = useState({ name: '', direction: '', contact: '', monthlyQuota: 100 });

  // Автопостинг рассылок и архив
  const [schedules, setSchedules] = useState<any[]>([]);
  const [broadcastArchive, setBroadcastArchive] = useState<any[]>([]);
  const [sched, setSched] = useState({
    audience: 'all',
    text: '',
    runAt: '',
    repeat: 'once' as 'once' | 'daily' | 'weekly',
    eventDate: '',
    folderId: '' as string | number,
  });
  const [schedMedia, setSchedMedia] = useState<{ base64: string; type: 'photo' | 'video' } | null>(null);
  const [schedMediaUrl, setSchedMediaUrl] = useState<string | null>(null);
  const [schedMediaUploading, setSchedMediaUploading] = useState(false);
  const [schedMediaProgress, setSchedMediaProgress] = useState(0);
  const [schedSaving, setSchedSaving] = useState(false);
  const [schedMessage, setSchedMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadBroadcastExtras = async () => {
    try {
      const [s, b] = await Promise.all([
        api.adminGetBroadcastSchedules(),
        api.adminGetBroadcasts(40)
      ]);
      setSchedules(s.schedules || []);
      setBroadcastArchive(b.broadcasts || []);
    } catch (err) {
      console.error('Failed to load schedules/archive:', err);
    }
  };

  const handleSchedMediaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) { setSchedMedia(null); setSchedMediaUrl(null); return; }
    const type = file.type.startsWith('video') ? 'video' : 'photo';
    setSchedMediaUrl(null);
    setSchedMediaProgress(0);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result || '');
      setSchedMedia({ base64, type: type as 'photo' | 'video' });
      setSchedMediaUploading(true);
      api.adminUploadBroadcastMedia(base64, type as 'photo' | 'video', setSchedMediaProgress)
        .then(r => setSchedMediaUrl(r.media_url))
        .catch(err => {
          setSchedMedia(null);
          alert('Не удалось загрузить файл: ' + (err?.message || 'сбой загрузки'));
        })
        .finally(() => setSchedMediaUploading(false));
    };
    reader.readAsDataURL(file);
  };

  const handleCreateSchedule = async () => {
    if (schedSaving) return;
    if (schedMediaUploading) { setSchedMessage({ text: 'Файл ещё загружается — подождите', isError: true }); return; }
    if (sched.text.trim().length < 2) { setSchedMessage({ text: 'Введите текст рассылки', isError: true }); return; }
    if (!sched.runAt) { setSchedMessage({ text: 'Укажите дату и время (по Москве)', isError: true }); return; }

    setSchedSaving(true);
    setSchedMessage(null);
    try {
      const res = await api.adminCreateBroadcastSchedule({
        adminId: user?.id,
        audience: sched.audience,
        audienceTitle: sched.audience,
        eventDate: sched.audience === 'date' ? sched.eventDate : null,
        folderId: sched.audience === 'folder' ? Number(sched.folderId) || null : null,
        text: sched.text,
        mediaUrl: schedMediaUrl || null,
        mediaBase64: schedMediaUrl ? null : (schedMedia?.base64 || null),
        mediaType: schedMedia?.type || null,
        repeat: sched.repeat,
        runAt: sched.runAt
      });
      setSchedMessage({ text: res.message || 'Задание создано' });
      setSched(s => ({ ...s, text: '' }));
      setSchedMedia(null);
      setSchedMediaUrl(null);
      setSchedMediaProgress(0);
      await loadBroadcastExtras();
    } catch (err: any) {
      setSchedMessage({ text: err?.response?.data?.error || 'Не удалось создать задание', isError: true });
    } finally {
      setSchedSaving(false);
    }
  };

  /** Открыть карточку участника из списка пакетов: из кэша списка, иначе — по API */
  const openPackProfile = async (pack: any) => {
    const cached = usersList.find(u => u.id === pack.user_id);
    if (cached) {
      setPackResident(cached);
      return;
    }
    try {
      const res = await api.getProfile(pack.user_id);
      if (res?.user) setPackResident(res.user);
    } catch (err) {
      console.error('Failed to load resident profile from packs list:', err);
    }
  };

  const handleScheduleAction = async (action: 'pause' | 'resume' | 'delete', id: number) => {
    try {
      if (action === 'pause') await api.adminPauseBroadcastSchedule(id);
      if (action === 'resume') await api.adminResumeBroadcastSchedule(id);
      if (action === 'delete') {
        if (!window.confirm('Удалить задание автопостинга?')) return;
        await api.adminDeleteBroadcastSchedule(id);
      }
      await loadBroadcastExtras();
    } catch (err: any) {
      setSchedMessage({ text: err?.response?.data?.error || 'Действие не выполнено', isError: true });
    }
  };

  // Управление афишей и новостями
  const [afishaPosts, setAfishaPosts] = useState<any[]>([]);
  const [afForm, setAfForm] = useState<{
    kind: 'event' | 'news'; title: string; content: string; event_date: string; telegram_link: string;
  }>({ kind: 'news', title: '', content: '', event_date: '', telegram_link: '' });
  const [afSaving, setAfSaving] = useState(false);

  const loadAfishaPosts = async () => {
    try {
      const res = await api.adminGetAfishaPosts();
      setAfishaPosts(res.posts || []);
    } catch (err) {
      console.error('Failed to load afisha posts:', err);
    }
  };

  const handlePublishAfisha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (afSaving) return;
    if (!afForm.title.trim() && !afForm.content.trim()) {
      setActionMessage('Заполните заголовок или текст');
      setTimeout(() => setActionMessage(null), 3000);
      return;
    }
    setAfSaving(true);
    try {
      await api.adminCreateAfishaPost({
        kind: afForm.kind,
        title: afForm.title.trim(),
        content: afForm.content.trim(),
        event_date: afForm.event_date.trim(),
        telegram_link: afForm.telegram_link.trim()
      });
      setAfForm({ kind: afForm.kind, title: '', content: '', event_date: '', telegram_link: '' });
      setActionMessage('Опубликовано');
      setTimeout(() => setActionMessage(null), 3000);
      await loadAfishaPosts();
    } catch (err: any) {
      setActionMessage(err?.response?.data?.error || 'Не удалось опубликовать');
      setTimeout(() => setActionMessage(null), 3500);
    } finally {
      setAfSaving(false);
    }
  };

  const handleDeleteAfisha = async (id: number) => {
    if (!window.confirm('Удалить эту запись из афиши?')) return;
    try {
      await api.adminDeleteAfishaPost(id);
      await loadAfishaPosts();
    } catch (err) {
      console.error('Failed to delete afisha post:', err);
    }
  };

  const loadPacks = async () => {
    try {
      const res = await api.adminGetPacks();
      setPacks(res.packs || []);
    } catch (err) {
      console.error('Failed to load pack purchases:', err);
    }
  };

  const loadPartners = async () => {
    try {
      const res = await api.adminGetPartners();
      setPartners(res.partners || []);
    } catch (err) {
      console.error('Failed to load partners:', err);
    }
  };

  const partnerLink = (token: string) => `https://pikniki-sochi.ru/?partner=${token}`;

  const showPartnerQR = (p: any) => {
    if (!p.qr_token) { alert('У партнёра ещё нет QR — подтвердите заявку или создайте заново.'); return; }
    setPartnerQR({ name: p.name, url: partnerLink(p.qr_token), dataUrl: '' });
  };

  const handleCreatePartner = async () => {
    if (pForm.name.trim().length < 2) { alert('Укажите название партнёра'); return; }
    try {
      await api.adminCreatePartner({ name: pForm.name.trim(), direction: pForm.direction.trim(), contact: pForm.contact.trim(), monthlyQuota: Number(pForm.monthlyQuota) || 0 });
      setPForm({ name: '', direction: '', contact: '', monthlyQuota: 100 });
      loadPartners();
      setActionMessage('Партнёр создан');
      setTimeout(() => setActionMessage(null), 3000);
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Ошибка создания партнёра');
    }
  };

  const handleApprovePartner = async (id: number, quota: number) => {
    try { await api.adminApprovePartner(id, quota); loadPartners(); }
    catch (err: any) { alert(err?.response?.data?.error || 'Ошибка подтверждения'); }
  };

  const handleAddPartnerQuota = async (p: any) => {
    const add = Number(window.prompt(`Добавить сертификатов партнёру «${p.name}»?\nСейчас лимит/мес: ${p.monthly_quota}, осталось: ${p.remaining}`, '50'));
    if (!add || add <= 0) return;
    try { await api.adminUpdatePartner(p.id, { monthlyQuota: (p.monthly_quota || 0) + add }); loadPartners(); }
    catch (err: any) { alert(err?.response?.data?.error || 'Ошибка'); }
  };

  const handleDeletePartner = async (id: number) => {
    if (!window.confirm('Удалить партнёра?')) return;
    try { await api.adminDeletePartner(id); loadPartners(); }
    catch (err: any) { alert(err?.response?.data?.error || 'Ошибка удаления'); }
  };

  const handleApprovePack = async (id: number) => {
    try {
      const res = await api.adminApprovePack(id);
      setActionMessage(res.message || 'Пакет подтверждён, бонусы начислены');
      setTimeout(() => setActionMessage(null), 3500);
      await loadPacks();
    } catch (err: any) {
      setActionMessage(err?.response?.data?.error || 'Ошибка подтверждения пакета');
      setTimeout(() => setActionMessage(null), 3500);
    }
  };

  const handleRejectPack = async (id: number) => {
    const reason = window.prompt('Причина отклонения чека по пакету', 'Чек не читается / сумма не та');
    if (reason === null) return;
    try {
      await api.adminRejectPack(id, reason || 'Чек по пакету не прошёл проверку');
      setActionMessage('Заявка по пакету отклонена');
      setTimeout(() => setActionMessage(null), 3500);
      await loadPacks();
    } catch (err: any) {
      setActionMessage(err?.response?.data?.error || 'Ошибка отклонения');
      setTimeout(() => setActionMessage(null), 3500);
    }
  };

  // Modal / preview states
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);
  const [receiptZoom, setReceiptZoom] = useState<number>(1);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Оплату не закрываем: правка количества билетов уже подтверждённой брони
  const [editingTicketsId, setEditingTicketsId] = useState<number | null>(null);
  const [ticketsDraft, setTicketsDraft] = useState<number>(1);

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
  const [broadcastMediaUrl, setBroadcastMediaUrl] = useState<string | null>(null);
  const [broadcastMediaUploading, setBroadcastMediaUploading] = useState(false);
  const [broadcastMediaProgress, setBroadcastMediaProgress] = useState(0);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastReport, setBroadcastReport] = useState<{ total: number; sent: number; failed?: number; status?: string } | null>(null);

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
    loadPacks();
    loadAfishaPosts();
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

  const financeRange = () => {
    const now = new Date();
    const iso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (financePeriod === 'all') return { from: undefined as string | undefined, to: undefined as string | undefined };
    if (financePeriod === 'today') return { from: iso(now), to: iso(now) };
    const from = new Date(now);
    from.setDate(from.getDate() - (financePeriod === '7days' ? 6 : 29));
    return { from: iso(from), to: iso(now) };
  };

  // Load Daily Finances & Revenue Dynamics
  const loadFinances = async () => {
    try {
      setFinancesLoading(true);
      const { from, to } = financeRange();
      const res = await api.adminGetDailyFinances(from, to);
      setFinancesData(res);
    } catch (err) {
      console.error('Failed to load daily finances:', err);
    } finally {
      setFinancesLoading(false);
    }
  };

  const handleAddManualIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualDate) return;
    try {
      setManualSubmitting(true);
      await api.adminAddManualFinance({
        date: manualDate,
        tickets_count: Number(manualTickets) || 1,
        amount_rub: Number(manualAmount) || 0,
        payment_method: manualPaymentMethod,
        description: manualDescription
      });
      setShowManualIncomeModal(false);
      setManualDescription('');
      loadFinances();
      loadAnalytics(analyticsPeriod);
      setActionMessage('Оплата успешно внесена в доходы!');
      setTimeout(() => setActionMessage(null), 3500);
    } catch (err) {
      console.error('Failed to add manual income:', err);
      alert('Ошибка при внесении оплаты');
    } finally {
      setManualSubmitting(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseDate || expenseAmount <= 0) return;
    try {
      setManualSubmitting(true);
      await api.adminAddManualFinance({
        date: expenseDate,
        tickets_count: 0,
        amount_rub: Number(expenseAmount),
        payment_method: 'Расход',
        description: expenseNote,
        kind: 'expense',
        category: expenseCategory || null
      });
      setShowExpenseModal(false);
      setExpenseAmount(0);
      setExpenseNote('');
      loadFinances();
      setActionMessage('Расход добавлен');
      setTimeout(() => setActionMessage(null), 3000);
    } catch (err) {
      console.error('Failed to add expense:', err);
      alert('Ошибка при добавлении расхода');
    } finally {
      setManualSubmitting(false);
    }
  };

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    try {
      await api.adminAddFinanceCategory(name, 'expense');
      setNewCategoryName('');
      loadFinances();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Ошибка добавления категории');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    if (!window.confirm('Удалить категорию? Записи расходов останутся.')) return;
    try {
      await api.adminDeleteFinanceCategory(id);
      loadFinances();
    } catch (err) {
      console.error('Failed to delete category:', err);
    }
  };

  const handleDeleteManualIncome = async (id: number) => {
    if (!window.confirm('Удалить эту запись?')) return;
    try {
      await api.adminDeleteManualFinance(id);
      loadFinances();
      loadAnalytics(analyticsPeriod);
      setActionMessage('Запись о доходе удалена');
      setTimeout(() => setActionMessage(null), 3000);
    } catch (err) {
      console.error('Failed to delete manual finance:', err);
    }
  };

  useEffect(() => {
    if (tab === 'analytics') {
      loadAnalytics(analyticsPeriod);
    }
  }, [tab, analyticsPeriod]);

  useEffect(() => {
    if (tab === 'broadcast') loadBroadcastExtras();
  }, [tab]);

  useEffect(() => {
    if (tab === 'finances') loadFinances();
  }, [tab, financePeriod]);

  useEffect(() => {
    if (tab === 'partners') loadPartners();
  }, [tab]);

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
  const handleApprove = async (id: number, secondGuestUserId?: number) => {
    try {
      const res = await api.adminApproveBooking(id, secondGuestUserId);
      setActionMessage('Оплата подтверждена! Участник добавлен в список.');
      setGuestPickerBookingId(null);
      setTimeout(() => setActionMessage(null), 3000);
      loadData();
      if (onReceiptsUpdated) onReceiptsUpdated();
    } catch (err) {
      console.error(err);
    }
  };

  // Исправить количество билетов (например, перевод был за 2, а указан 1)
  const handleSaveTickets = async (id: number) => {
    try {
      await api.adminUpdateBookingTickets(id, ticketsDraft);
      setActionMessage(`Количество билетов обновлено: ${ticketsDraft} шт.`);
      setTimeout(() => setActionMessage(null), 3500);
      setEditingTicketsId(null);
      loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Ошибка обновления количества билетов');
    }
  };

  // Второй оплаченный билет: админ может указать участника прямо при проверке чека
  const openGuestPicker = async (bookingId: number) => {
    setGuestPickerBookingId(bookingId);
    setGuestSearch('');
    if (guestResidents.length === 0) {
      try {
        const res = await api.getResidents();
        setGuestResidents(res.residents || []);
      } catch (err) {
        console.error('Failed to load residents for second guest:', err);
      }
    }
  };

  const guestOptions = (booking: BookingAdminItem) => {
    const q = guestSearch.trim().toLowerCase();
    return guestResidents
      .filter(g => g.id !== booking.user_id)
      .filter(g => !q
        || (g.full_name || '').toLowerCase().includes(q)
        || (g.niche || '').toLowerCase().includes(q)
        || (g.username || '').toLowerCase().includes(q)
      )
      .slice(0, 50);
  };

  // Блок «Билетов» для карточки оплаты: всегда видно, при необходимости можно исправить.
  // Оплату не закрываем: правка доступна и до подтверждения, и после.
  const renderTicketsEditor = (b: BookingAdminItem, tone: 'pending' | 'confirmed') => {
    const isPending = tone === 'pending';
    if (editingTicketsId === b.id) {
      return (
        <div className={`p-2.5 rounded-xl border space-y-2 ${isPending ? 'bg-amber-500/5 border-amber-500/30' : 'bg-black/40 border-[#D4AF37]/30'}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-neutral-300 font-semibold">🎟️ Билетов:</span>
            <div className="flex items-center gap-1.5 bg-[#14161A] p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setTicketsDraft(n => Math.max(1, n - 1))}
                disabled={ticketsDraft <= 1}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white font-black text-sm flex items-center justify-center cursor-pointer"
              >
                −
              </button>
              <span className="w-7 text-center text-xs font-black text-[#F3E5AB]">{ticketsDraft}</span>
              <button
                type="button"
                onClick={() => setTicketsDraft(n => Math.min(10, n + 1))}
                disabled={ticketsDraft >= 10}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white font-black text-sm flex items-center justify-center cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSaveTickets(b.id)}
              className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
            >
              Сохранить
            </button>
            <button
              type="button"
              onClick={() => setEditingTicketsId(null)}
              className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 text-[11px] font-bold cursor-pointer"
            >
              Отмена
            </button>
          </div>
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={() => { setEditingTicketsId(b.id); setTicketsDraft(b.ticket_count || 1); }}
        className={`w-full py-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
          isPending
            ? 'bg-white/5 hover:bg-white/10 border-white/10 text-neutral-300'
            : 'bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 border-[#D4AF37]/30 text-[#F3E5AB]'
        }`}
      >
        ✏️ Изменить количество билетов
      </button>
    );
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
    if (broadcastMediaUploading) {
      alert('Файл ещё загружается на сервер — подождите окончания загрузки.');
      return;
    }
    if (broadcastMediaBase64 && !broadcastMediaUrl) {
      alert('Файл не удалось загрузить — прикрепите его заново или отправьте без вложения.');
      return;
    }
    if (!confirm(`Отправить рассылку по выбранной аудитории (${broadcastAudience})?`)) return;

    try {
      setBroadcastSending(true);
      setBroadcastReport(null);
      const res = await api.adminBroadcast({
        audience: broadcastAudience,
        text: broadcastText,
        media_url: broadcastMediaUrl || undefined,
        media_type: broadcastMediaType || undefined,
        event_date: broadcastEventDate || undefined,
        folder_id: broadcastFolderId
      });

      // Show initial "processing" status
      setBroadcastReport({ total: res.total, sent: 0, status: 'processing' });
      setActionMessage(`Рассылка запущена для ${res.total} получателей...`);

      // Poll for real delivery status every 1.5s
      if (res.broadcastId) {
        const pollInterval = setInterval(async () => {
          try {
            const status = await api.adminGetBroadcastStatus(res.broadcastId!);
            setBroadcastReport({ total: status.total, sent: status.sent, failed: status.failed, status: status.status });
            if (status.status === 'completed' || status.status === 'failed') {
              clearInterval(pollInterval);
              setBroadcastSending(false);
              setActionMessage(`Рассылка завершена: доставлено ${status.sent} из ${status.total}`);
            }
          } catch {
            clearInterval(pollInterval);
            setBroadcastSending(false);
          }
        }, 1500);
        // Safety: stop polling after 5 min max
        setTimeout(() => { clearInterval(pollInterval); setBroadcastSending(false); }, 300_000);
      } else {
        setBroadcastSending(false);
      }

      setBroadcastText('');
      setBroadcastMediaBase64(null);
      setBroadcastMediaType(null);
      setBroadcastMediaUrl(null);
      setBroadcastMediaProgress(0);
    } catch (err: any) {
      alert('Ошибка при отправке рассылки: ' + (err.message || 'Сбой сервера'));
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
            Управление афишей, проверка чеков СБП и запуск рандомайзера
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
      <div className="flex flex-wrap rounded-xl bg-black/40 p-1 border border-white/5 gap-1">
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
          onClick={() => {
            setTab('finances');
            loadFinances();
          }}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'finances'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          💰 Доходы
        </button>
        <button
          onClick={() => setTab('events')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'events'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          Афиша ({events.length})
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
        <button
          onClick={() => setTab('partners')}
          className={`flex-1 py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
            tab === 'partners'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          🤝 Партнёры{partners.filter(p => p.status === 'pending').length > 0 ? ` (${partners.filter(p => p.status === 'pending').length})` : ''}
        </button>
      </div>

      {/* TAB 1: BOOKINGS & RECEIPTS */}
      {tab === 'bookings' && (() => {
        const pendingBookings = bookings.filter(b => b.status === 'pending_verification' || b.status === 'pending');
        const confirmedBookings = bookings.filter(b => b.status === 'confirmed');

        return (
          <div className="space-y-3">
            {/* Пакеты проходок: одна кнопка, список — в модалке */}
            {packs.length > 0 && (() => {
              const pendingPacks = packs.filter(p => p.status === 'pending_verification' || p.status === 'pending');
              const hasPending = pendingPacks.length > 0;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPacksModal(true)}
                    className={`w-full py-2.5 px-3 rounded-2xl text-[11px] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      hasPending
                        ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/30 font-black animate-pulse'
                        : 'bg-[#14161A] text-neutral-400 border border-white/10 hover:text-white'
                    }`}
                  >
                    <Flame className="w-4 h-4" />
                    <span>
                      🎫 Пакеты проходок (3 000 ₽ → 11 000 бонусов)
                      {hasPending ? ` · ${pendingPacks.length} ждут подтверждения` : ` · обработано ${packs.length}`}
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {showPacksModal && (
                    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
                      <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl shadow-2xl flex flex-col max-h-[80vh]">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
                          <div className="text-sm font-bold text-white flex items-center gap-2">
                            <Flame className="w-4 h-4 text-[#D4AF37]" />
                            <span>Пакеты проходок</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowPacksModal(false)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="overflow-y-auto p-3 space-y-2 min-h-0">
                          {packs.map((p: any) => {
                            const isPending = p.status === 'pending_verification' || p.status === 'pending';
                            return (
                      <div
                        key={p.id}
                        onClick={() => openPackProfile(p)}
                        className={`p-2.5 rounded-xl space-y-1.5 border cursor-pointer hover:border-[#D4AF37]/45 transition-colors ${
                          isPending ? 'bg-amber-500/10 border-amber-500/45' : 'bg-black/30 border-white/5'
                        }`}
                        title="Открыть карточку участника"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-white font-semibold truncate">
                            {p.user_name} <span className="text-neutral-500">{p.user_contact}</span>
                          </span>
                                  <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold shrink-0 ${
                                    p.status === 'confirmed' ? 'bg-emerald-500/20 text-emerald-400'
                                    : p.status === 'rejected' ? 'bg-red-500/20 text-red-400'
                                    : 'bg-amber-500/20 text-amber-400'
                                  }`}>
                                    {p.status === 'confirmed' ? '✅ подтверждён' : p.status === 'rejected' ? '❌ отклонён' : '⏳ на проверке'}
                                  </span>
                                </div>
                        <div className="text-[10px] text-neutral-400">
                          🎫 {p.passes_count} проходок · 💰 {Number(p.amount_rub).toLocaleString('ru-RU')} ₽ · 🎁 {Number(p.bonuses_awarded).toLocaleString('ru-RU')} бонусов · 🆔 #{p.id} · {new Date(p.created_at).toLocaleDateString('ru-RU')}
                        </div>
                        <div className="text-[10px] flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F3E5AB] font-bold">
                            сейчас бонусов: {Number(p.user_pnc_balance || 0).toLocaleString('ru-RU')}
                          </span>
                          <span className="text-neutral-500">
                            ≈ {Math.floor(Number(p.user_pnc_balance || 0) / 1000)} бесплатн. посещений
                          </span>
                          {p.receipt_url && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setSelectedReceipt(p.receipt_url); }}
                              className="ml-auto shrink-0 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] text-neutral-300 hover:border-[#D4AF37]/50 hover:text-[#F3E5AB] cursor-pointer"
                              title="Открыть чек"
                            >
                              📎 Чек
                            </button>
                          )}
                        </div>
                        {isPending && (
                          <div className="flex gap-2 pt-1" onClick={e => e.stopPropagation()}>
                                    <button
                                      type="button"
                                      onClick={() => handleApprovePack(p.id)}
                                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      ✅ Подтвердить и начислить
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRejectPack(p.id)}
                                      className="py-1.5 px-3 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      ❌
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Sub-tabs: ⏳ Ожидают проверки vs ✅ Подтвержденные */}
            <div className="flex gap-2 p-1.5 bg-black/50 rounded-2xl border border-white/10 mb-3">
              <button
                type="button"
                onClick={() => setPaymentsSubTab('pending')}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  pendingBookings.length > 0
                    ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/30 font-black animate-pulse'
                    : paymentsSubTab === 'pending'
                    ? 'bg-white/10 text-white font-bold'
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
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400">Билетов:</span>
                        <span className={`font-bold ${(b.ticket_count || 1) > 1 ? 'text-amber-400' : 'text-white'}`}>
                          🎟️ {b.ticket_count || 1} шт
                        </span>
                      </div>
                      {b.second_guest_name && (
                        <div className="flex justify-between text-neutral-300 text-xs">
                          <span className="text-neutral-400">Второй гость:</span>
                          <span className="text-[#F3E5AB] font-semibold">{b.second_guest_name}</span>
                        </div>
                      )}
                      {b.ticket_count && b.ticket_count > 1 && !b.second_guest_user_id && (
                        <div className="mt-1.5 p-2 rounded-xl bg-red-500/10 border border-red-500/30 space-y-2">
                          <div className="text-[10px] font-bold text-red-300">
                            ⚠️ Оплачено {b.ticket_count} билета, второй участник не указан
                          </div>
                          {guestPickerBookingId === b.id ? (
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={guestSearch}
                                onChange={(e) => setGuestSearch(e.target.value)}
                                placeholder="Поиск участника (имя, ниша, @username)"
                                className="w-full px-2.5 py-2 rounded-lg bg-black/60 border border-white/10 text-[11px] text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37]"
                              />
                              <div className="max-h-44 overflow-y-auto space-y-1">
                                {guestOptions(b).map((g) => (
                                  <button
                                    key={g.id}
                                    type="button"
                                    onClick={() => handleApprove(b.id, g.id)}
                                    className="w-full text-left px-2 py-1.5 rounded-lg bg-white/5 hover:bg-[#D4AF37]/15 border border-white/5 text-[11px] text-white hover:text-[#F3E5AB] transition-all cursor-pointer"
                                  >
                                    {g.full_name}
                                    <span className="text-neutral-500"> {g.niche ? `· ${g.niche}` : (g.username ? `· @${g.username}` : '')}</span>
                                  </button>
                                ))}
                                {guestOptions(b).length === 0 && (
                                  <div className="text-[10px] text-neutral-500 py-2 text-center">Под этот запрос никого не нашлось</div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setGuestPickerBookingId(null)}
                                className="text-[10px] text-neutral-400 hover:text-white cursor-pointer"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openGuestPicker(b.id)}
                              className="w-full py-2 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-bold hover:bg-[#D4AF37]/25 transition-all cursor-pointer"
                            >
                              Указать второго и подтвердить оплату
                            </button>
                          )}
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

                    {renderTicketsEditor(b, 'pending')}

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
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400">Билетов:</span>
                        <span className={`font-bold ${(b.ticket_count || 1) > 1 ? 'text-amber-400' : 'text-white'}`}>
                          🎟️ {b.ticket_count || 1} шт
                        </span>
                      </div>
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

                    {renderTicketsEditor(b, 'confirmed')}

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

          {/* Manual income entry (available right in analytics) */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#14161A] border border-white/5">
            <span className="text-[11px] text-neutral-400">
              Учёт доходов: авто-SBP суммируется, можно добавить вручную
            </span>
            <button
              type="button"
              onClick={() => setShowManualIncomeModal(true)}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-[#D4AF37]/20 hover:opacity-95 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Внести доход</span>
            </button>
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
                  <div className="text-[10px] text-emerald-400 font-semibold">
                    Конверсия: {analyticsData.avgCheckRub ? `${analyticsData.avgCheckRub.toLocaleString('ru-RU')} ₽ чек` : '0 ₽ чек'} · {analyticsData.conversionRate}% в оплату
                  </div>
                  {(analyticsData.manualRevenueRub ?? 0) > 0 && (
                    <div className="text-[10px] text-neutral-400">
                      в т.ч. вручную: {(analyticsData.manualRevenueRub ?? 0).toLocaleString('ru-RU')} ₽ ({analyticsData.manualTickets ?? 0} бил.)
                    </div>
                  )}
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
                  <div className="text-[10px] text-emerald-400 font-semibold">
                    Конверсия: {analyticsData.uniqueVisitRate ?? 0}% уникальных ({analyticsData.uniqueVisitors})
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
                  <div className="text-[10px] text-emerald-400 font-semibold">
                    Конверсия: {analyticsData.signupRate ?? 0}% из визитов
                  </div>
                </div>

                {/* Lottery tickets claimed — по выбранному периоду */}
                <div className="p-3.5 rounded-2xl bg-[#14161A] border border-white/5 space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                    🎰 Лотерейные билеты
                  </div>
                  <div className="text-lg font-black text-amber-400">
                    {analyticsData.raffleTicketsPeriod ?? 0}{' '}
                    <span className="text-xs font-normal text-neutral-400">
                      {analyticsPeriod === 'today' ? 'сегодня'
                        : analyticsPeriod === 'yesterday' ? 'вчера'
                        : analyticsPeriod === '7days' ? 'за 7 дней'
                        : analyticsPeriod === '30days' ? 'за 30 дней'
                        : 'за всё время'}
                    </span>
                  </div>
                  <div className="text-[10px] text-neutral-400 font-semibold">
                    сегодня {analyticsData.raffleTicketsToday ?? 0} · неделя {analyticsData.raffleTicketsWeek ?? 0} · всего {analyticsData.raffleTicketsTotal ?? 0}
                  </div>
                </div>

                {/* Residents (completed onboarding) — по выбранному периоду */}
                <div className="p-3.5 rounded-2xl bg-[#14161A] border border-white/5 space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                    📝 Анкеты (резиденты)
                  </div>
                  <div className="text-lg font-black text-emerald-400">
                    +{analyticsData.residentsPeriod ?? 0}{' '}
                    <span className="text-xs font-normal text-neutral-400">
                      {analyticsPeriod === 'today' ? 'сегодня'
                        : analyticsPeriod === 'yesterday' ? 'вчера'
                        : analyticsPeriod === '7days' ? 'за 7 дней'
                        : analyticsPeriod === '30days' ? 'за 30 дней'
                        : 'за всё время'}
                    </span>
                  </div>
                  <div className="text-[10px] text-neutral-400 font-semibold">
                    сегодня {analyticsData.residentsToday ?? 0} · 7 дней {analyticsData.residentsWeek ?? 0} · всего {analyticsData.residentsTotal ?? 0}
                  </div>
                </div>
              </div>

              {/* Оплачено баллами с рефералов / бесплатные проходки */}
              <div className="p-4 rounded-2xl bg-[#14161A] border border-white/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-[#D4AF37]" />
                    <span>Оплата не деньгами</span>
                  </div>
                  <span className="text-[10px] text-neutral-500">за выбранный период</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#0D0F12] border border-[#D4AF37]/20 space-y-0.5">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                      🎁 Баллами с рефералов
                    </div>
                    <div className="text-base font-black text-[#D4AF37]">
                      {analyticsData.bonusPaidBookings ?? 0} <span className="text-[10px] font-normal text-neutral-400">чел.</span>
                    </div>
                    <div className="text-[10px] text-neutral-400">
                      {analyticsData.bonusPaidTickets ?? 0} бил. · списано {(analyticsData.bonusPncSpent ?? 0).toLocaleString('ru-RU')} бонусов
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0D0F12] border border-white/5 space-y-0.5">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                      🏆 Проходка победителя
                    </div>
                    <div className="text-base font-black text-white">
                      {analyticsData.freePassBookings ?? 0} <span className="text-[10px] font-normal text-neutral-400">чел.</span>
                    </div>
                    <div className="text-[10px] text-neutral-400">
                      бесплатно, не считается в выручке
                    </div>
                  </div>
                </div>

                {(analyticsData.bonusPaidList?.length ?? 0) > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    {analyticsData.bonusPaidList!.map((p) => {
                      const dd = p.event_date ? p.event_date.slice(8, 10) + '.' + p.event_date.slice(5, 7) : '—';
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-2 rounded-lg bg-white/[0.03] border border-white/5"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="truncate text-white font-semibold">{p.full_name || p.username || `id ${p.user_id}`}</span>
                            {p.username ? <span className="text-neutral-500 shrink-0">@{p.username}</span> : null}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-neutral-500">{dd}</span>
                            <span
                              className={
                                'px-2 py-0.5 rounded-full text-[9px] font-bold border ' +
                                (p.payment_method === 'bonus_1000'
                                  ? 'bg-[#D4AF37]/15 text-[#F3E5AB] border-[#D4AF37]/40'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-400/40')
                              }
                            >
                              {p.payment_method === 'bonus_1000' ? '1 000 бонусов' : 'приз'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[11px] text-neutral-500">
                    За этот период оплат баллами и призовых проходок не было.
                  </div>
                )}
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

      {/* TAB: PARTNERS (подарочные сертификаты по QR) */}
      {tab === 'partners' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#181B20] border border-white/10 space-y-3">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Handshake className="w-4 h-4 text-[#D4AF37]" /> Создать партнёра
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={pForm.name} onChange={e => setPForm(p => ({ ...p, name: e.target.value }))} placeholder="Название (напр. Студия красоты)" className="col-span-2 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-neutral-500" />
              <input value={pForm.direction} onChange={e => setPForm(p => ({ ...p, direction: e.target.value }))} placeholder="Направление" className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-neutral-500" />
              <input value={pForm.contact} onChange={e => setPForm(p => ({ ...p, contact: e.target.value }))} placeholder="Контакт (@username)" className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-neutral-500" />
              <input type="number" value={pForm.monthlyQuota} onChange={e => setPForm(p => ({ ...p, monthlyQuota: Number(e.target.value) }))} placeholder="Сертификатов/мес" className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-neutral-500" />
              <button onClick={handleCreatePartner} className="rounded-lg bg-[#D4AF37] text-black text-xs font-bold py-2 active:scale-[0.98] cursor-pointer">+ Добавить</button>
            </div>
          </div>

          {partners.length === 0 && (
            <div className="p-6 text-center rounded-2xl bg-[#181B20]/40 border border-dashed border-white/10 text-neutral-400 text-xs">Пока нет партнёров.</div>
          )}

          <div className="space-y-2">
            {partners.map(p => (
              <div key={p.id} className={`p-3 rounded-2xl border ${p.status === 'pending' ? 'bg-amber-950/30 border-amber-500/40' : 'bg-[#181B20] border-white/10'} space-y-2`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{p.name}</div>
                    <div className="text-[10px] text-neutral-400">{p.direction || '—'}{p.contact ? ` · ${p.contact}` : ''}</div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${p.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : p.status === 'pending' ? 'bg-amber-500/20 text-amber-300' : 'bg-red-500/20 text-red-300'}`}>
                    {p.status === 'active' ? 'активен' : p.status === 'pending' ? 'заявка' : 'отклонён'}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-neutral-400">Лимит/мес: <b className="text-white">{p.monthly_quota}</b></span>
                  <span className="text-neutral-400">Погашено: <b className="text-white">{p.used_this_month}</b></span>
                  <span className="text-neutral-400">Осталось: <b className={p.remaining > 0 ? 'text-emerald-400' : 'text-red-400'}>{p.remaining}</b></span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {p.status === 'pending' && (
                    <button onClick={() => handleApprovePartner(p.id, Number(window.prompt('Сколько сертификатов в месяц выделить?', '100')) || 0)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold active:scale-[0.98] cursor-pointer">✅ Подтвердить</button>
                  )}
                  {p.qr_token && (
                    <button onClick={() => showPartnerQR(p)} className="px-2.5 py-1.5 rounded-lg bg-[#2AABEE] text-white text-[11px] font-bold active:scale-[0.98] cursor-pointer">📱 QR</button>
                  )}
                  <button onClick={() => handleAddPartnerQuota(p)} className="px-2.5 py-1.5 rounded-lg bg-white/10 text-white text-[11px] font-bold active:scale-[0.98] cursor-pointer">+ Сертификаты</button>
                  <button onClick={() => handleDeletePartner(p.id)} className="px-2.5 py-1.5 rounded-lg bg-red-500/20 text-red-300 text-[11px] font-bold active:scale-[0.98] cursor-pointer">🗑</button>
                </div>
              </div>
            ))}
          </div>

          {partnerQR && (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 p-4" onClick={() => setPartnerQR(null)}>
              <div className="w-full max-w-xs bg-[#121418] border border-[#D4AF37]/50 rounded-2xl p-5 text-center space-y-3" onClick={e => e.stopPropagation()}>
                <div className="text-sm font-bold text-white">QR партнёра: {partnerQR.name}</div>
                <img src={partnerQR.dataUrl} alt="QR" className="w-64 h-64 mx-auto rounded-xl bg-white p-2" />
                <div className="text-[10px] text-neutral-400 break-all">{partnerQR.url}</div>
                <div className="flex gap-2">
                  <a href={partnerQR.dataUrl} download={`partner-${partnerQR.name}.png`} className="flex-1 py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-bold">Скачать PNG</a>
                  <button onClick={() => setPartnerQR(null)} className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-bold">Закрыть</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: REFERRAL ANALYTICS */}
      {tab === 'referrals' && (
        <div className="space-y-4">
          {/* Summary Metric Cards with Conversion */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 text-center space-y-1">
              <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-wider">
                Всего приглашений
              </span>
              <span className="text-xl font-black text-[#F3E5AB]">
                {referralStats?.total_invites || 0}
              </span>
              <span className="text-[9px] text-neutral-500 block truncate">
                перешли по реф-ссылкам
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#181B20] border border-emerald-500/30 text-center space-y-1">
              <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-wider">
                Оплативших
              </span>
              <span className="text-xl font-black text-emerald-400">
                {referralStats?.paying_referrals || 0}
              </span>
              <span className="text-[9px] text-neutral-500 block truncate">
                купили билеты
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#181B20] border border-sky-500/30 text-center space-y-1">
              <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-wider">
                Конверсия
              </span>
              <span className="text-xl font-black text-sky-400">
                {referralStats?.total_invites && referralStats.total_invites > 0
                  ? ((referralStats.paying_referrals / referralStats.total_invites) * 100).toFixed(1)
                  : '0.0'}%
              </span>
              <span className="text-[9px] text-neutral-500 block truncate">
                в покупку выезда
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
                          {(() => {
                            const paidCount = inviter.invitees?.filter((i: any) => i.has_paid).length || (inviter as any).paid_invitees_count || 0;
                            const conv = inviter.invitees_count > 0 ? ((paidCount / inviter.invitees_count) * 100).toFixed(0) : '0';
                            return (
                              <div className="flex flex-col items-end gap-0.5">
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
                                  👥 {inviter.invitees_count} чел
                                </span>
                                <span className="text-[9px] font-semibold text-emerald-400">
                                  💳 {paidCount} опл. ({conv}%)
                                </span>
                              </div>
                            );
                          })()}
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

      {/* TAB: DAILY FINANCES & REVENUE DYNAMICS */}
      {tab === 'finances' && (
        <div className="space-y-4">
          {/* Header KPI cards: доходы / расходы / прибыль */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 rounded-2xl bg-[#181B20] border border-emerald-500/30 text-center space-y-1">
              <span className="text-[9px] uppercase font-bold text-neutral-400 block tracking-wider">Доходы</span>
              <span className="text-lg font-black text-emerald-400">
                {(financesData?.summary?.total_revenue || 0).toLocaleString('ru-RU')} ₽
              </span>
              <span className="text-[9px] text-neutral-500 block">
                {financesData?.summary?.total_tickets || 0} бил.
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[#181B20] border border-red-500/30 text-center space-y-1">
              <span className="text-[9px] uppercase font-bold text-neutral-400 block tracking-wider">Расходы</span>
              <span className="text-lg font-black text-red-400">
                {(financesData?.summary?.total_expenses || 0).toLocaleString('ru-RU')} ₽
              </span>
              <span className="text-[9px] text-neutral-500 block">
                за период
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[#181B20] border border-[#D4AF37]/50 text-center space-y-1">
              <span className="text-[9px] uppercase font-bold text-neutral-400 block tracking-wider">Прибыль</span>
              <span className={`text-lg font-black ${(financesData?.summary?.total_profit || 0) >= 0 ? 'text-[#F3E5AB]' : 'text-red-400'}`}>
                {(financesData?.summary?.total_profit || 0).toLocaleString('ru-RU')} ₽
              </span>
              <span className="text-[9px] text-neutral-500 block">
                доходы − расходы
              </span>
            </div>
          </div>

          {/* Период */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {([
              { id: 'today', label: 'Сегодня' },
              { id: '7days', label: '7 дней' },
              { id: '30days', label: '30 дней' },
              { id: 'all', label: 'Всё время' }
            ] as const).map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setFinancePeriod(p.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  financePeriod === p.id
                    ? 'bg-[#D4AF37] text-black shadow-md'
                    : 'bg-white/5 text-neutral-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Авто СБП vs вручную */}
          <div className="p-3 rounded-2xl bg-[#181B20] border border-white/10 flex items-center justify-between gap-3">
            <div className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider">
              СБП / Вручную
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="text-emerald-400">
                СБП: {(financesData?.summary?.total_auto_amount || 0).toLocaleString('ru-RU')} ₽
                <span className="text-[10px] text-neutral-500 font-normal"> ({financesData?.summary?.total_auto_tickets || 0})</span>
              </span>
              <span className="text-[#D4AF37]">
                Ручн: {(financesData?.summary?.total_manual_amount || 0).toLocaleString('ru-RU')} ₽
                <span className="text-[10px] text-neutral-500 font-normal"> ({financesData?.summary?.total_manual_tickets || 0})</span>
              </span>
            </div>
          </div>

          {/* Actions + expense categories */}
          <div className="p-4 rounded-2xl bg-[#181B20] border border-white/10 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <span>💰</span>
                  <span>Доходы и расходы</span>
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Автоучёт оплат + ручные доходы и расходы по категориям
                </p>
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowManualIncomeModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-[11px] font-extrabold flex items-center gap-1 shadow-lg shadow-[#D4AF37]/20 hover:opacity-95 transition-all cursor-pointer"
                >
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                  <span>Доход</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setExpenseAmount(0); setShowExpenseModal(true); }}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-500 to-red-700 text-white text-[11px] font-extrabold flex items-center gap-1 shadow-lg shadow-red-500/20 hover:opacity-95 transition-all cursor-pointer"
                >
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                  <span>Расход</span>
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider">Расходы по категориям</span>
                <span className="text-[10px] text-red-400 font-bold">
                  −{(financesData?.summary?.total_expenses || 0).toLocaleString('ru-RU')} ₽
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(financesData?.expense_by_category || []).map((c: any) => (
                  <span key={c.category} className="px-2 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-[10px] text-red-300 font-semibold">
                    {c.category}: {Number(c.total || 0).toLocaleString('ru-RU')} ₽
                  </span>
                ))}
                {(!financesData?.expense_by_category || financesData.expense_by_category.length === 0) && (
                  <span className="text-[10px] text-neutral-500">За период расходов нет</span>
                )}
              </div>

              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={e => setNewCategoryName(e.target.value)}
                  placeholder="Новая категория (аренда, шашлык, реклама…)"
                  className="flex-1 min-w-0 bg-black/60 text-[11px] text-white px-2.5 py-1.5 rounded-lg border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer"
                >
                  Добавить
                </button>
              </div>

              {(financesData?.categories || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {(financesData?.categories || []).filter((c: any) => c.kind !== 'income').map((c: any) => (
                    <span key={c.id} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] text-neutral-300 flex items-center gap-1">
                      {c.name}
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(c.id)}
                        className="text-neutral-500 hover:text-red-400 cursor-pointer"
                        title="Удалить категорию"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Separate income dynamics chart (отдельная динамика доходов) */}
          <div className="p-4 rounded-2xl bg-[#14161A] border border-white/5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Динамика доходов по дням</span>
              </div>
              <span className="text-[10px] text-neutral-500">
                Всего: {(financesData?.summary?.total_revenue || 0).toLocaleString('ru-RU')} ₽
              </span>
            </div>

            {(() => {
              const raw = financesData?.daily;
              if (financesLoading) {
                return (
                  <div className="h-36 flex items-center justify-center text-xs text-neutral-500">
                    Загрузка динамики доходов...
                  </div>
                );
              }
              if (!raw || raw.length === 0) {
                return (
                  <div className="h-36 flex items-center justify-center text-xs text-neutral-500">
                    Нет данных для построения графика
                  </div>
                );
              }

              // Oldest -> newest for a left-to-right trend
              const series = [...raw]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((d) => {
                  const parts = String(d.date).split('-');
                  const label = parts.length === 3 ? `${parts[2]}.${parts[1]}` : d.date;
                  return {
                    label,
                    auto: Number(d.auto_amount_rub) || 0,
                    manual: Number(d.manual_amount_rub) || 0
                  };
                });

              const width = 320;
              const height = 120;
              const padX = 16;
              const padTop = 18;
              const padBottom = 24;
              const chartW = width - padX * 2;
              const chartH = height - padTop - padBottom;

              const maxVal = Math.max(1, ...series.flatMap((d) => [d.auto, d.manual]));
              const stepX = series.length > 1 ? chartW / (series.length - 1) : chartW;

              const buildPoints = (key: 'auto' | 'manual') =>
                series.map((d, i) => ({
                  x: padX + i * stepX,
                  y: padTop + chartH - (d[key] / maxVal) * chartH,
                  value: d[key],
                  label: d.label
                }));

              const buildPath = (pts: { x: number; y: number }[]) =>
                pts.reduce((acc, pt, i, arr) => {
                  if (i === 0) return `M ${pt.x},${pt.y}`;
                  const prev = arr[i - 1];
                  const cp1x = prev.x + (pt.x - prev.x) / 2;
                  const cp2x = prev.x + (pt.x - prev.x) / 2;
                  return `${acc} C ${cp1x},${prev.y} ${cp2x},${pt.y} ${pt.x},${pt.y}`;
                }, '');

              const autoPts = buildPoints('auto');
              const manualPts = buildPoints('manual');
              const autoPath = buildPath(autoPts);
              const manualPath = buildPath(manualPts);
              const autoArea =
                autoPts.length > 0
                  ? `${autoPath} L ${autoPts[autoPts.length - 1].x},${padTop + chartH} L ${autoPts[0].x},${padTop + chartH} Z`
                  : '';

              const fmtAmount = (n: number) =>
                n >= 1000 ? `${(Math.round(n / 100) / 10).toLocaleString('ru-RU')}к` : `${n}`;
              const labelEvery = (i: number) =>
                series.length <= 8 || i % Math.ceil(series.length / 6) === 0 || i === series.length - 1;

              return (
                <div className="w-full overflow-hidden">
                  {/* Legend: separate accounting of auto vs manual */}
                  <div className="flex items-center gap-4 mb-1 text-[10px] font-semibold">
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <span className="w-3 h-0.5 rounded bg-[#34D399] inline-block" /> Авто-СБП
                    </span>
                    <span className="flex items-center gap-1.5 text-[#F3E5AB]">
                      <span className="w-3 h-0.5 rounded bg-[#D4AF37] inline-block" /> Вручную (отдельный учёт)
                    </span>
                  </div>

                  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36">
                    <defs>
                      <linearGradient id="revenueAutoGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34D399" stopOpacity="0.30" />
                        <stop offset="100%" stopColor="#34D399" stopOpacity="0.0" />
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

                    {/* Auto SBP: area + solid line */}
                    <path d={autoArea} fill="url(#revenueAutoGradient)" />
                    <path d={autoPath} fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />

                    {/* Manual: dashed gold line */}
                    <path d={manualPath} fill="none" stroke="#D4AF37" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 3" />

                    {/* Manual points + value labels */}
                    {manualPts.map((pt, i) => (
                      <g key={`m${i}`}>
                        <circle cx={pt.x} cy={pt.y} r="3.2" fill="#14161A" stroke="#D4AF37" strokeWidth="2" />
                        {pt.value > 0 && (
                          <text x={pt.x} y={pt.y - 6} textAnchor="middle" fill="#F3E5AB" fontSize="8" fontWeight="bold">
                            {fmtAmount(pt.value)}
                          </text>
                        )}
                      </g>
                    ))}

                    {/* Auto points + x-axis labels */}
                    {autoPts.map((pt, i) => (
                      <g key={`a${i}`}>
                        <circle cx={pt.x} cy={pt.y} r="3.2" fill="#14161A" stroke="#34D399" strokeWidth="2" />
                        {pt.value > 0 && (
                          <text x={pt.x} y={pt.y - 6} textAnchor="middle" fill="#6EE7B7" fontSize="8" fontWeight="bold">
                            {fmtAmount(pt.value)}
                          </text>
                        )}
                        {labelEvery(i) && (
                          <text x={pt.x} y={padTop + chartH + 15} textAnchor="middle" fill="#71717A" fontSize="8">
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

          {/* Daily dynamics timeline */}
          <div className="p-4 rounded-3xl bg-[#181B20] border border-white/10 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
                Динамика доходов по дням
              </h3>
              <button
                type="button"
                onClick={loadFinances}
                className="text-neutral-400 hover:text-white p-1 cursor-pointer"
                title="Обновить"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${financesLoading ? 'animate-spin text-[#D4AF37]' : ''}`} />
              </button>
            </div>

            {financesLoading ? (
              <div className="p-6 text-center text-xs text-neutral-400">
                Загрузка динамики доходов...
              </div>
            ) : (!financesData?.daily || financesData.daily.length === 0) ? (
              <div className="p-6 text-center text-xs text-neutral-400">
                Пока нет подтвержденных оплат в базе.
              </div>
            ) : (
              <div className="space-y-3">
                {financesData.daily.map((day: any) => (
                  <div
                    key={day.date}
                    className="p-3.5 rounded-2xl bg-black/40 border border-white/5 space-y-2 hover:border-[#D4AF37]/30 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white bg-white/10 px-2.5 py-1 rounded-lg">
                          📅 {day.date}
                        </span>
                        <span className="text-xs text-neutral-400">
                          Всего: <b className="text-white">{day.total_tickets}</b> бил.
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-[#F3E5AB]">
                          +{day.total_amount_rub.toLocaleString('ru-RU')} ₽
                        </div>
                        {day.expense_amount_rub > 0 && (
                          <div className="text-[10px] font-bold text-red-400">
                            −{day.expense_amount_rub.toLocaleString('ru-RU')} ₽ · прибыль {day.profit_rub.toLocaleString('ru-RU')} ₽
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-white/5">
                      <div className="p-2 rounded-xl bg-black/50 border border-emerald-500/20 text-neutral-300">
                        <span className="text-[10px] text-emerald-400 font-bold block uppercase">💳 СБП (Авто)</span>
                        <span className="font-bold text-white">{day.auto_amount_rub.toLocaleString('ru-RU')} ₽</span>
                        <span className="text-[10px] text-neutral-400 ml-1">({day.auto_tickets_count} бил.)</span>
                      </div>
                      <div className="p-2 rounded-xl bg-black/50 border border-[#D4AF37]/20 text-neutral-300">
                        <span className="text-[10px] text-[#D4AF37] font-bold block uppercase">💵 Вручную</span>
                        <span className="font-bold text-white">{day.manual_amount_rub.toLocaleString('ru-RU')} ₽</span>
                        <span className="text-[10px] text-neutral-400 ml-1">({day.manual_tickets_count} бил.)</span>
                      </div>
                    </div>

                    {/* Manual Entries List for this day */}
                    {day.expense_entries && day.expense_entries.length > 0 && (
                      <div className="pt-2 space-y-1.5">
                        <span className="text-[10px] uppercase font-bold text-red-400 tracking-wider block">
                          Расходы ({day.expense_entries.length}):
                        </span>
                        {day.expense_entries.map((entry: any) => (
                          <div
                            key={entry.id}
                            className="p-2 rounded-xl bg-[#14161A] border border-red-500/20 flex items-center justify-between text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-semibold text-white flex items-center gap-1.5">
                                <span>{entry.category || 'Без категории'}</span>
                                <span className="text-red-400 font-bold">−{entry.amount_rub} ₽</span>
                              </div>
                              {entry.description && (
                                <div className="text-[10px] text-neutral-400 truncate mt-0.5">
                                  {entry.description}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteManualIncome(entry.id)}
                              className="p-1 rounded-lg hover:bg-red-500/20 text-neutral-500 hover:text-red-400 transition-colors shrink-0 cursor-pointer"
                              title="Удалить запись"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {day.manual_entries && day.manual_entries.length > 0 && (
                      <div className="pt-2 space-y-1.5">
                        <span className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider block">
                          Внесённые вручную платежи ({day.manual_entries.length}):
                        </span>
                        {day.manual_entries.map((entry: any) => (
                          <div
                            key={entry.id}
                            className="p-2 rounded-xl bg-[#14161A] border border-white/5 flex items-center justify-between text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-semibold text-white flex items-center gap-1.5">
                                <span>{entry.payment_method || 'Наличные'}</span>
                                <span className="text-[#D4AF37] font-bold">+{entry.amount_rub} ₽</span>
                                <span className="text-[10px] text-neutral-400">({entry.tickets_count} бил.)</span>
                              </div>
                              {entry.description && (
                                <div className="text-[10px] text-neutral-400 truncate mt-0.5">
                                  {entry.description}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteManualIncome(entry.id)}
                              className="p-1 rounded-lg hover:bg-red-500/20 text-neutral-500 hover:text-red-400 transition-colors shrink-0 cursor-pointer"
                              title="Удалить запись"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EVENTS CRUD */}
      {tab === 'events' && (
        <div className="space-y-3">
          {/* Афиша и новости: публикация и управление разделами */}
          <div className="p-4 rounded-2xl bg-[#14161A] border border-[#D4AF37]/30 space-y-3">
            <div className="text-xs font-bold text-[#F3E5AB] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span>Афиша и новости</span>
            </div>

            <form onSubmit={handlePublishAfisha} className="space-y-2">
              <div className="flex gap-2">
                {(['event', 'news'] as const).map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAfForm(f => ({ ...f, kind: k }))}
                    className={`flex-1 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                      afForm.kind === k ? 'bg-[#D4AF37] text-black' : 'bg-white/5 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {k === 'event' ? '🎪 В афишу' : '📰 В новости'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={afForm.title}
                onChange={(e) => setAfForm(f => ({ ...f, title: e.target.value }))}
                placeholder={afForm.kind === 'news' ? 'Заголовок новости' : 'Название события'}
                className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37]"
              />
              <textarea
                value={afForm.content}
                onChange={(e) => setAfForm(f => ({ ...f, content: e.target.value }))}
                placeholder="Текст (поддерживается перенос строк)"
                rows={3}
                className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37] resize-y"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  value={afForm.event_date}
                  onChange={(e) => setAfForm(f => ({ ...f, event_date: e.target.value }))}
                  className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
                <input
                  type="url"
                  value={afForm.telegram_link}
                  onChange={(e) => setAfForm(f => ({ ...f, telegram_link: e.target.value }))}
                  placeholder="Ссылка (t.me/...)"
                  className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <button
                type="submit"
                disabled={afSaving}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {afSaving ? 'Публикуем…' : 'Опубликовать'}
              </button>
            </form>

            {afishaPosts.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] uppercase font-bold text-neutral-500">Опубликовано ({afishaPosts.length})</div>
                {afishaPosts.slice(0, 20).map(p => (
                  <div key={p.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-black/40 border border-white/5">
                    <div className="min-w-0">
                      <div className="text-[11px] text-white font-semibold truncate">{p.title || (p.content || '').slice(0, 40) || 'Без заголовка'}</div>
                      <div className="text-[9px] text-neutral-500">
                        {p.kind === 'news' ? '📰 Новости' : '🎪 Афиша'}
                        {p.event_date ? ` · ${p.event_date}` : ''}
                        {p.created_at ? ` · ${new Date(p.created_at).toLocaleDateString('ru-RU')}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAfisha(p.id)}
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 shrink-0 cursor-pointer"
                      title="Удалить"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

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
                          {u.bonus_balance} <span className="text-[10px] text-neutral-400">бонусов</span>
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
                        <span>✏️ Баланс бонусов</span>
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
      {tab === 'partners' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 space-y-2.5">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">➕ Новый партнёр</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                value={pForm.name}
                onChange={e => setPForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Название (студия красоты…)"
                className="bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              />
              <input
                value={pForm.direction}
                onChange={e => setPForm(f => ({ ...f, direction: e.target.value }))}
                placeholder="Направление"
                className="bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              />
              <input
                value={pForm.contact}
                onChange={e => setPForm(f => ({ ...f, contact: e.target.value }))}
                placeholder="Контакт @username / телефон"
                className="bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={pForm.monthlyQuota}
                onChange={e => setPForm(f => ({ ...f, monthlyQuota: Number(e.target.value) || 0 }))}
                placeholder="Сертификатов в месяц"
                className="bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleCreatePartner}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-extrabold hover:opacity-95 cursor-pointer"
            >
              Создать партнёра и выдать QR
            </button>
          </div>

          {partners.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#14161A] border border-white/5 text-center text-xs text-neutral-400">
              Партнёров пока нет. Создайте первого — и получите его QR-код.
            </div>
          ) : (
            partners.map((p: any) => (
              <div key={p.id} className="p-4 rounded-2xl bg-[#14161A] border border-white/10 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{p.name}</div>
                    <div className="text-[11px] text-neutral-400 truncate">
                      {p.direction || 'Направление не указано'}{p.contact ? ` · ${p.contact}` : ''}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                    p.status === 'active' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : p.status === 'pending' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-white/10 text-neutral-400 border border-white/10'
                  }`}>
                    {p.status === 'active' ? 'Активен' : p.status === 'pending' ? 'Заявка' : p.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-black/50 border border-white/5">
                    <div className="text-[9px] uppercase text-neutral-500 font-bold">Лимит/мес</div>
                    <div className="text-sm font-black text-white">{p.monthly_quota}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-black/50 border border-white/5">
                    <div className="text-[9px] uppercase text-neutral-500 font-bold">Использовано</div>
                    <div className="text-sm font-black text-[#D4AF37]">{p.used_this_month}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-black/50 border border-white/5">
                    <div className="text-[9px] uppercase text-neutral-500 font-bold">Осталось</div>
                    <div className={`text-sm font-black ${p.remaining > 0 ? 'text-emerald-400' : 'text-red-400'}`}>{p.remaining}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {p.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        const quota = Number(window.prompt(`Сколько сертификатов в месяц выдать партнёру «${p.name}»?`, '100'));
                        if (quota > 0) handleApprovePartner(p.id, quota);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                    >
                      ✅ Подтвердить
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => showPartnerQR(p)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37] text-black text-[11px] font-bold cursor-pointer"
                  >
                    📱 QR-код
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPartnerQuota(p)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold cursor-pointer"
                  >
                    + Сертификаты
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePartner(p.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-300 text-[11px] font-bold cursor-pointer"
                  >
                    Удалить
                  </button>
                </div>

                <div className="text-[10px] text-neutral-500">
                  Выдано всего: {p.total_issued} · погашено: {p.total_redeemed} · период: {p.period_start || '—'}
                </div>
              </div>
            ))
          )}

          {partnerQR && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
              onClick={() => setPartnerQR(null)}
            >
              <div
                className="w-full max-w-xs bg-[#121418] border border-[#D4AF37]/50 rounded-2xl p-5 shadow-2xl text-center space-y-3"
                onClick={e => e.stopPropagation()}
              >
                <div className="text-sm font-bold text-white">{partnerQR.name}</div>
                <div className="bg-white p-2 rounded-2xl inline-block">
                  <QrCodeView value={partnerQR.url} size={220} />
                </div>
                <div className="text-[10px] text-neutral-400 break-all">{partnerQR.url}</div>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(partnerQR.url); }}
                  className="w-full py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-extrabold cursor-pointer"
                >
                  Скопировать ссылку
                </button>
                <button
                  type="button"
                  onClick={() => setPartnerQR(null)}
                  className="w-full py-2 rounded-xl bg-white/10 text-neutral-300 text-xs font-bold cursor-pointer"
                >
                  Закрыть
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'broadcast' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#14161A] border border-white/5 space-y-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-[#D4AF37]" />
              <span>Конструктор рассылки в Telegram</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Отправляет сообщение и медиафайл участникам прямо в бот @Pikniki_Sochi_bot с учетом фильтров аудитории.
            </p>

            {/* Audience Filter Selector */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold text-neutral-300">
                1. Выберите сегмент аудитории:
              </label>
              <AppSelect
                value={broadcastAudience}
                onChange={v => setBroadcastAudience(v as any)}
                options={[
                  { value: 'all', label: `👥 Всем участникам (${verifiedResidents.length} чел)` },
                  { value: 'no_onboarding', label: `📝 Только без анкеты (${noOnboardingCount} чел)` },
                  { value: 'all_raw', label: `📣 Всем в боте (${usersList.length} чел)` },
                  { value: 'attended', label: '✅ Тем, кто БЫЛ на пикниках' },
                  { value: 'not_attended', label: '🆕 Тем, кто ЕЩЁ НЕ БЫЛ (новички)' },
                  { value: 'date', label: '📅 Участникам конкретной даты' },
                  { value: 'folder', label: '📁 По выбранной CRM-папке' },
                  { value: 'drivers', label: '🚗 Только водителям (на авто)' },
                  { value: 'podcast', label: '🎙 Готовым к подкасту / интервью' },
                  { value: 'ambassadors', label: '🎤 Амбассадорам' },
                  { value: 'ingame', label: '🎮 Тем, кто в Игре' },
                ]}
              />
            </div>

            {/* If audience is 'date', show event selector */}
            {broadcastAudience === 'date' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-neutral-300">
                  Дата мероприятия:
                </label>
                <AppSelect
                  value={broadcastEventDate}
                  onChange={setBroadcastEventDate}
                  placeholder="-- Выберите пикник --"
                  options={[
                    { value: '', label: '-- Выберите пикник --' },
                    ...events.map(ev => ({ value: ev.date, label: `${ev.date} — ${ev.title}` })),
                  ]}
                />
              </div>
            )}

            {/* If audience is 'folder', show folder selector */}
            {broadcastAudience === 'folder' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-neutral-300">
                  CRM-папка:
                </label>
                <AppSelect
                  value={broadcastFolderId ? String(broadcastFolderId) : ''}
                  onChange={v => setBroadcastFolderId(v ? Number(v) : undefined)}
                  placeholder="-- Выберите папку --"
                  options={[
                    { value: '', label: '-- Выберите папку --' },
                    ...folders.map((f: any) => ({ value: String(f.id), label: f.name })),
                  ]}
                />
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
                  setBroadcastMediaUrl(null);
                  setBroadcastMediaProgress(0);
                  const reader = new FileReader();
                  reader.onload = () => {
                    const b64 = String(reader.result || '');
                    setBroadcastMediaBase64(b64);
                    // Двухшаговая отправка: сразу грузим файл на сервер (с прогрессом)
                    setBroadcastMediaUploading(true);
                    api.adminUploadBroadcastMedia(b64, isVideo ? 'video' : 'photo', setBroadcastMediaProgress)
                      .then(r => setBroadcastMediaUrl(r.media_url))
                      .catch(err => {
                        setBroadcastMediaBase64(null);
                        setBroadcastMediaType(null);
                        alert('Не удалось загрузить файл: ' + (err?.message || 'сбой загрузки'));
                      })
                      .finally(() => setBroadcastMediaUploading(false));
                  };
                  reader.readAsDataURL(file);
                }}
                className="w-full text-xs text-neutral-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#D4AF37]/20 file:text-[#F3E5AB] hover:file:bg-[#D4AF37]/30 cursor-pointer"
              />
              {broadcastMediaBase64 && (
                <div className="space-y-2">
                  <div className="p-2 bg-black/40 rounded-xl border border-white/10 flex items-center justify-between text-xs text-neutral-300">
                    <span>
                      Прикреплен файл: {broadcastMediaType === 'video' ? '📹 Видео' : '🖼 Фото'}
                      {broadcastMediaUploading && <span className="text-[#F3E5AB]"> — загрузка {broadcastMediaProgress}%</span>}
                      {!broadcastMediaUploading && broadcastMediaUrl && <span className="text-emerald-400"> — ✓ загружен</span>}
                    </span>
                    <button
                      onClick={() => {
                        setBroadcastMediaBase64(null);
                        setBroadcastMediaType(null);
                        setBroadcastMediaUrl(null);
                        setBroadcastMediaProgress(0);
                      }}
                      className="text-red-400 hover:text-red-300 text-[10px]"
                    >
                      Удалить
                    </button>
                  </div>
                  {broadcastMediaUploading && (
                    <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] transition-all" style={{ width: `${broadcastMediaProgress}%` }} />
                    </div>
                  )}
                  {/* Media Preview */}
                  <div className="rounded-xl overflow-hidden border border-white/10 bg-black/30">
                    {broadcastMediaType === 'video' ? (
                      <video
                        src={broadcastMediaBase64}
                        controls
                        className="w-full max-h-48 object-contain"
                      />
                    ) : (
                      <img
                        src={broadcastMediaBase64}
                        alt="Превью"
                        className="w-full max-h-48 object-contain"
                      />
                    )}
                  </div>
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
              <div className={`p-3 ${broadcastReport.status === 'processing' ? 'bg-amber-950/70 border-amber-500/50' : broadcastReport.status === 'failed' ? 'bg-red-950/70 border-red-500/50' : 'bg-emerald-950/70 border-emerald-500/50'} border rounded-xl text-xs flex items-center gap-2`}>
                {broadcastReport.status === 'processing' ? (
                  <>
                    <div className="w-4 h-4 border-2 border-amber-400 border-t-transparent rounded-full animate-spin shrink-0" />
                    <span className="text-amber-200">Отправка... доставлено {broadcastReport.sent} из {broadcastReport.total} получателей.</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-emerald-200">Рассылка завершена: доставлено {broadcastReport.sent} из {broadcastReport.total} получателей.{broadcastReport.failed ? ` Не доставлено: ${broadcastReport.failed}.` : ''}</span>
                  </>
                )}
              </div>
            )}
            {/* Автопостинг рассылки */}
            <div className="p-4 rounded-2xl bg-[#14161A] border border-[#D4AF37]/30 space-y-3">
              <div className="text-xs font-bold text-[#F3E5AB] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#D4AF37]" />
                <span>Автопостинг рассылки</span>
              </div>
              <p className="text-[10px] text-neutral-400 leading-snug">
                Задание уходит само в указанное время (по Москве). Можно повторять ежедневно или еженедельно —
                например, напоминание о пикнике каждый четверг в 12:00.
              </p>

              <AppSelect
                value={sched.audience}
                onChange={v => setSched(s => ({ ...s, audience: v }))}
                options={[
                  { value: 'all', label: '👥 Всем участникам (с анкетой)' },
                  { value: 'attended', label: '✅ Тем, кто БЫЛ на пикниках' },
                  { value: 'not_attended', label: '🆕 Тем, кто ЕЩЁ НЕ БЫЛ' },
                  { value: 'date', label: '📅 Участникам конкретной даты' },
                  { value: 'folder', label: '📁 По CRM-папке' },
                  { value: 'drivers', label: '🚗 Только водителям' },
                  { value: 'podcast', label: '🎙 Готовым к подкасту' },
                  { value: 'ambassadors', label: '🎤 Амбассадорам' },
                  { value: 'ingame', label: '🎮 Тем, кто в Игре' },
                  { value: 'no_onboarding', label: '📝 Без анкеты' },
                ]}
              />

              {sched.audience === 'date' && (
                <AppSelect
                  value={sched.eventDate}
                  onChange={v => setSched(s => ({ ...s, eventDate: v }))}
                  placeholder="-- Выберите дату --"
                  options={[
                    { value: '', label: '-- Выберите дату --' },
                    ...events.map(ev => ({ value: ev.date, label: `${ev.date} · ${ev.title}` })),
                  ]}
                />
              )}

              {sched.audience === 'folder' && (
                <AppSelect
                  value={sched.folderId ? String(sched.folderId) : ''}
                  onChange={v => setSched(s => ({ ...s, folderId: v }))}
                  placeholder="-- Выберите папку --"
                  options={[
                    { value: '', label: '-- Выберите папку --' },
                    ...folders.map((f: any) => ({ value: String(f.id), label: f.name })),
                  ]}
                />
              )}

              <textarea
                value={sched.text}
                onChange={e => setSched(s => ({ ...s, text: e.target.value }))}
                placeholder="Текст рассылки…"
                rows={3}
                className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37] resize-y"
              />

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="datetime-local"
                  value={sched.runAt}
                  onChange={e => setSched(s => ({ ...s, runAt: e.target.value }))}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-black/60 border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
                <AppSelect
                  className="w-full sm:w-36"
                  value={sched.repeat}
                  onChange={v => setSched(s => ({ ...s, repeat: v as any }))}
                  options={[
                    { value: 'once', label: 'Один раз' },
                    { value: 'daily', label: 'Каждый день' },
                    { value: 'weekly', label: 'Каждую неделю' },
                  ]}
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 py-2.5 px-3 rounded-xl border border-dashed border-white/20 text-[11px] text-neutral-400 cursor-pointer hover:border-[#D4AF37]/60 text-center">
                  📎 {schedMedia ? (schedMediaUploading ? `Загрузка… ${schedMediaProgress}%` : (schedMediaUrl ? (schedMedia.type === 'video' ? 'Видео загружено ✓' : 'Фото загружено ✓') : (schedMedia.type === 'video' ? 'Видео прикреплено' : 'Фото прикреплено'))) : 'Медиа (необязательно)'}
                  <input type="file" accept="image/*,video/*" className="hidden" onChange={handleSchedMediaChange} />
                </label>
                {schedMedia && (
                  <button
                    type="button"
                    onClick={() => { setSchedMedia(null); setSchedMediaUrl(null); setSchedMediaProgress(0); }}
                    className="px-3 py-2.5 rounded-xl bg-white/5 text-[11px] text-neutral-300 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleCreateSchedule}
                disabled={schedSaving}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black disabled:opacity-50 cursor-pointer"
              >
                {schedSaving ? 'Создаём…' : '🕒 Запланировать рассылку'}
              </button>

              {schedMessage && (
                <p className={`text-[11px] ${schedMessage.isError ? 'text-red-400' : 'text-emerald-400'}`}>{schedMessage.text}</p>
              )}

              {schedules.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] uppercase font-bold text-neutral-500">Задания ({schedules.length})</div>
                  {schedules.map((s: any) => {
                    const nextMsk = s.next_run_at ? new Date(new Date(s.next_run_at).getTime() + 3 * 3600 * 1000).toLocaleString('ru-RU', { timeZone: 'UTC' }) : '—';
                    return (
                      <div key={s.id} className="p-2.5 rounded-xl bg-black/40 border border-white/5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-white font-semibold truncate">
                            {s.audience_title || s.audience} · {s.repeat === 'once' ? '1 раз' : s.repeat === 'daily' ? 'ежедневно' : 'еженедельно'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold shrink-0 ${
                            s.status === 'active' ? 'bg-emerald-500/20 text-emerald-400'
                            : s.status === 'paused' ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-white/10 text-neutral-400'
                          }`}>
                            {s.status === 'active' ? '🟢 активно' : s.status === 'paused' ? '⏸ пауза' : '✅ выполнено'}
                          </span>
                        </div>
                        <div className="text-[10px] text-neutral-400 truncate">{(s.text || '').slice(0, 70)}</div>
                        <div className="text-[10px] text-neutral-500">
                          ▶ следующий запуск: {nextMsk} МСК{s.has_media ? ' · с медиа' : ''}{s.last_result ? ` · ${s.last_result}` : ''}
                        </div>
                        <div className="flex gap-2 pt-1">
                          {s.status === 'active' ? (
                            <button type="button" onClick={() => handleScheduleAction('pause', s.id)} className="px-2.5 py-1 rounded-lg bg-white/5 text-[10px] text-neutral-300 cursor-pointer">⏸ Пауза</button>
                          ) : s.status === 'paused' ? (
                            <button type="button" onClick={() => handleScheduleAction('resume', s.id)} className="px-2.5 py-1 rounded-lg bg-emerald-600/80 text-[10px] text-white cursor-pointer">▶ Возобновить</button>
                          ) : null}
                          <button type="button" onClick={() => handleScheduleAction('delete', s.id)} className="px-2.5 py-1 rounded-lg bg-red-600/60 text-[10px] text-white cursor-pointer">🗑 Удалить</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Архив рассылок */}
            <div className="p-4 rounded-2xl bg-[#14161A] border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Folder className="w-4 h-4 text-[#D4AF37]" />
                  <span>Архив рассылок</span>
                </div>
                <button
                  type="button"
                  onClick={loadBroadcastExtras}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 cursor-pointer"
                  title="Обновить"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              {broadcastArchive.length === 0 && (
                <div className="text-[11px] text-neutral-500 py-3 text-center">Пусто — рассылки появятся здесь после отправки.</div>
              )}

              <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                {broadcastArchive.map((b: any) => (
                  <div key={b.id} className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-white font-semibold truncate">
                        {b.audience_title} {b.has_media ? '· 📎' : ''}
                      </span>
                      <span className="text-[10px] text-neutral-500 shrink-0">
                        {new Date(b.created_at).toLocaleString('ru-RU')}
                      </span>
                    </div>
                    <div className="text-[10px] text-neutral-400 mt-0.5">
                      доставлено <b className="text-emerald-400">{b.sent_count}</b> из {b.total_recipients}
                      {b.failed_count ? <> · не доставлено <b className="text-red-400">{b.failed_count}</b></> : null}
                      {b.admin_name ? <> · {b.admin_name}</> : null}
                    </div>
                    <details className="mt-1">
                      <summary className="text-[10px] text-neutral-500 cursor-pointer select-none">текст рассылки</summary>
                      <p className="text-[10px] text-neutral-300 whitespace-pre-wrap mt-1">{b.text}</p>
                    </details>
                  </div>
                ))}
              </div>
            </div>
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
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 p-2 sm:p-4 backdrop-blur-md">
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
      {/* MODAL: Внести оплату вручную */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-sm bg-[#121418] border border-red-500/50 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>🧾</span>
                <span>Внести расход</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Дата:</label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={e => setExpenseDate(e.target.value)}
                    className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Сумма (₽):</label>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={expenseAmount || ''}
                    onChange={e => setExpenseAmount(Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-red-400 focus:outline-none font-bold text-red-300"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-300 font-semibold mb-1">Категория:</label>
                <AppSelect
                  value={expenseCategory}
                  onChange={setExpenseCategory}
                  placeholder="Без категории"
                  options={[
                    { value: '', label: 'Без категории' },
                    ...(financesData?.categories || [])
                      .filter((c: any) => c.kind !== 'income')
                      .map((c: any) => ({ value: c.name, label: c.name }))
                  ]}
                />
              </div>

              <div>
                <label className="block text-neutral-300 font-semibold mb-1">Комментарий:</label>
                <input
                  type="text"
                  value={expenseNote}
                  onChange={e => setExpenseNote(e.target.value)}
                  placeholder="Например: аренда зала, закупка шашлыка"
                  className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 text-neutral-300 hover:bg-white/20 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={manualSubmitting}
                  className="px-4 py-2 rounded-xl bg-red-500 text-white font-extrabold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {manualSubmitting ? 'Сохранение...' : 'Добавить расход'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showManualIncomeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-sm bg-[#121418] border border-[#D4AF37]/50 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>💰</span>
                <span>Внести оплату вручную</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowManualIncomeModal(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddManualIncome} className="space-y-3 text-xs">
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">
                  Дата платежа:
                </label>
                <input
                  type="date"
                  value={manualDate}
                  onChange={e => setManualDate(e.target.value)}
                  className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">
                    Кол-во билетов:
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={manualTickets}
                    onChange={e => {
                      const c = Number(e.target.value) || 1;
                      setManualTickets(c);
                      setManualAmount(c * 990);
                    }}
                    className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">
                    Сумма (₽):
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={manualAmount}
                    onChange={e => setManualAmount(Number(e.target.value) || 0)}
                    className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none font-bold text-[#F3E5AB]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-300 font-semibold mb-1">
                  Способ оплаты:
                </label>
                <select
                  value={manualPaymentMethod}
                  onChange={e => setManualPaymentMethod(e.target.value)}
                  className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="Наличные на месте">Наличные на месте</option>
                  <option value="Прямой перевод на карту">Прямой перевод на карту</option>
                  <option value="СБП по номеру">СБП по номеру</option>
                  <option value="Корпоративная оплата">Корпоративная оплата</option>
                  <option value="Другое">Другое</option>
                </select>
              </div>

              <div>
                <label className="block text-neutral-300 font-semibold mb-1">
                  Примечание / Комментарий (ФИО, телефон):
                </label>
                <input
                  type="text"
                  value={manualDescription}
                  onChange={e => setManualDescription(e.target.value)}
                  placeholder="Например: Иван Иванов, 2 места"
                  className="w-full bg-black/60 text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualIncomeModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 text-neutral-300 hover:bg-white/20 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={manualSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] text-black font-extrabold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {manualSubmitting ? 'Сохранение...' : 'Внести доход'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Карточка участника из списка пакетов — вне модалки пакетов,
          иначе backdrop-blur родителя ломает position:fixed и карточка режется */}
      {packResident && (
        <ResidentCardModal
          resident={packResident}
          currentUser={user}
          onClose={() => setPackResident(null)}
        />
      )}
    </div>
  );
};
