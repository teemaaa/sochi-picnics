import React, { useState, useEffect, useRef } from 'react';
import { User, ReferralItem, BonusTransaction, PhotoItem } from '../types';
import { api } from '../services/api';
import { QrCodeView } from '../components/QrCodeView';
import ShareSheetModal from '../components/ShareSheetModal';
import {
  Flame, Gift, Copy, Check, Share2, Users,
  Edit3, Sparkles, QrCode, Settings, AlertCircle,
  Video, Send, Image as ImageIcon, Plus, Trash2, X, Bell, Trophy,
  Smartphone, Download, ExternalLink, Play
} from 'lucide-react';

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
  onShowBloggerModal?: () => void;
  onOpenPncTransfer?: () => void;
}

export const ProfileView: React.FC<Props> = ({ user, onUserUpdated, onShowBloggerModal, onOpenPncTransfer }) => {
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);
  const [transactions, setTransactions] = useState<BonusTransaction[]>([]);
  const [myPhotos, setMyPhotos] = useState<PhotoItem[]>([]);
  const [tgLink, setTgLink] = useState('');
  const [webLink, setWebLink] = useState('');
  const [botUsername, setBotUsername] = useState('Pikniki_Sochi_bot');
  const [copiedTg, setCopiedTg] = useState(false);
  const [copiedWeb, setCopiedWeb] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);
  const [copiedMainShare, setCopiedMainShare] = useState(false);
  const [shareSheet, setShareSheet] = useState<{ title: string; text: string; url: string } | null>(null);

  // Notifications toggle state
  const [notificationsEnabled, setNotificationsEnabled] = useState(user.notifications_enabled !== 0 && user.notifications_enabled !== false);
  const [notifUpdating, setNotifUpdating] = useState(false);

  // Video send state
  const [sendingVideo, setSendingVideo] = useState(false);
  const [videoSuccess, setVideoSuccess] = useState<string | null>(null);

  // Referral Broadcast Modal State
  const [showRefBroadcast, setShowRefBroadcast] = useState(false);
  const [refBroadcastText, setRefBroadcastText] = useState('');
  const [refBroadcastSending, setRefBroadcastSending] = useState(false);
  const [refBroadcastReport, setRefBroadcastReport] = useState<string | null>(null);

  // PWA State & Installation Guide
  const [showPwaModal, setShowPwaModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [pwaInstalled, setPwaInstalled] = useState(false);
  const [copiedAppUrl, setCopiedAppUrl] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    if (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone) {
      setPwaInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setPwaInstalled(true);
        }
        setDeferredPrompt(null);
      } catch (err) {
        console.warn('Install prompt error:', err);
      }
    }
    setShowPwaModal(true);
  };

  // Photo Upload Modal State
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoKind, setPhotoKind] = useState<'photo' | 'video'>('photo');
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!photoNotice) return;
    const t = setTimeout(() => setPhotoNotice(null), 14000);
    return () => clearTimeout(t);
  }, [photoNotice]);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoIsPublic, setPhotoIsPublic] = useState(true);
  const [photoSubmitting, setPhotoSubmitting] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);
  const [fullscreenIsVideo, setFullscreenIsVideo] = useState(false);

  // Edit questionnaire modal
  const [showEdit, setShowEdit] = useState(false);
  const [editFirst, setEditFirst] = useState(user.first_name || user.full_name?.split(' ')[0] || '');
  const [editLast, setEditLast] = useState(user.last_name || user.full_name?.split(' ').slice(1).join(' ') || '');
  const [editNiche, setEditNiche] = useState(user.niche || '');
  const [editRequests, setEditRequests] = useState(user.requests || '');
  const [editOffers, setEditOffers] = useState(user.offers || '');
  const [editContact, setEditContact] = useState(user.contact || (user.username ? `@${user.username}` : ''));
  const [editCarStatus, setEditCarStatus] = useState<'driver' | 'passenger' | 'none'>(
    user.car_status || (user.has_car ? 'driver' : 'none')
  );
  const [editCarDetails, setEditCarDetails] = useState(user.car_details || '');
  const [editReadyForPodcast, setEditReadyForPodcast] = useState<boolean>(Boolean(user.ready_for_podcast));
  const [myPacks, setMyPacks] = useState<Array<{
    id: number; amount_rub: number; passes_count: number; bonuses_awarded: number;
    status: string; receipt_url: string | null; created_at: string; confirmed_at: string | null;
  }>>([]);

  useEffect(() => {
    let cancelled = false;
    api.getMyPacks(user.id)
      .then(res => { if (!cancelled) setMyPacks(res.packs || []); })
      .catch(() => { /* пакетов может не быть — это не ошибка */ });
    return () => { cancelled = true; };
  }, [user.id]);
  const [editReadyToGrill, setEditReadyToGrill] = useState<boolean>(Boolean(user.ready_to_grill));
  const [editReadyToHost, setEditReadyToHost] = useState<boolean>(Boolean(user.ready_to_host));
  const [editCanOrganize, setEditCanOrganize] = useState<boolean>(Boolean(user.can_organize));
  const [editAmbassador, setEditAmbassador] = useState<boolean>(Boolean(user.ready_to_ambassador));
  const [editOpenToNetworking, setEditOpenToNetworking] = useState<boolean>(user.open_to_networking !== false && user.open_to_networking !== 0);
  const [editIsBlogger, setEditIsBlogger] = useState<boolean>(Boolean(user.is_blogger));
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Скролл к первому незаполненному обязательному полю при сохранении
  const firstFieldRef = useRef<HTMLDivElement>(null);
  const nicheFieldRef = useRef<HTMLDivElement>(null);
  const contactFieldRef = useRef<HTMLDivElement>(null);

  const NICHE_CHIPS = ['IT', 'Маркетинг', 'Инвестиции', 'Недвижимость', 'Селлер / E-com', 'Строительство', 'Услуги / Эксперт'];

  const isEditFirstValid = editFirst.trim().length >= 2;
  const isEditLastValid = editLast.trim().length >= 2;
  const isEditNicheValid = editNiche.trim().length >= 2;
  const isEditRequestsValid = editRequests.trim().length >= 5;
  const isEditOffersValid = editOffers.trim().length >= 5;
  const isEditContactValid = editContact.trim().length >= 3;

  // Обязательные поля (со звёздочкой): Имя, Сфера деятельности, Контакт.
  // Фамилия / Мой запрос / Чем полезен — необязательные: если пусто, бэкенд
  // оставляет прежнее значение (COALESCE(NULLIF(...)) в profile.ts).

  const loadProfile = async () => {
    try {
      const [res, photRes] = await Promise.all([
        api.getProfile(user.id),
        api.getMyPhotos(user.id).catch(() => ({ photos: [] }))
      ]);

      if (res.user) {
        onUserUpdated(res.user);
        setNotificationsEnabled(res.user.notifications_enabled !== 0 && res.user.notifications_enabled !== false);
      }
      setReferrals(res.referrals || []);
      setTransactions(res.transactions || []);
      setMyPhotos(photRes.photos || []);

      const bot = user.botUsername || 'Pikniki_Sochi_bot';
      setBotUsername(bot);
      setTgLink(`https://t.me/${bot}?start=ref_${user.id}`);
      setWebLink(`${window.location.origin}/?ref=${user.id}`);
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [user.id]);

  const copyToClipboard = (text: string, isTg: boolean) => {
    navigator.clipboard.writeText(text);
    if (isTg) {
      setCopiedTg(true);
      setTimeout(() => setCopiedTg(false), 2000);
    } else {
      setCopiedWeb(true);
      setTimeout(() => setCopiedWeb(false), 2000);
    }
  };

  const handleShareTelegram = () => {
    // Выбор канала: Telegram / WhatsApp / VK / копирование (ссылки — на pikniki-sochi.ru)
    setShareSheet({
      title: 'Приглашение в клуб',
      text:
        `Сообщество предпринимателей и активных людей Сочи.\n\n` +
        `Каждая суббота с 12:00 до 17:00 Баня + Пикник + Шашлык + Нетворкинг\n\n` +
        `🤝 40 человек\n💰 990 руб/чел\n\n❤️ ПРИСОЕДИНЯЙТЕСЬ:`,
      url: `https://t.me/${botUsername || 'Pikniki_Sochi_bot'}?start=ref_${user.id}`
    });
  };

  // Task #100: Unified Golden "ПОДЕЛИТЬСЯ" Button
  const handleMainShare = () => {
    const residentName = user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Резидент клуба';
    const residentNiche = user.niche || 'Бизнес & IT';

    setShareSheet({
      title: 'Поделиться приглашением',
      text:
        `Сообщество предпринимателей и активных людей Сочи.\n\n` +
        `Каждая суббота с 12:00 до 17:00 Баня + Пикник + Шашлык + Нетворкинг\n\n` +
        `🤝 40 человек\n💰 990 руб/чел\n\n` +
        `🌲 Резидент «Пикники Сочи»\n👤 ${residentName}\n💼 ${residentNiche}\n\n` +
        `❤️ ПРИСОЕДИНЯЙТЕСЬ:`,
      url: `https://pikniki-sochi.ru/?ref=${user.id}`
    });
  };

  // Task #98: Send promo video to user's Telegram
  const handleSendPromoVideo = async () => {
    try {
      setSendingVideo(true);
      setVideoSuccess(null);
      const res = await api.sendPromoVideo(user.id);
      if (res.success) {
        setVideoSuccess('🎬 Промо-видео с вашей ссылкой отправлено вам в бот!');
        setTimeout(() => setVideoSuccess(null), 4000);
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Не удалось отправить видео в бот');
    } finally {
      setSendingVideo(false);
    }
  };

  // Task #97.3: Send broadcast to my invited referrals
  const handleSendReferralBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refBroadcastText.trim()) return;
    try {
      setRefBroadcastSending(true);
      setRefBroadcastReport(null);
      const res = await api.sendReferralBroadcast(user.id, refBroadcastText.trim());
      if (res.success) {
        setRefBroadcastReport(`✅ Сообщение доставлено ${res.report.sent} из ${res.report.total} приглашенных!`);
        setRefBroadcastText('');
        setTimeout(() => {
          setShowRefBroadcast(false);
          setRefBroadcastReport(null);
        }, 3000);
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Ошибка рассылки');
    } finally {
      setRefBroadcastSending(false);
    }
  };

  // Task #103: Toggle push notifications
  const handleToggleNotifications = async () => {
    try {
      setNotifUpdating(true);
      const nextVal = !notificationsEnabled;
      setNotificationsEnabled(nextVal);
      const res = await api.updateProfile({
        userId: user.id,
        notifications_enabled: nextVal ? 1 : 0
      });
      if (res.user) onUserUpdated(res.user);
    } catch (err) {
      console.error(err);
      setNotificationsEnabled(!notificationsEnabled);
    } finally {
      setNotifUpdating(false);
    }
  };

  // Task #99 (Part 3): Photo Upload
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const limitMB = isVideo ? 30 : 15;
    if (file.size > limitMB * 1024 * 1024) {
      setPhotoError(isVideo ? 'Видео больше 30 МБ — обрежьте ролик' : 'Размер фото не должен превышать 15 МБ');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoBase64(reader.result as string);
      setPhotoKind(isVideo ? 'video' : 'photo');
      setPhotoError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadMyPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoBase64) {
      setPhotoError('Выберите фото или видео');
      return;
    }
    try {
      setPhotoSubmitting(true);
      setPhotoError(null);
      await api.uploadPhoto({
        userId: user.id,
        imageBase64: photoBase64,
        caption: photoCaption.trim() || undefined,
        is_public: photoIsPublic
      });
      const wasVideo = photoKind === 'video';
      setPhotoBase64(null);
      setPhotoKind('photo');
      setPhotoCaption('');
      setShowPhotoModal(false);
      loadProfile();
      if (wasVideo) {
        setPhotoNotice('Видео загружено и обрабатывается — превью появится через несколько секунд');
        setTimeout(() => loadProfile(), 8000);
        setTimeout(() => loadProfile(), 20000);
      }
    } catch (err: any) {
      setPhotoError(err?.response?.data?.error || 'Ошибка загрузки фото');
    } finally {
      setPhotoSubmitting(false);
    }
  };

  const handleDeleteMyPhoto = async (photoId: number) => {
    if (!window.confirm('Удалить эту фотографию?')) return;
    try {
      await api.deletePhoto(photoId, user.id);
      setMyPhotos(prev => prev.filter(p => p.id !== photoId));
    } catch (err) {
      console.error(err);
    }
  };

  const handleShareMyPhoto = (photo: PhotoItem) => {
    const webL = `https://pikniki-sochi.ru/?ref=${user.id}`;
    const text =
      `📸 Фото с банного пикника!\n\n` +
      (photo.caption ? `«${photo.caption}»\n\n` : '') +
      `🌲 Присоединяйтесь к нам в сообщество «Пикники Сочи»!`;

    setShareSheet({
      title: 'Поделиться фото',
      text,
      url: webL
    });
  };

  const handleShareResidentCard = () => {
    const botName = botUsername || 'Pikniki_Sochi_bot';
    const cardUrl = `https://t.me/${botName}?start=card_${user.id}`;
    const residentName = user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Резидент клуба';
    const residentNiche = user.niche || 'Бизнес & IT';

    const fullMessage =
`Сообщество предпринимателей и активных людей Сочи.

Каждая суббота с 12:00 до 17:00 Баня + Пикник + Шашлык + Нетворкинг

🤝 40 человек
💰 990 руб/чел

🌲 Резидент «Пикники Сочи»
👤 ${residentName}
💼 ${residentNiche}

❤️ ПРИСОЕДИНЯЙТЕСЬ`;

    setShareSheet({
      title: 'Поделиться визиткой',
      text: fullMessage,
      url: cardUrl
    });
  };

  const openEditModal = () => {
    setEditFirst(user.first_name || user.full_name?.split(' ')[0] || '');
    setEditLast(user.last_name || user.full_name?.split(' ').slice(1).join(' ') || '');
    setEditNiche(user.niche || '');
    setEditRequests(user.requests || '');
    setEditOffers(user.offers || '');
    setEditContact(user.contact || (user.username ? `@${user.username}` : ''));
    setEditCarStatus(user.car_status || (user.has_car ? 'driver' : 'none'));
    setEditCarDetails(user.car_details || '');
    // По требованию: все ДА/НЕТ-строки изначально показывают НЕТ,
    // чтобы резиденты осознанно нажимали ДА.
    setEditReadyForPodcast(false);
    setEditReadyToGrill(false);
    setEditReadyToHost(false);
    setEditCanOrganize(false);
    setEditAmbassador(false);
    setEditOpenToNetworking(false);
    setEditIsBlogger(false);
    setEditError(null);
    setShowEdit(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    // Проверяем обязательные поля по порядку формы и скроллим к первому пустому.
    const requiredChecks = [
      { valid: isEditFirstValid, ref: firstFieldRef },
      { valid: isEditNicheValid, ref: nicheFieldRef },
      { valid: isEditContactValid, ref: contactFieldRef },
    ];
    const firstInvalid = requiredChecks.find(c => !c.valid);
    if (firstInvalid) {
      setEditError('Заполните поля со звёздочкой: Имя, Сфера деятельности, Контакт');
      requestAnimationFrame(() => {
        firstInvalid.ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    try {
      setSaving(true);
      setEditError(null);
      const payload: Parameters<typeof api.updateProfile>[0] = {
        userId: user.id,
        first_name: editFirst.trim(),
        niche: editNiche.trim(),
        contact: editContact.trim(),
        has_car: editCarStatus === 'driver',
        car_status: editCarStatus,
        car_details: editCarDetails.trim(),
        ready_for_podcast: editReadyForPodcast ? 1 : 0,
        ready_to_grill: editReadyToGrill ? 1 : 0,
        ready_to_host: editReadyToHost ? 1 : 0,
        can_organize: editCanOrganize ? 1 : 0,
        ready_to_ambassador: editAmbassador ? 1 : 0,
        open_to_networking: editOpenToNetworking ? 1 : 0,
        is_blogger: editIsBlogger ? 1 : 0
      };
      // Необязательные поля отправляем только если заполнены корректно:
      // иначе бэкенд вернёт 400, а так он сохранит прежнее значение.
      if (isEditLastValid) payload.last_name = editLast.trim();
      if (isEditRequestsValid) payload.requests = editRequests.trim();
      if (isEditOffersValid) payload.offers = editOffers.trim();
      const res = await api.updateProfile(payload);
      if (res.user) {
        const becameBlogger = !user.is_blogger && Boolean(res.user.is_blogger);
        onUserUpdated(res.user);
        if (becameBlogger && onShowBloggerModal) {
          onShowBloggerModal();
        }
        setShowEdit(false);
      }
    } catch (e: any) {
      console.error(e);
      setEditError(e?.response?.data?.error || 'Ошибка сохранения анкеты');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4 pb-24 animate-fade-in">
      {/* Шапка экрана */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="text-lg">💎</span>
          <h1 className="text-sm sm:text-base font-black uppercase text-white tracking-wider">
            МОЙ КЛУБНЫЙ ПРОФИЛЬ
          </h1>
        </div>
        <button
          onClick={openEditModal}
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37]/20 to-[#AA7C11]/20 border border-[#D4AF37]/50 text-[#F3E5AB] text-xs font-bold hover:bg-[#D4AF37]/30 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
        >
          <Settings className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>⚙️ Анкета</span>
        </button>
      </div>

      {/* Золотая Карта */}
      <div 
        className="relative aspect-[1.58/1] w-full rounded-3xl p-5 select-none text-black shadow-2xl overflow-hidden cursor-default transition-all duration-300 flex flex-col justify-between"
        style={{
          background: 'linear-gradient(135deg, #BF953F 0%, #FCF6BA 28%, #B38728 55%, #FBF5B7 78%, #AA771C 100%)',
          boxShadow: '0 20px 35px -10px rgba(212, 175, 55, 0.45), inset 0 1px 2px rgba(255, 255, 255, 0.8), inset 0 -2px 4px rgba(0, 0, 0, 0.35)',
          border: '1px solid rgba(255, 255, 255, 0.5)'
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-tr from-white/20 via-transparent to-black/10 pointer-events-none" />

        <div className="relative z-10 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-black tracking-widest uppercase text-black/90 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 fill-black" />
              <span>КЛУБНАЯ КАРТА: ЗОЛОТАЯ</span>
            </div>
            <div className="text-[9px] font-extrabold text-amber-950/80 tracking-wider">
              SOCHI PIKNIKI RESIDENCE
            </div>
          </div>

          <span className="text-[11px] bg-black/20 text-black px-2.5 py-0.5 rounded-lg font-mono font-black border border-black/15 shadow-sm">
            № {String(user.id).padStart(4, '0')}
          </span>
        </div>

        <div className="relative z-10">
          {user.niche && (
            <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-amber-950/70 mb-1 truncate">
              {user.niche}
            </div>
          )}
          <h2
            className="text-2xl sm:text-3xl font-black uppercase tracking-[0.14em] text-neutral-950 leading-tight break-words"
            style={{ textShadow: '0 1px 0 rgba(255,255,255,0.45), 0 -1px 1px rgba(90,60,0,0.35)' }}
          >
            {(user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'РЕЗИДЕНТ КЛУБА').toUpperCase()}
          </h2>
        </div>

        <div className="relative z-10 pt-2 border-t border-black/15 flex items-center justify-between text-xs font-black text-black">
          <span className="tracking-widest text-[11px]">ГОДЕН ДО: 12/27</span>
          <div className="px-2.5 py-1 rounded-xl bg-black/20 border border-black/25 flex items-center gap-1.5 shadow-sm">
            <span>{(user.bonus_balance || 0).toLocaleString('ru-RU')}</span>
            <span>бонусов</span>
          </div>
        </div>
      </div>

      {/* Явный баланс бонусов: сколько есть и на сколько посещений хватит */}
      <div className="p-3.5 rounded-2xl bg-[#181B20] border border-[#D4AF37]/25 flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">Мои бонусы</div>
          <div className="text-lg font-black text-[#D4AF37] leading-tight">
            {(user.bonus_balance || 0).toLocaleString('ru-RU')}
          </div>
          <div className="text-[10px] text-neutral-400">
            хватает на {Math.floor((user.bonus_balance || 0) / 1000)} посещ. · 1 посещение = 1 000
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenPncTransfer?.()}
          className="px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-500/35 text-[11px] font-bold text-sky-300 hover:bg-sky-500/25 transition-all cursor-pointer shrink-0"
        >
          💸 Передать бонусы
        </button>
      </div>

      {/* ======================================================== */}
      {/* БЛОК 1: ПРИЛОЖЕНИЕ НА ТЕЛЕФОН (PWA) — сразу под картой   */}
      {/* ======================================================== */}
      <div className="p-5 rounded-3xl bg-[#181B20] border border-sky-500/30 space-y-3.5 shadow-xl relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-sky-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              📱 ПРИЛОЖЕНИЕ НА ТЕЛЕФОН
            </h3>
          </div>
          {pwaInstalled ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
              Установлено
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
              PWA Standalone
            </span>
          )}
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed font-normal">
          Установите «Пикники Сочи» прямо на домашний экран своего смартфона (iPhone или Android). Приложение открывается мгновенно, работает на весь экран и доступно даже без открытия Telegram!
        </p>

        <button
          type="button"
          onClick={handleInstallPwa}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-[#D4AF37] text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-sky-500/20 hover:opacity-95 active:scale-[0.99] cursor-pointer"
        >
          <Download className="w-4 h-4 stroke-[2.5]" />
          <span>📲 Установить приложение на телефон</span>
        </button>
      </div>

      {/* Спецпредложение: купленные пакеты проходок */}
      {myPacks.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 space-y-2">
          <div className="text-xs font-bold text-[#F3E5AB] flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#D4AF37]" />
            <span>Новогодний сюрприз · 10 посещений</span>
          </div>
          {myPacks.map(p => (
            <div key={p.id} className="flex items-center justify-between text-[11px]">
              <div className="min-w-0">
                <div className="text-white font-semibold">
                  🎫 {p.passes_count} проходок · {Number(p.amount_rub).toLocaleString('ru-RU')} ₽
                </div>
                <div className="text-neutral-400 text-[10px]">
                  {p.status === 'confirmed'
                    ? `✅ подтверждён · начислено ${Number(p.bonuses_awarded).toLocaleString('ru-RU')} бонусов`
                    : p.status === 'rejected'
                    ? '❌ чек отклонён'
                    : '⏳ чек на проверке у администратора'}
                </div>
              </div>
              <span className="text-[10px] text-neutral-500 shrink-0">
                {new Date(p.created_at).toLocaleDateString('ru-RU')}
              </span>
            </div>
          ))}
          <p className="text-[10px] text-neutral-500 leading-snug">
            Бонусами можно оплатить проходку и другому участнику — при записи укажите количество билетов
            и выберите человека.
          </p>
        </div>
      )}

      {/* Task #103: Notifications & Preferences Toggle */}
      <div className="p-3.5 rounded-2xl bg-[#181B20] border border-white/10 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37]">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>🔔 Пуш-оповещения клуба</span>
            </div>
            <div className="text-[10px] text-neutral-400">
              Новые резиденты, подтверждения оплат и новости
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleNotifications}
          disabled={notifUpdating}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            notificationsEnabled
              ? 'bg-emerald-500 text-black font-black shadow-md'
              : 'bg-white/10 text-neutral-400'
          }`}
        >
          {notificationsEnabled ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
      </div>

      {/* ======================================================== */}
      {/* КЛУБНЫЕ СТАТУСЫ И ПАРТНЕРСКАЯ ПРОГРАММА                */}
      {/* ======================================================== */}
      <div className="p-5 rounded-3xl bg-[#181B20] border border-[#D4AF37]/40 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              КЛУБНЫЕ СТАТУСЫ И ПАРТНЕРКА
            </h3>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30 font-bold">
            {Boolean(user.status_network_master)
              ? '👑 МАСТЕР СЕТИ'
              : Boolean(user.status_3)
              ? '🌟 ПАРТНЁР'
              : Boolean(user.status_2)
              ? '⚡ АМБАССАДОР'
              : Boolean(user.status_1)
              ? '🌿 ЗАВСЕГДАТАЙ'
              : '🌱 РЕЗИДЕНТ'}
          </span>
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          Развивайтесь вместе с клубом «Пикники Сочи», открывайте новые статусы и получайте пассивные партнерские бонусы от посещений вашей сети!
        </p>

        <div className="space-y-2.5">
          {/* Level 1: Завсегдатай */}
          <div className={`p-3 rounded-2xl border transition-all ${
            Boolean(user.status_1)
              ? 'bg-emerald-950/40 border-emerald-500/40'
              : 'bg-black/40 border-white/5 opacity-80'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">🌿</span>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>Завсегдатай</span>
                    {Boolean(user.status_1) && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-500 text-black">
                        АКТИВЕН
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-neutral-400">
                    Условие: 3 посещения бани подряд
                  </div>
                </div>
              </div>
              <div className="text-right text-[11px] font-bold text-[#F3E5AB]">
                {user.total_attended_baths || 0}/3 бань
              </div>
            </div>
          </div>

          {/* Level 2: Амбассадор */}
          <div className={`p-3 rounded-2xl border transition-all ${
            Boolean(user.status_2)
              ? 'bg-amber-950/40 border-amber-500/40'
              : 'bg-black/40 border-white/5 opacity-80'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">⚡</span>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>Амбассадор</span>
                    {Boolean(user.status_2) && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-amber-500 text-black">
                        АКТИВЕН
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-neutral-400">
                    Условие: 10+ приглашённых участников
                  </div>
                </div>
              </div>
              <div className="text-right text-[11px] font-bold text-[#F3E5AB]">
                {referrals.length}/10 чел
              </div>
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-white/5 text-[10px] text-neutral-300">
              🎁 <b>Бонус:</b> Бесплатный билет в баню (1 000 бонусов)
            </div>
          </div>

          {/* Level 3: Партнёр */}
          <div className={`p-3 rounded-2xl border transition-all ${
            Boolean(user.status_3)
              ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 shadow-lg shadow-[#D4AF37]/10'
              : 'bg-black/40 border-white/5 opacity-80'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">🌟</span>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>Партнёр клуба</span>
                    {Boolean(user.status_3) && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-[#D4AF37] text-black">
                        АКТИВЕН
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-neutral-400">
                    Условие: 100+ приглашённых участников
                  </div>
                </div>
              </div>
              <div className="text-right text-[11px] font-bold text-[#D4AF37]">
                {referrals.length}/100 чел
              </div>
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-white/5 text-[10px] text-emerald-300 font-medium">
              💰 <b>Партнёрский кэшбэк:</b> 5% со всех оплат билетов вашими рефералами 1-го уровня
            </div>
          </div>

          {/* Level 4: Мастер Сети */}
          <div className={`p-3 rounded-2xl border transition-all ${
            Boolean(user.status_network_master)
              ? 'bg-purple-950/40 border-purple-500/50 shadow-lg shadow-purple-500/15'
              : 'bg-black/40 border-white/5 opacity-80'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">👑</span>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>МАСТЕР СЕТИ</span>
                    {Boolean(user.status_network_master) && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-500 text-white">
                        АКТИВЕН
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-neutral-400">
                    Условие: 1 000+ участников во всей структуре (1-й + 2-й уровень)
                  </div>
                </div>
              </div>
              <div className="text-right text-[11px] font-bold text-purple-300">
                {referrals.length}/1000 чел
              </div>
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-white/5 text-[10px] text-purple-300 font-medium">
              🚀 <b>Сетевой доход:</b> +2% со всех оплат участников 2-го уровня сети!
            </div>
          </div>
        </div>
      </div>

      {/* БЛОК 3: ШЕРИНГ КОНТАКТОВ (QR-ВИЗИТКА)                   */}
      {/* ======================================================== */}
      <div className="p-5 rounded-3xl bg-[#181B20] border border-white/10 space-y-4 shadow-xl">
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-[#D4AF37]" />
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            📲 ШЕРИНГ КОНТАКТОВ
          </h3>
        </div>

        <div className="flex items-center gap-4 bg-black/50 p-3.5 rounded-2xl border border-white/5">
          <div className="w-24 h-24 bg-white rounded-2xl p-1.5 shrink-0 flex items-center justify-center shadow-md">
            <QrCodeView
              value={`https://t.me/${botUsername || 'Pikniki_Sochi_bot'}?start=card_${user.id}`}
              size={84}
              className="w-full h-full object-contain"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-white flex items-center gap-1">
              <span>📥 Сканируй для мгновенной связи</span>
            </div>
            <p className="text-[11px] text-neutral-300 leading-relaxed">
              Покажите QR собеседнику для быстрого сохранения контакта или отправьте визитку
            </p>
          </div>
        </div>

        <button
          onClick={handleShareResidentCard}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/20 hover:opacity-95 active:scale-[0.99] cursor-pointer"
        >
          {copiedCard ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4 fill-current" />}
          <span>{copiedCard ? 'Визитка скопирована в буфер!' : '🔗 ПОДЕЛИТЬСЯ ВИЗИТКОЙ'}</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* БЛОК 5: «МОЙ ФОТОАЛЬБОМ» (ПУНКТ 99 ЧАСТЬ 3)              */}
      {/* ======================================================== */}
      <div className="p-5 rounded-3xl bg-[#181B20] border border-white/10 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              📸 МОЙ ФОТОАЛЬБОМ
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowPhotoModal(true)}
            className="px-3 py-1 rounded-xl bg-[#D4AF37] text-black text-xs font-bold flex items-center gap-1 hover:opacity-95 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Загрузить</span>
          </button>
        </div>

        {photoNotice && (
          <div className="p-2.5 rounded-xl bg-sky-950/60 border border-sky-500/40 text-sky-200 text-xs flex items-start gap-2">
            <Video className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{photoNotice}</span>
          </div>
        )}

        {myPhotos.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {myPhotos.map(photo => (
              <div
                key={photo.id}
                className="rounded-2xl overflow-hidden bg-black/40 border border-white/10 flex flex-col justify-between"
              >
                <div
                  className="aspect-square relative cursor-pointer bg-black"
                  onClick={() => {
                    if (photo.media_type === 'video' && photo.status === 'processing') {
                      setPhotoNotice('Видео ещё обрабатывается на сервере — загляните через несколько секунд');
                      return;
                    }
                    setFullscreenPhoto(photo.photo_url);
                    setFullscreenIsVideo(photo.media_type === 'video');
                  }}
                >
                  {photo.media_type === 'video' ? (
                    photo.status === 'processing' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#14161A] px-3 text-center">
                        <div className="w-6 h-6 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
                        <span className="text-[10px] text-neutral-400 leading-tight">Обрабатываем видео…</span>
                      </div>
                    ) : (
                      <>
                        <video
                          src={photo.photo_url}
                          poster={photo.poster_url || undefined}
                          preload="metadata"
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-10 h-10 rounded-full bg-black/60 border border-[#D4AF37]/60 flex items-center justify-center">
                            <Play className="w-4 h-4 text-[#F3E5AB] fill-[#F3E5AB] translate-x-[1px]" />
                          </div>
                        </div>
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/70 text-[#F3E5AB] border border-[#D4AF37]/40">
                          🎬 Видео
                        </span>
                      </>
                    )
                  ) : (
                    <img
                      src={photo.photo_url}
                      alt={photo.caption || 'Фото'}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute top-1.5 left-1.5">
                    {photo.is_public ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/60 text-emerald-400 border border-emerald-500/30">
                        🌐 Общий
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/60 text-neutral-400 border border-white/20">
                        🔒 Личное
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-2 flex items-center justify-between bg-[#14161A]">
                  <span className="text-[10px] text-neutral-300 truncate max-w-[90px]">
                    {photo.caption || 'Без описания'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleShareMyPhoto(photo)}
                      className="p-1 rounded bg-white/10 hover:bg-[#D4AF37]/20 text-[#D4AF37] transition-colors"
                      title="Поделиться"
                    >
                      <Share2 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleDeleteMyPhoto(photo.id)}
                      className="p-1 rounded bg-white/10 hover:bg-red-500/20 text-neutral-400 hover:text-red-400 transition-colors"
                      title="Удалить"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-black/30 border border-dashed border-white/10 text-center text-xs text-neutral-400">
            В вашем фотоальбоме пока нет фотографий. Нажмите «Загрузить», чтобы сохранить памятные моменты!
          </div>
        )}
      </div>

      {/* Кнопка смены аккаунта для веб-версии */}
      <div className="pt-2 pb-6 text-center">
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Вы уверены, что хотите выйти из этого аккаунта?')) {
              localStorage.removeItem('picnics_user');
              localStorage.removeItem('user_telegram_id');
              localStorage.removeItem('picnics_user_id');
              localStorage.removeItem('picnics_username');
              document.cookie = 'picnics_user_id=; Max-Age=0; path=/';
              document.cookie = 'picnics_tg_id=; Max-Age=0; path=/';
              window.location.reload();
            }
          }}
          className="text-xs text-neutral-500 hover:text-red-400 transition-colors inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/5 hover:border-red-500/30 cursor-pointer"
        >
          <span>Сменить аккаунт / Выйти</span>
        </button>
      </div>

      {/* Правовая информация */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1 text-[11px] text-neutral-500">
        <a href="/offer.html" className="text-neutral-400 hover:text-[#D4AF37] underline underline-offset-2">
          Публичная оферта
        </a>
        <span className="text-neutral-700">·</span>
        <span>Шокуров П. А. · ИНН 026505074978</span>
      </div>

      {/* МОДАЛЬНОЕ ОКНО: Рассылка моим приглашенным */}
      {showRefBroadcast && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-sky-500/40 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-sky-400" />
                Рассылка моим приглашенным ({referrals.length})
              </h3>
              <button onClick={() => setShowRefBroadcast(false)} className="text-neutral-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {refBroadcastReport && (
              <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs">
                {refBroadcastReport}
              </div>
            )}

            <form onSubmit={handleSendReferralBroadcast} className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-300 font-semibold mb-1">
                  Текст сообщения:
                </label>
                <textarea
                  rows={4}
                  value={refBroadcastText}
                  onChange={e => setRefBroadcastText(e.target.value)}
                  placeholder="Привет! На этой неделе иду на Банный Пикник, кто со мной?"
                  className="w-full bg-black/50 text-xs text-white p-3 rounded-xl border border-white/10 focus:border-sky-400 focus:outline-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRefBroadcast(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-neutral-300"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={refBroadcastSending || !refBroadcastText.trim()}
                  className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-black text-xs font-bold"
                >
                  {refBroadcastSending ? 'Отправка...' : 'Отправить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Загрузка фото в альбом */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                Загрузка в «Мой Фотоальбом»
              </h3>
              <button onClick={() => setShowPhotoModal(false)} className="text-neutral-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {photoError && (
              <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{photoError}</span>
              </div>
            )}

            <form onSubmit={handleUploadMyPhoto} className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-300 font-semibold mb-1">
                  Фото или видео:
                </label>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handlePhotoSelect}
                  className="w-full text-xs text-neutral-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#D4AF37]/20 file:text-[#F3E5AB] hover:file:bg-[#D4AF37]/30"
                  required
                />
                {photoBase64 && (
                  <div className="mt-2">
                    {photoKind === 'video' ? (
                      <div className="relative mx-auto w-fit">
                        <video src={photoBase64} controls playsInline preload="metadata" className="max-h-40 rounded-xl border border-[#D4AF37]/40 bg-black" />
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/75 text-[#F3E5AB] border border-[#D4AF37]/40">🎬 видео</span>
                      </div>
                    ) : (
                      <img src={photoBase64} alt="Preview" className="h-32 rounded-xl object-cover border border-white/10 mx-auto" />
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-neutral-300 font-semibold mb-1">
                  Подпись к фото:
                </label>
                <input
                  type="text"
                  value={photoCaption}
                  onChange={e => setPhotoCaption(e.target.value)}
                  placeholder="Например: В бане с резидентами"
                  className="w-full bg-black/50 text-xs text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {/* Checkbox Показывать всем */}
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-black/40 border border-white/5">
                <input
                  type="checkbox"
                  id="my_photo_public_chk"
                  checked={photoIsPublic}
                  onChange={e => setPhotoIsPublic(e.target.checked)}
                  className="w-4 h-4 rounded text-[#D4AF37] focus:ring-0 cursor-pointer"
                />
                <label htmlFor="my_photo_public_chk" className="text-xs text-neutral-200 cursor-pointer select-none">
                  🌐 <b>Показывать всем</b> (в общем альбоме «Отзывы и Фото»)
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPhotoModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-neutral-300"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={photoSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-black shadow-md hover:opacity-95"
                >
                  {photoSubmitting ? 'Загрузка...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULLSCREEN VIEWER */}
      {fullscreenPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 animate-fade-in"
          onClick={() => setFullscreenPhoto(null)}
        >
          <button
            onClick={() => setFullscreenPhoto(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 z-10"
          >
            <X className="w-6 h-6" />
          </button>
          {fullscreenIsVideo ? (
            <video
              src={fullscreenPhoto}
              controls
              autoPlay
              playsInline
              className="max-h-[85vh] max-w-[95vw] rounded-xl shadow-2xl bg-black"
            />
          ) : (
            <img
              src={fullscreenPhoto}
              alt="Fullscreen"
              className="max-h-[85vh] max-w-[95vw] object-contain rounded-xl shadow-2xl"
            />
          )}
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Редактирование анкеты */}
      {showEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-[#D4AF37]" />
              Редактирование анкеты
            </h3>

            {editError && (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div ref={firstFieldRef}>
                  <label className="text-[10px] text-neutral-400 block mb-1">
                    Имя <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    type="text"
                    value={editFirst}
                    onChange={e => setEditFirst(e.target.value)}
                    placeholder="Иван"
                    className={`w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border transition-colors ${
                      !isEditFirstValid
                        ? 'border-red-500/70 focus:border-red-500 ring-1 ring-red-500/30'
                        : 'border-white/10 focus:border-[#D4AF37]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1">
                    Фамилия
                  </label>
                  <input
                    type="text"
                    value={editLast}
                    onChange={e => setEditLast(e.target.value)}
                    placeholder="Иванов"
                    className={`w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border transition-colors ${
                      !isEditLastValid
                        ? 'border-red-500/70 focus:border-red-500 ring-1 ring-red-500/30'
                        : 'border-white/10 focus:border-[#D4AF37]'
                    }`}
                  />
                </div>
              </div>

              <div ref={nicheFieldRef}>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Сфера деятельности / Ниша <span className="text-[#D4AF37]">*</span>
                  <span className="text-[9px] text-neutral-500 ml-1.5">(от 2 символов, например: IT)</span>
                </label>
                <input
                  type="text"
                  value={editNiche}
                  onChange={e => setEditNiche(e.target.value)}
                  placeholder="IT / AI / Девелопмент / Инвестиции"
                  className={`w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border transition-colors ${
                    !isEditNicheValid
                      ? 'border-red-500/70 focus:border-red-500 ring-1 ring-red-500/30'
                      : 'border-white/10 focus:border-[#D4AF37]'
                  }`}
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {NICHE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setEditNiche(chip)}
                      className={`text-[10px] px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                        editNiche === chip
                          ? 'bg-[#D4AF37] text-black font-semibold border-[#D4AF37]'
                          : 'bg-[#181B20] text-neutral-400 border-white/10 hover:border-[#D4AF37]/50 hover:text-white'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Мой запрос (что ищу)
                </label>
                <textarea
                  rows={2}
                  value={editRequests}
                  onChange={e => setEditRequests(e.target.value)}
                  placeholder="Ищу соинвесторов, партнеров, обмен опытом..."
                  className={`w-full bg-[#181B20] text-xs text-white p-2 rounded-xl border transition-colors resize-none ${
                    !isEditRequestsValid
                      ? 'border-red-500/70 focus:border-red-500 ring-1 ring-red-500/30'
                      : 'border-white/10 focus:border-[#D4AF37]'
                  }`}
                />
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Чем полезен
                </label>
                <textarea
                  rows={2}
                  value={editOffers}
                  onChange={e => setEditOffers(e.target.value)}
                  placeholder="Опыт в IT, связи с фондами, аудит бизнес-процессов..."
                  className={`w-full bg-[#181B20] text-xs text-white p-2 rounded-xl border transition-colors resize-none ${
                    !isEditOffersValid
                      ? 'border-red-500/70 focus:border-red-500 ring-1 ring-red-500/30'
                      : 'border-white/10 focus:border-[#D4AF37]'
                  }`}
                />
              </div>

              <div ref={contactFieldRef}>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Контакт (Telegram или телефон) <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="text"
                  value={editContact}
                  onChange={e => setEditContact(e.target.value)}
                  placeholder="@username или +7..."
                  className={`w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border transition-colors ${
                    !isEditContactValid
                      ? 'border-red-500/70 focus:border-red-500 ring-1 ring-red-500/30'
                      : 'border-white/10 focus:border-[#D4AF37]'
                  }`}
                />
              </div>

              {/* Наличие авто */}
              <div className="bg-[#181B20]/60 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                <label className="block text-[10px] font-medium text-neutral-300">
                  🚗 Наличие авто / Готовность подвезти:
                </label>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => setEditCarStatus('driver')}
                    className={`py-1.5 px-1 text-[10px] rounded-lg border font-medium text-center transition-all ${
                      editCarStatus === 'driver'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/60 font-semibold'
                        : 'bg-[#181B20] text-neutral-400 border-white/10 hover:text-white'
                    }`}
                  >
                    🚗 На авто
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditCarStatus('passenger')}
                    className={`py-1.5 px-1 text-[10px] rounded-lg border font-medium text-center transition-all ${
                      editCarStatus === 'passenger'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 font-semibold'
                        : 'bg-[#181B20] text-neutral-400 border-white/10 hover:text-white'
                    }`}
                  >
                    🚶 Без авто
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditCarStatus('none')}
                    className={`py-1.5 px-1 text-[10px] rounded-lg border font-medium text-center transition-all ${
                      editCarStatus === 'none'
                        ? 'bg-white/15 text-white border-white/30 font-semibold'
                        : 'bg-[#181B20] text-neutral-400 border-white/10 hover:text-white'
                    }`}
                  >
                    Не важно
                  </button>
                </div>

                {editCarStatus === 'driver' && (
                  <div className="pt-1">
                    <input
                      type="text"
                      value={editCarDetails}
                      onChange={e => setEditCarDetails(e.target.value)}
                      placeholder="Откуда выезжаете и сколько мест (напр: Центр Сочи, 3 места)"
                      className="w-full bg-[#121418] text-xs text-white px-2.5 py-1.5 rounded-lg border border-emerald-500/40 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}
                {editCarStatus === 'passenger' && (
                  <div className="pt-1">
                    <input
                      type="text"
                      value={editCarDetails}
                      onChange={e => setEditCarDetails(e.target.value)}
                      placeholder="Откуда ищете попутку (напр: Адлер, Олимпийский парк)"
                      className="w-full bg-[#121418] text-xs text-white px-2.5 py-1.5 rounded-lg border border-white/10 focus:border-amber-500/50 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Point 99 (Part 1): Podcast readiness toggle */}
              <div className="bg-[#181B20]/60 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-300 flex items-center gap-1.5">
                    <span>🎙</span>
                    <span>Готовность к Подкасту / Интервью:</span>
                  </span>
                  <div className="flex items-center gap-1 bg-[#121418] p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditReadyForPodcast(true)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        editReadyForPodcast ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      ДА
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditReadyForPodcast(false)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        !editReadyForPodcast ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      НЕТ
                    </button>
                  </div>
                </div>
              </div>

              {/* Grill readiness toggle */}
              <div className="bg-[#181B20]/60 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-300 flex items-center gap-1.5">
                    <span>🍢</span>
                    <span>Могу пожарить шашлык:</span>
                  </span>
                  <div className="flex items-center gap-1 bg-[#121418] p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditReadyToGrill(true)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        editReadyToGrill ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      ДА
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditReadyToGrill(false)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        !editReadyToGrill ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      НЕТ
                    </button>
                  </div>
                </div>
              </div>

              {/* Hostess readiness toggle */}
              <div className="bg-[#181B20]/60 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-300 flex items-center gap-1.5">
                    <span>🧺</span>
                    <span>Могу помочь накрыть стол, Хозяюшка (нарезка, посуда):</span>
                  </span>
                  <div className="flex items-center gap-1 bg-[#121418] p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditReadyToHost(true)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        editReadyToHost ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      ДА
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditReadyToHost(false)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        !editReadyToHost ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      НЕТ
                    </button>
                  </div>
                </div>
              </div>

              {/* Organizer readiness toggle */}
              <div className="bg-[#181B20]/60 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-300 flex items-center gap-1.5">
                    <span>📣</span>
                    <span>Могу быть Администратором встречи:</span>
                  </span>
                  <div className="flex items-center gap-1 bg-[#121418] p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditCanOrganize(true)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        editCanOrganize ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      ДА
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditCanOrganize(false)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        !editCanOrganize ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      НЕТ
                    </button>
                  </div>
                </div>
              </div>

              {/* Ambassador readiness toggle */}
              <div className="bg-[#181B20]/60 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-300 flex items-center gap-1.5">
                    <span>🎤</span>
                    <span>Готовы стать амбассадором:</span>
                  </span>
                  <div className="flex items-center gap-1 bg-[#121418] p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditAmbassador(true)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        editAmbassador ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      ДА
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditAmbassador(false)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        !editAmbassador ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      НЕТ
                    </button>
                  </div>
                </div>
              </div>

              {/* Networking Readiness Toggle */}
              <div className="bg-[#181B20]/60 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-300 flex items-center gap-1.5">
                    <span>🤝</span>
                    <span>Открыты к знакомствам и общению:</span>
                  </span>
                  <div className="flex items-center gap-1 bg-[#121418] p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditOpenToNetworking(true)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        editOpenToNetworking ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      ДА
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditOpenToNetworking(false)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        !editOpenToNetworking ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      НЕТ
                    </button>
                  </div>
                </div>
              </div>

              {/* Blogger / Influencer Toggle */}
              <div className="bg-gradient-to-r from-[#D4AF37]/15 via-black/40 to-black/40 p-2.5 rounded-xl border border-[#D4AF37]/35 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-white flex items-center gap-1.5">
                    <span>🌟</span>
                    <span>Блогер:</span>
                  </span>
                  <div className="flex items-center gap-1 bg-[#121418] p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditIsBlogger(true)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        editIsBlogger ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      ДА
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditIsBlogger(false)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        !editIsBlogger ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      НЕТ
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-neutral-300 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer bg-[#D4AF37] text-black hover:opacity-95 disabled:opacity-60 disabled:cursor-wait"
                >
                  {saving ? 'Сохраняем...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Инструкция по установке PWA на телефон */}
      {showPwaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-sky-500/40 rounded-3xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-sky-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Как установить приложение
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPwaModal(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-neutral-200">
              {/* iOS Guide */}
              <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <span className="text-base">🍏</span>
                  <span>Инструкция для iPhone (Safari):</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-neutral-300 text-[11px] leading-relaxed">
                  <li>Откройте сайт в браузере <b>Safari</b></li>
                  <li>Нажмите кнопку <b>«Поделиться»</b> (квадрат со стрелкой вверх внизу экрана)</li>
                  <li>Прокрутите меню вниз и выберите <b>«На экран „Домой“»</b> 📲</li>
                  <li>В правом верхнем углу нажмите <b>«Добавить»</b></li>
                </ol>
              </div>

              {/* Android Guide */}
              <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <span className="text-base">🤖</span>
                  <span>Инструкция для Android (Chrome):</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-neutral-300 text-[11px] leading-relaxed">
                  <li>Откройте сайт в браузере <b>Google Chrome</b></li>
                  <li>Нажмите на <b>три точки ⋮</b> в правом верхнем углу</li>
                  <li>Выберите <b>«Установить приложение»</b> или «Добавить на главный экран»</li>
                  <li>Подтвердите установку</li>
                </ol>
              </div>

              {/* Web Link to open outside TG */}
              <div className="p-3 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 space-y-2">
                <span className="text-[11px] font-semibold text-neutral-300 block">
                  Ссылка на приложение для браузера:
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={window.location.origin}
                    className="w-full bg-black/60 text-xs text-sky-400 px-3 py-2 rounded-xl border border-white/10 select-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.origin);
                      setCopiedAppUrl(true);
                      setTimeout(() => setCopiedAppUrl(false), 2000);
                    }}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] font-bold text-xs shrink-0 cursor-pointer"
                  >
                    {copiedAppUrl ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowPwaModal(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-extrabold text-xs uppercase tracking-wider cursor-pointer shadow-lg hover:opacity-95"
              >
                Понятно, спасибо!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: выбор канала для шеринга */}
      {shareSheet && (
        <ShareSheetModal
          title={shareSheet.title}
          text={shareSheet.text}
          url={shareSheet.url}
          onClose={() => setShareSheet(null)}
        />
      )}
    </div>
  );
};
