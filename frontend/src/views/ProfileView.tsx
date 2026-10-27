import React, { useState, useEffect } from 'react';
import { User, ReferralItem, BonusTransaction, PhotoItem } from '../types';
import { api } from '../services/api';
import {
  Flame, Gift, Copy, Check, Share2, Users,
  Edit3, Sparkles, QrCode, Settings, AlertCircle,
  Video, Send, Image as ImageIcon, Plus, Trash2, X, Bell, Trophy
} from 'lucide-react';

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
}

export const ProfileView: React.FC<Props> = ({ user, onUserUpdated }) => {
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

  // Photo Upload Modal State
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoIsPublic, setPhotoIsPublic] = useState(true);
  const [photoSubmitting, setPhotoSubmitting] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);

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
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const NICHE_CHIPS = ['IT', 'Маркетинг', 'Инвестиции', 'Недвижимость', 'Селлер / E-com', 'Строительство', 'Услуги / Эксперт'];

  const isEditFirstValid = editFirst.trim().length >= 2;
  const isEditLastValid = editLast.trim().length >= 2;
  const isEditNicheValid = editNiche.trim().length >= 2;
  const isEditRequestsValid = editRequests.trim().length >= 5;
  const isEditOffersValid = editOffers.trim().length >= 5;
  const isEditContactValid = editContact.trim().length >= 3;

  const isEditFormValid =
    isEditFirstValid &&
    isEditLastValid &&
    isEditNicheValid &&
    isEditRequestsValid &&
    isEditOffersValid &&
    isEditContactValid;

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
      setWebLink(`https://pikniki-sochi.bog-distsipliny.ru/?ref=${user.id}`);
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
    const fullText = `Сообщество предпринимателей и активных людей Сочи.\n\nКаждая суббота с 12:00 до 17:00 Баня + Пикник + Шашлык + Нетворкинг\n\n🤝 40 человек\n💰 990 руб/чел\n\n❤️ ПРИСОЕДИНЯЙТЕСЬ ${tgLink}`;
    const url = `https://t.me/share/url?text=${encodeURIComponent(fullText)}`;
    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(url);
    } else {
      window.open(url, '_blank');
    }
  };

  // Task #100: Unified Golden "ПОДЕЛИТЬСЯ" Button
  const handleMainShare = () => {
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

❤️ ПРИСОЕДИНЯЙТЕСЬ:
📲 В Telegram: https://t.me/${botUsername}?start=ref_${user.id}
🌐 В браузере: https://pikniki-sochi.bog-distsipliny.ru/?ref=${user.id}`;

    const tgShareUrl = `https://t.me/share/url?text=${encodeURIComponent(fullMessage)}`;

    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(tgShareUrl);
    } else if (navigator.share) {
      navigator.share({
        title: 'Пикники Сочи — Клубный Нетворкинг',
        text: fullMessage,
      }).catch(() => {
        navigator.clipboard.writeText(fullMessage);
        setCopiedMainShare(true);
        setTimeout(() => setCopiedMainShare(false), 2500);
      });
    } else {
      navigator.clipboard.writeText(fullMessage);
      setCopiedMainShare(true);
      setTimeout(() => setCopiedMainShare(false), 2500);
    }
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
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError('Размер фото не должен превышать 15 МБ');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoBase64(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleUploadMyPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoBase64) {
      setPhotoError('Выберите фотографию');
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
      setPhotoBase64(null);
      setPhotoCaption('');
      setShowPhotoModal(false);
      loadProfile();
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
    const botName = botUsername || 'Pikniki_Sochi_bot';
    const refL = `https://t.me/${botName}?start=ref_${user.id}`;
    const webL = `https://pikniki-sochi.bog-distsipliny.ru/?ref=${user.id}`;
    const text =
      `📸 Фото с банного пикника!\n\n` +
      (photo.caption ? `«${photo.caption}»\n\n` : '') +
      `🌲 Присоединяйтесь к нам в сообщество «Пикники Сочи»:\n` +
      `📲 В Telegram: ${refL}\n` +
      `🌐 В браузере: ${webL}`;

    const tgUrl = `https://t.me/share/url?text=${encodeURIComponent(text)}`;
    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(tgUrl);
    } else {
      window.open(tgUrl, '_blank');
    }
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

❤️ ПРИСОЕДИНЯЙТЕСЬ ${cardUrl}`;

    const tgShareUrl = `https://t.me/share/url?text=${encodeURIComponent(fullMessage)}`;

    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(tgShareUrl);
    } else {
      navigator.clipboard.writeText(fullMessage);
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 2500);
    }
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
    setEditReadyForPodcast(Boolean(user.ready_for_podcast));
    setEditError(null);
    setShowEdit(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editNiche.trim()) {
      setEditError('Укажите сферу деятельности (например: IT, Маркетинг)');
      return;
    }
    if (!isEditFormValid) {
      setEditError('Заполните все обязательные поля анкеты');
      return;
    }
    try {
      setSaving(true);
      setEditError(null);
      const res = await api.updateProfile({
        userId: user.id,
        first_name: editFirst.trim(),
        last_name: editLast.trim(),
        niche: editNiche.trim(),
        requests: editRequests.trim(),
        offers: editOffers.trim(),
        contact: editContact.trim(),
        has_car: editCarStatus === 'driver',
        car_status: editCarStatus,
        car_details: editCarDetails.trim(),
        ready_for_podcast: editReadyForPodcast ? 1 : 0
      });
      if (res.user) {
        onUserUpdated(res.user);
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

        <div className="relative z-10 py-1">
          <h2 className="text-xl sm:text-2xl font-black uppercase text-black tracking-wider drop-shadow-sm truncate">
            {user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'РЕЗИДЕНТ КЛУБА'}
          </h2>
        </div>

        <div className="relative z-10 pt-2 border-t border-black/15 flex items-center justify-between text-xs font-black text-black">
          <span className="tracking-widest text-[11px]">ГОДЕН ДО: 12/26</span>
          <div className="px-2.5 py-1 rounded-xl bg-black/20 border border-black/25 flex items-center gap-1.5 shadow-sm">
            <span>{user.bonus_balance || 0}</span>
            <span>PNC</span>
          </div>
        </div>
      </div>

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
              ? '🌟 СТАТУС-3 • ПАРТНЁР'
              : Boolean(user.status_2)
              ? '⚡ СТАТУС-2 • АМБАССАДОР'
              : Boolean(user.status_1)
              ? '🌿 СТАТУС-1 • ЗАВСЕГДАТАЙ'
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
                    <span>СТАТУС-1: Завсегдатай</span>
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
                    <span>СТАТУС-2: Амбассадор</span>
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
              🎁 <b>Бонус:</b> Бесплатный билет в баню (1 000 PNC бонусов)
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
                    <span>СТАТУС-3: Партнёр клуба</span>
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
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-white/5 text-[10px] text-purple-300 font-medium">
              🚀 <b>Сетевой доход:</b> +2% со всех оплат участников 2-го уровня сети!
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* БЛОК 3: РЕФЕРАЛЬНАЯ СИСТЕМА (ТЕПЕРЬ СТРОГО ВЫШЕ ШЕРИНГА) */}
      {/* ======================================================== */}
      <div className="p-5 rounded-3xl bg-[#181B20] border border-[#D4AF37]/35 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              РЕФЕРАЛЬНАЯ СИСТЕМА (+100 БОНУСОВ)
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
            {referrals.length} приглашено
          </span>
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          Приглашайте близких по духу предпринимателей. За каждого зарегистрированного резидента вы получаете <b>+100 бонусов</b>. Наберите 10 человек (1 000 бонусов) — и получите <b>бесплатное посещение бани</b> и <b>СТАТУС-1</b>!
        </p>

        {/* Telegram Referral Link */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-semibold text-neutral-400">
            Ваша ссылка для Telegram:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={tgLink}
              className="w-full bg-black/60 text-xs text-sky-400 px-3 py-2.5 rounded-xl border border-white/10 select-all font-mono"
            />
            <button
              onClick={() => copyToClipboard(tgLink, true)}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] shrink-0 transition-colors cursor-pointer"
              title="Скопировать"
            >
              {copiedTg ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
            <button
              onClick={handleShareTelegram}
              className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white text-xs font-bold flex items-center gap-1 shrink-0 shadow-md hover:opacity-95 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>TG</span>
            </button>
          </div>
        </div>

        {/* Web Referral Link */}
        <div className="space-y-1.5 pt-1">
          <label className="block text-[11px] font-semibold text-neutral-400">
            Ваша ссылка для браузера:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={webLink}
              className="w-full bg-black/60 text-xs text-neutral-300 px-3 py-2.5 rounded-xl border border-white/10 select-all font-mono"
            />
            <button
              onClick={() => copyToClipboard(webLink, false)}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] shrink-0 transition-colors cursor-pointer"
              title="Скопировать"
            >
              {copiedWeb ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Task #100: Large Golden ПОДЕЛИТЬСЯ Button */}
        <div className="pt-2">
          <button
            onClick={handleMainShare}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/20 hover:opacity-95 active:scale-[0.99] cursor-pointer"
          >
            {copiedMainShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4 fill-current" />}
            <span>{copiedMainShare ? 'Приглашение скопировано в буфер!' : '🔗 ПОДЕЛИТЬСЯ'}</span>
          </button>
        </div>

        {/* List of My Referrals + Broadcast to Referrals button */}
        <div className="pt-3 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
              Приглашенные вами резиденты ({referrals.length})
            </h4>

            {referrals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowRefBroadcast(true)}
                className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30 text-[11px] font-bold hover:bg-sky-500/30 transition-all cursor-pointer flex items-center gap-1"
              >
                <Send className="w-3 h-3" />
                <span>📢 Рассылка моим</span>
              </button>
            )}
          </div>

          {referrals.length > 0 ? (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {referrals.map(ref => {
                const cleanTg = (ref.username || ref.contact || '').replace('@', '').trim();
                const hasTg = cleanTg && !cleanTg.startsWith('+');
                const chatUrl = hasTg ? `https://t.me/${cleanTg}` : ref.contact ? `tel:${ref.contact}` : null;

                return (
                  <div
                    key={ref.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ref.avatar_url && !ref.avatar_url.includes('unsplash') ? (
                        <img
                          src={ref.avatar_url}
                          alt={ref.full_name}
                          className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/30 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-xs text-[#F3E5AB] shrink-0">
                          {ref.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {ref.full_name}
                        </div>
                        <div className="text-[10px] text-neutral-400 truncate">
                          {ref.niche || 'Резидент клуба'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-emerald-400 font-bold">
                        +100
                      </span>
                      {chatUrl && (
                        <a
                          href={chatUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30 text-[10px] font-bold hover:bg-sky-500/30 transition-all"
                        >
                          💬 Написать
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-black/30 border border-dashed border-white/10 text-center text-xs text-neutral-400">
              Вы еще никого не пригласили. Отправьте ссылку друзьям и заработайте бесплатную баню!
            </div>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* БЛОК 4: ШЕРИНГ КОНТАКТОВ (QR-ВИЗИТКА)                   */}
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
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`https://t.me/${botUsername}?start=card_${user.id}`)}`}
              alt="QR Code Визитка"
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

        {myPhotos.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {myPhotos.map(photo => (
              <div
                key={photo.id}
                className="rounded-2xl overflow-hidden bg-black/40 border border-white/10 flex flex-col justify-between"
              >
                <div
                  className="aspect-square relative cursor-pointer"
                  onClick={() => setFullscreenPhoto(photo.photo_url)}
                >
                  <img
                    src={photo.photo_url}
                    alt={photo.caption || 'Фото'}
                    className="w-full h-full object-cover"
                  />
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
                  Выберите файл:
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="w-full text-xs text-neutral-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#D4AF37]/20 file:text-[#F3E5AB] hover:file:bg-[#D4AF37]/30"
                  required
                />
                {photoBase64 && (
                  <div className="mt-2">
                    <img src={photoBase64} alt="Preview" className="h-32 rounded-xl object-cover border border-white/10 mx-auto" />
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
          <img
            src={fullscreenPhoto}
            alt="Fullscreen"
            className="max-h-[85vh] max-w-[95vw] object-contain rounded-xl shadow-2xl"
          />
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
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1">
                    Имя <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    type="text"
                    value={editFirst}
                    onChange={e => setEditFirst(e.target.value)}
                    placeholder="Иван"
                    className={`w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border transition-colors ${
                      editFirst && !isEditFirstValid
                        ? 'border-red-500/70 focus:border-red-500'
                        : 'border-white/10 focus:border-[#D4AF37]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1">
                    Фамилия <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    type="text"
                    value={editLast}
                    onChange={e => setEditLast(e.target.value)}
                    placeholder="Иванов"
                    className={`w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border transition-colors ${
                      editLast && !isEditLastValid
                        ? 'border-red-500/70 focus:border-red-500'
                        : 'border-white/10 focus:border-[#D4AF37]'
                    }`}
                  />
                </div>
              </div>

              <div>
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
                    editNiche && !isEditNicheValid
                      ? 'border-red-500/70 focus:border-red-500'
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
                  Мой запрос (что ищу) <span className="text-[#D4AF37]">*</span>
                </label>
                <textarea
                  rows={2}
                  value={editRequests}
                  onChange={e => setEditRequests(e.target.value)}
                  placeholder="Ищу соинвесторов, партнеров, обмен опытом..."
                  className={`w-full bg-[#181B20] text-xs text-white p-2 rounded-xl border transition-colors resize-none ${
                    editRequests && !isEditRequestsValid
                      ? 'border-red-500/70 focus:border-red-500'
                      : 'border-white/10 focus:border-[#D4AF37]'
                  }`}
                />
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Чем полезен клубу <span className="text-[#D4AF37]">*</span>
                </label>
                <textarea
                  rows={2}
                  value={editOffers}
                  onChange={e => setEditOffers(e.target.value)}
                  placeholder="Опыт в IT, связи с фондами, аудит бизнес-процессов..."
                  className={`w-full bg-[#181B20] text-xs text-white p-2 rounded-xl border transition-colors resize-none ${
                    editOffers && !isEditOffersValid
                      ? 'border-red-500/70 focus:border-red-500'
                      : 'border-white/10 focus:border-[#D4AF37]'
                  }`}
                />
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Контакт (Telegram или телефон) <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="text"
                  value={editContact}
                  onChange={e => setEditContact(e.target.value)}
                  placeholder="@username или +7..."
                  className={`w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border transition-colors ${
                    editContact && !isEditContactValid
                      ? 'border-red-500/70 focus:border-red-500'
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
                  disabled={saving || !isEditFormValid}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isEditFormValid && !saving
                      ? 'bg-[#D4AF37] text-black hover:opacity-95'
                      : 'bg-white/5 text-neutral-500 cursor-not-allowed'
                  }`}
                >
                  {saving ? 'Сохраняем...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
