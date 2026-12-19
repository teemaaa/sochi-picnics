import React, { useState, useEffect, useRef } from 'react';
import { GuestMultiPickerModal } from '../components/GuestMultiPickerModal';
import PackOfferCard from '../components/PackOfferCard';
import ShareSheetModal from '../components/ShareSheetModal';
import { User, PicnicEvent, Attendee } from '../types';
import { api } from '../services/api';
import { openTelegramUrl } from '../utils/telegramLinks';
import {
  Calendar, MapPin, Clock, Users, Flame, Gift, Copy, Check,
  Upload, CheckCircle, AlertCircle, Send, Sparkles, Trophy, Share2, ShieldCheck, Handshake, Search, X,
  ChevronLeft, ChevronRight
} from 'lucide-react';

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
  onOpenAdmin?: () => void;
  onOpenPartners?: () => void;
  onSelectResident?: (resident: User) => void;
  pendingReceiptsCount?: number;
}

// Встреча активна, если её дата в будущем, либо сегодня и ещё не прошло 17:00 МСК (окончание пикника).
// После 17:00 МСК день считается прошедшим — дата уезжает влево, активной становится следующая.
// Порог привязан к Москве (UTC+3), а не к часовому поясу браузера, чтобы у всех было одинаково.
const EVENT_PASS_HOUR_MSK = 17;

// UTC-поля этого объекта == московское настенное время (МСК = фикс. UTC+3, без перехода на лето)
const mskNow = (d: Date) => new Date(d.getTime() + 3 * 3600000);

const localTodayStr = (now: Date) => {
  const m = mskNow(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${m.getUTCFullYear()}-${pad(m.getUTCMonth() + 1)}-${pad(m.getUTCDate())}`;
};

const isEventUpcoming = (dateStr: string, now: Date = new Date()): boolean => {
  const today = localTodayStr(now);
  if (dateStr > today) return true;
  if (dateStr < today) return false;
  return mskNow(now).getUTCHours() < EVENT_PASS_HOUR_MSK;
};

export const PicnicView: React.FC<Props> = ({ user, onUserUpdated, onOpenAdmin, onOpenPartners, onSelectResident, pendingReceiptsCount = 0 }) => {
  const [events, setEvents] = useState<PicnicEvent[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [carouselOffset, setCarouselOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  // Booking states
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [showGlavnoeVideo, setShowGlavnoeVideo] = useState(false);
  const [eventsError, setEventsError] = useState(false);
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [ticketCount, setTicketCount] = useState<number>(0);
  const [bonusTicketCount, setBonusTicketCount] = useState<number>(1);
  const [bonusGuestIds, setBonusGuestIds] = useState<number[]>([]);
  const [showBonusGuestPicker, setShowBonusGuestPicker] = useState<boolean>(false);

  const [selectedSecondGuest, setSelectedSecondGuest] = useState<User | null>(null);
  const [secondGuestName, setSecondGuestName] = useState<string>('');
  const [residentsList, setResidentsList] = useState<User[]>([]);
  const [loadingResidents, setLoadingResidents] = useState<boolean>(false);
  const [showGuestSelectorModal, setShowGuestSelectorModal] = useState<boolean>(false);
  const [guestSearch, setGuestSearch] = useState<string>('');
  const [pendingGuestToConfirm, setPendingGuestToConfirm] = useState<User | null>(null);
  const [customGuestMode, setCustomGuestMode] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingMessage, setBookingMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [shareData, setShareData] = useState<{ title: string; text: string; url: string } | null>(null);

  const loadResidentsForGuest = async () => {
    if (residentsList.length > 0) return;
    try {
      setLoadingResidents(true);
      const res = await api.getResidents();
      if (res?.residents) {
        setResidentsList(res.residents.filter(r => r.id !== user.id));
      }
    } catch (err) {
      console.error('Failed to load residents for guest selector:', err);
    } finally {
      setLoadingResidents(false);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const res = await api.getUpcomingEvents(user.id);
      setEventsError(false);
      if (res.events && res.events.length > 0) {
        setEvents(res.events);

        // Ближайшая встреча: сегодняшний день считается прошедшим после 17:00 МСК (окончание пикника).
        // До 17:00 МСК суббота остаётся активной (золотой), после — карусель сдвигается на следующую.
        const upcomingIdx = res.events.findIndex(e => isEventUpcoming(e.date));
        const targetIdx = upcomingIdx >= 0 ? upcomingIdx : res.events.length - 1;
        setSelectedIndex(targetIdx);

        // Карусель: ближайшая дата первой, прошедшие уезжают влево
        const initialOffset = Math.max(0, Math.min(targetIdx, res.events.length - 4));
        setCarouselOffset(initialOffset);
      }
    } catch (err) {
      console.error('Failed to load events:', err);
      setEventsError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [user.id]);

  // Если день встречи прошёл, пока приложение открыто — при возврате на вкладку сдвигаем карусель
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const cur = events[selectedIndex];
      if (cur && !isEventUpcoming(cur.date)) loadEvents();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [events, selectedIndex]);

  const currentEvent = events[selectedIndex] || null;

  // Format date helper: "31 ОКТ, СУБ"
  const formatDateLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const months = [
        'ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЯ', 'ИЮН',
        'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'
      ];
      const days = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СУБ'];
      return {
        dayNum: d.getDate(),
        month: months[d.getMonth()],
        dayOfWeek: days[d.getDay()],
        full: `${d.getDate()} ${months[d.getMonth()]}, ${days[d.getDay()]}`
      };
    } catch {
      return { dayNum: '', month: '', dayOfWeek: '', full: dateStr };
    }
  };

  // Predefined event descriptions for Saturday dates
  const DATE_DESCRIPTIONS: Record<string, string> = {
    '2026-10-31': 'Пикник, баня и нетворкинг в кругу новых и старых друзей. 5 часов отдыха, парения, вкусного шашлыка и душевного общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.',
    '2026-11-07': 'Отдых, сочный шашлык и правильный нетворкинг в кругу близких по духу людей. 5 часов жара, уюта и живого общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.',
    '2026-11-14': 'Горячая баня, сочный шашлык и крутые знакомства в приятной компании. 5 часов полной перезагрузки, душевных разговоров и качественного отдыха. Розыгрыш бесплатного посещения следующей бани.',
    '2026-11-21': 'Атмосферный пикник, жаркая банька и полезные знакомства в кругу своих. 5 часов вкусной еды, качественного релакса и отличного настроения. Розыгрыш бесплатного посещения следующей бани.',
    '2026-11-28': 'Пикник, баня и нетворкинг в кругу новых и старых друзей. 5 часов отдыха, парения, вкусного шашлыка и душевного общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.',
    '2026-12-05': 'Отдых, сочный шашлык и правильный нетворкинг в кругу близких по духу людей. 5 часов жара, уюта и живого общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.',
    '2026-12-12': 'Горячая баня, сочный шашлык и крутые знакомства в приятной компании. 5 часов полной перезагрузки, душевных разговоров и качественного отдыха. Розыгрыш бесплатного посещения следующей бани.',
    '2026-12-19': 'Атмосферный пикник, жаркая банька и полезные знакомства в кругу своих. 5 часов вкусной еды, качественного релакса и отличного настроения. Розыгрыш бесплатного посещения следующей бани.',
    '2026-12-26': 'Предновогодний банный пикник в кругу друзей и единомышленников. 5 часов отдыха, парения, шашлыка и подведения итогов года. Розыгрыш бесплатного посещения следующей бани.',
  };

  // Copy SBP phone
  const handleCopyPhone = () => {
    if (!currentEvent?.sbp_phone) return;
    navigator.clipboard.writeText(currentEvent.sbp_phone.replace(/[^\d+]/g, ''));
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  // Point 83: Share and copy referral link
  const handleShareRef = () => {
    api.recordShare(user.id);
    const refUrl = `https://pikniki-sochi.ru/?ref=${user.id}`;
    const fullText = `Сообщество предпринимателей и активных людей Сочи.\n\nКаждая суббота с 12:00 до 17:00 Баня + Пикник + Шашлык + Нетворкинг\n\n🤝 40 человек\n💰 990 руб/чел\n\n❤️ ПРИСОЕДИНЯЙТЕСЬ`;
    setShareData({
      title: 'Поделиться приглашением',
      text: fullText,
      url: refUrl
    });
  };

  const handleCopyRef = () => {
    api.recordShare(user.id);
    const refUrl = `https://t.me/Pikniki_Sochi_bot?start=ref_${user.id}`;
    navigator.clipboard.writeText(refUrl);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleOpenAdminTelegram = () => {
    const adminUrl = 'https://t.me/bogdiscipliny_admin';
    openTelegramUrl(adminUrl);
  };

  // Handle Receipt Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setBookingMessage({ text: 'Размер файла превышает 10 МБ', isError: true });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      setReceiptBase64(base64);
      setReceiptPreview(base64);
      setBookingMessage(null);
    };
    reader.readAsDataURL(file);
  };

  // Submit SBP Booking
  const handleSbpBooking = async () => {
    if (!currentEvent || !receiptBase64) {
      setBookingMessage({ text: 'Пожалуйста, прикрепите чек об оплате', isError: true });
      return;
    }
    if (ticketCount < 1) {
      setBookingMessage({ text: 'Сначала укажите количество билетов (нажмите +)', isError: true });
      return;
    }

    try {
      setSubmitting(true);
      setBookingMessage(null);

      // 1. Upload receipt
      const uploadRes = await api.uploadReceipt(receiptBase64, 'receipt.jpg');
      if (!uploadRes.success || !uploadRes.receipt_url) {
        throw new Error('Не удалось загрузить чек');
      }

      // 2. Create booking
      const res = await api.createBooking({
        eventId: currentEvent.id,
        userId: user.id,
        paymentMethod: 'sbp',
        receiptUrl: uploadRes.receipt_url,
        ticketCount,
        secondGuestUserId: ticketCount > 1 ? selectedSecondGuest?.id : undefined,
        secondGuestName: ticketCount > 1 
          ? (selectedSecondGuest ? selectedSecondGuest.full_name : (secondGuestName.trim() || undefined)) 
          : undefined
      });

      setBookingMessage({ text: res.message || 'Квитанция отправлена на проверку!' });
      setReceiptBase64(null);
      setReceiptPreview(null);
      setTicketCount(0);
      setSelectedSecondGuest(null);
      setSecondGuestName('');
      loadEvents();
    } catch (err: any) {
      console.error(err);
      setBookingMessage({
        text: err?.response?.data?.error || 'Ошибка отправки квитанции',
        isError: true
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Submit 1000 Bonus Booking
  const handleBonusBooking = async () => {
    if (!currentEvent) return;
    const neededBonus = Math.max(1, bonusTicketCount) * 1000;
    if (user.bonus_balance < neededBonus) {
      setBookingMessage({
        text: `У вас ${user.bonus_balance} бонусов. Для оплаты нужно ${neededBonus.toLocaleString('ru-RU')} бонусов${bonusTicketCount > 1 ? ` за ${bonusTicketCount} места` : ''}.`,
        isError: true
      });
      return;
    }

    try {
      setSubmitting(true);
      setBookingMessage(null);

      const bonusTickets = Math.max(1, bonusTicketCount);
      const bonusCost = bonusTickets * 1000;

      const res = await api.createBooking({
        eventId: currentEvent.id,
        userId: user.id,
        paymentMethod: 'bonus_1000',
        ticketCount: bonusTickets,
        guestUserIds: bonusTickets > 1 ? bonusGuestIds : []
      });

      setBookingMessage({ text: res.message || (bonusTickets > 1
        ? `Готово! Оплачено ${bonusTickets} места за ${bonusCost.toLocaleString('ru-RU')} бонусов.`
        : 'Поздравляем! Вы успешно записаны за 1 000 бонусов!') });
      onUserUpdated({
        ...user,
        bonus_balance: Math.max(0, user.bonus_balance - bonusCost)
      });
      setBonusGuestIds([]);
      setBonusTicketCount(1);
      loadEvents();
    } catch (err: any) {
      setBookingMessage({
        text: err?.response?.data?.error || 'Ошибка списания бонусов',
        isError: true
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!currentEvent) {
    return (
      eventsError ? (
        <div className="p-6 text-center space-y-3">
          <p className="text-sm text-neutral-300">Не удалось загрузить расписание пикников.</p>
          <p className="text-[11px] text-neutral-500">Проверьте интернет — и попробуйте ещё раз.</p>
          <button
            type="button"
            onClick={loadEvents}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black cursor-pointer"
          >
            🔄 Повторить загрузку
          </button>
        </div>
      ) : (
        <div className="p-6 text-center text-neutral-400">
          Нет доступных пикников в расписании.
        </div>
      )
    );
  }

  const isUserConfirmed = currentEvent.user_booking_status === 'confirmed';
  const isUserPending = currentEvent.user_booking_status === 'pending_verification';
  const selectedDateLabel = formatDateLabel(currentEvent.date);
  const currentEventDescription = DATE_DESCRIPTIONS[currentEvent.date] || currentEvent.description;

  const bonusCost = bonusTicketCount * 1000;
  const bonusSeatsWord = bonusTicketCount === 1 ? 'место' : 'места';
  const canAffordBonus = (user.bonus_balance || 0) >= bonusCost;

  return (
    <div className="p-4 space-y-5 pb-24">
      {/* Hero Visual Card */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/35 shadow-2xl bg-gradient-to-b from-[#181B20] to-[#121417]">
        {/* Banner Image */}
        <div className="relative h-56 w-full overflow-hidden">
          <img
            src="/images/bath-chan-mountains.jpg"
            alt="Банный Нетворкинг Сочи"
            className="w-full h-full object-cover brightness-[0.88] contrast-[1.08]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121417] via-[#121417]/60 to-black/30" />

          {/* Badges */}
          <div className="absolute top-3 left-3 flex gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#D4AF37] text-black shadow-lg flex items-center gap-1">
              <Flame className="w-3 h-3 fill-black" />
              Премиум клуб
            </span>
          </div>

          <div className="absolute top-3 right-3">
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-black/60 backdrop-blur-md text-[#2ECC71] border border-[#2ECC71]/40 flex items-center gap-1">
              <Users className="w-3 h-3" />
              Осталось: {Math.max(0, 40 - (currentEvent.confirmed_count || 0))} из 40 мест
            </span>
          </div>

          <div className="absolute bottom-3 left-4 right-4">
            <h1 className="text-2xl font-black text-white tracking-wide drop-shadow-md">
              Банный Нетворкинг
            </h1>
            <div className="flex items-center gap-3 text-xs text-neutral-300 mt-1">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                {currentEvent.location || 'Хоста, СНТ Рассвет, д. 8А'}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                {currentEvent.time || '12:00 - 17:00'}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Selector of Upcoming Dates with Carousel & Auto-Sync */}
        {(() => {
          const PAGE_SIZE = 4;
          const totalPages = Math.max(1, Math.ceil(events.length / PAGE_SIZE));
          const currentPage = Math.min(totalPages, Math.floor(carouselOffset / PAGE_SIZE) + 1);
          const visibleEvents = events.slice(carouselOffset, carouselOffset + PAGE_SIZE);

          const handlePrevPage = () => {
            if (carouselOffset > 0) {
              const prevOffset = Math.max(0, carouselOffset - 1);
              setCarouselOffset(prevOffset);
              if (selectedIndex > prevOffset + PAGE_SIZE - 1) {
                setSelectedIndex(prevOffset + PAGE_SIZE - 1);
              }
              setBookingMessage(null);
            }
          };

          const handleNextPage = () => {
            if (carouselOffset + PAGE_SIZE < events.length) {
              const nextOffset = carouselOffset + 1;
              setCarouselOffset(nextOffset);
              if (selectedIndex < nextOffset) {
                setSelectedIndex(nextOffset);
              }
              setBookingMessage(null);
            }
          };

          const todayStr = new Date().toISOString().split('T')[0];

          return (
            <div className="p-4 border-b border-white/10">
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={carouselOffset === 0}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all ${
                    carouselOffset === 0
                      ? 'border-white/5 text-neutral-600 cursor-not-allowed opacity-30'
                      : 'border-[#D4AF37]/40 bg-[#181B20] text-[#D4AF37] hover:bg-[#D4AF37]/20 active:scale-95 cursor-pointer'
                  }`}
                  title="Предыдущие даты"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="text-center">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-widest block">
                    ВЫБЕРИТЕ ДАТУ
                  </span>
                  <span className="text-[10px] text-[#D4AF37] font-semibold">
                    Страница {currentPage} из {totalPages}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={carouselOffset + PAGE_SIZE >= events.length}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all ${
                    carouselOffset + PAGE_SIZE >= events.length
                      ? 'border-white/5 text-neutral-600 cursor-not-allowed opacity-30'
                      : 'border-[#D4AF37]/40 bg-[#181B20] text-[#D4AF37] hover:bg-[#D4AF37]/20 active:scale-95 cursor-pointer'
                  }`}
                  title="Следующие даты"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-1">
                {visibleEvents.map((ev, pageIdx) => {
                  const globalIdx = carouselOffset + pageIdx;
                  const dt = formatDateLabel(ev.date);
                  const isSelected = globalIdx === selectedIndex;
                  const isPast = ev.date < todayStr;

                  return (
                    <div key={ev.id} className="relative flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIndex(globalIdx);
                          setBookingMessage(null);
                        }}
                        className={`w-full py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-b from-[#D4AF37] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/30 scale-[1.03] font-bold ring-2 ring-[#D4AF37]'
                            : isPast
                            ? 'bg-[#181B20]/60 text-neutral-500 border border-white/5 opacity-60'
                            : 'bg-[#181B20] text-[#D4AF37] border border-[#D4AF37]/30 hover:border-[#D4AF37]/70'
                        }`}
                      >
                        <span
                          className={`text-[10px] uppercase font-bold tracking-wider ${
                            isSelected ? 'text-black/90 font-extrabold' : isPast ? 'text-neutral-500' : 'text-[#D4AF37]/90'
                          }`}
                        >
                          {dt.dayOfWeek}
                        </span>
                        <span
                          className={`text-xs font-black my-0.5 leading-tight whitespace-nowrap ${
                            isSelected ? 'text-black' : isPast ? 'text-neutral-500' : 'text-[#F3E5AB]'
                          }`}
                        >
                          {dt.dayNum} {dt.month}
                        </span>
                        {isPast && (
                          <span className="text-[8px] font-bold text-neutral-500 uppercase tracking-tighter">
                            ПРОШЁЛ
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Description & Perks */}
        <div className="p-4 space-y-3 text-xs text-neutral-300 border-b border-white/10">
          <p className="leading-relaxed">
            {currentEventDescription}
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-center flex flex-col justify-start items-center pt-3 pb-3 h-full">
              <span className="block text-[#D4AF37] font-bold leading-tight">5 часов</span>
              <span className="text-neutral-400 text-[10px] mt-1 leading-tight">Мощная<br />перезагрузка</span>
            </div>
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-center flex flex-col justify-start items-center pt-3 pb-3 h-full">
              <span className="block text-[#D4AF37] font-bold leading-tight">40 человек</span>
              <span className="text-neutral-400 text-[10px] mt-1 leading-tight">Своё<br />окружение</span>
            </div>
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-center flex flex-col justify-start items-center pt-3 pb-3 h-full">
              <span className="block text-[#D4AF37] font-bold leading-tight">Розыгрыш</span>
              <span className="text-neutral-400 text-[10px] mt-1 leading-tight">Баня<br />бесплатно</span>
            </div>
          </div>

          {/* Task 161: Line under the blocks */}
          <div className="py-2 px-2 rounded-xl bg-gradient-to-r from-[#D4AF37]/10 via-[#D4AF37]/20 to-[#D4AF37]/10 border border-[#D4AF37]/35 text-center shadow-sm overflow-hidden">
            <span className="text-[length:clamp(8px,2.4vw,11px)] leading-none uppercase font-extrabold text-[#F3E5AB] tracking-normal whitespace-nowrap flex items-center justify-center gap-1">
              <span>🌲 Встречаемся каждую субботу с 12:00 до 17:00</span>
            </span>
          </div>

          {currentEvent.raffle_winner && (
            <div className="p-3.5 bg-gradient-to-r from-[#D4AF37]/20 via-[#D4AF37]/10 to-transparent border border-[#D4AF37]/50 rounded-2xl flex items-start gap-3 shadow-lg">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shrink-0 shadow-md">
                <Trophy className="w-5 h-5 fill-black" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-[11px] font-bold text-[#F3E5AB] flex items-center gap-1.5 flex-wrap">
                  <span>🏆 Победитель розыгрыша:</span>
                  <span className="text-white font-extrabold">{currentEvent.raffle_winner.full_name}</span>
                </div>
                <div className="text-[11px] text-emerald-400 font-medium leading-tight">
                  🎁 Выиграл бесплатную проходку на следующую встречу ({currentEvent.raffle_winner.next_event_date ? formatDateLabel(currentEvent.raffle_winner.next_event_date).full : 'следующий пикник'}) — уже в списке участников!
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Public Attendees List on this Selected Date */}
        <div className="p-4 border-b border-white/10 bg-black/20">
          <div className="mb-3 space-y-0.5">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-[#D4AF37]" />
              УЧАСТНИКИ {selectedDateLabel.dayNum} {selectedDateLabel.month} {selectedDateLabel.dayOfWeek}
            </h3>
            <div className="text-[11px] text-neutral-400 font-semibold pl-6">
              ПОДТВЕРЖДЕНО ({currentEvent.confirmed_count || 0} из 40)
            </div>
          </div>

          {currentEvent.attendees && currentEvent.attendees.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1">
              {currentEvent.attendees.map(att => (
                <div
                  key={att.booking_id}
                  onClick={() => onSelectResident && onSelectResident(att as unknown as User)}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#181B20]/90 border border-white/5 hover:border-[#D4AF37]/40 cursor-pointer active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {att.avatar_url && !att.avatar_url.includes('unsplash') ? (
                      <img
                        src={att.avatar_url}
                        alt={att.full_name}
                        className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/40 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#14161A] via-[#1F232B] to-[#2A2E39] border border-[#D4AF37]/50 flex items-center justify-center font-black text-xs text-[#F3E5AB] shrink-0">
                        {att.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-white truncate">
                          {att.full_name}
                        </span>
                        {/* Status Badges */}
                        {Boolean(att.status_3) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#D4AF37] text-black">
                            Партнёр
                          </span>
                        ) : Boolean(att.status_2) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-black">
                            Амбассадор
                          </span>
                        ) : Boolean(att.status_1) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500 text-black">
                            Завсегдатай
                          </span>
                        ) : null}

                        {/* Discipline Game Badge */}
                        {Boolean(att.in_discipline_game) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                            ⚡ В игре
                          </span>
                        ) : null}

                        {/* Role badges (кто какую функцию закрывает на встрече) */}
                        {Boolean(att.ready_to_grill) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-orange-500/20 text-orange-300 border border-orange-500/30">
                            🍢 Шашлык
                          </span>
                        ) : null}
                        {Boolean(att.ready_to_host) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30">
                            🧺 Хозяюшка
                          </span>
                        ) : null}
                        {Boolean(att.can_organize) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            📣 Админ
                          </span>
                        ) : null}

                        {/* Car Badge */}
                        {Boolean(att.has_car || att.car_status === 'driver') ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            🚗 На авто{att.car_details ? `: ${att.car_details}` : ''}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-neutral-400 truncate">
                        {att.niche || 'Резидент клуба'}
                      </p>
                    </div>
                  </div>

                  {att.username && (
                    <a
                      href={`https://t.me/${att.username.replace('@', '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-sky-400 flex items-center gap-1 shrink-0 ml-2"
                    >
                      <Send className="w-3 h-3" />
                      <span>TG</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 text-center rounded-xl bg-[#181B20]/50 border border-dashed border-white/10 text-neutral-400 text-xs">
              На эту дату пока нет подтвержденных участников. Будьте первыми!
            </div>
          )}
        </div>

        {/* 5.2 Booking & Payment Section */}
        <div className="p-4 bg-[#14161A] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
              Стоимость посещения:
            </span>
            <span className="text-lg font-extrabold text-[#F3E5AB]">
              {currentEvent.price_rub?.toLocaleString('ru-RU')} ₽
            </span>
          </div>

          {/* Booking State Notification */}
          {bookingMessage && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                bookingMessage.isError
                  ? 'bg-red-950/70 border border-red-500/50 text-red-200'
                  : 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-200'
              }`}
            >
              {bookingMessage.isError ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              ) : (
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
              )}
              <span>{bookingMessage.text}</span>
            </div>
          )}

          {isUserPending ? (
            <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-center space-y-1">
              <Clock className="w-8 h-8 text-amber-400 mx-auto animate-pulse" />
              <div className="text-sm font-bold text-white">Чек отправлен на проверку</div>
              <p className="text-xs text-neutral-300">
                Администратор проверяет вашу квитанцию. Как только оплата будет подтверждена, вы получите пуш в Telegram и появится отметка в списке.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {isUserConfirmed && (
                <>
                  <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-center space-y-1">
                    <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto" />
                    <div className="text-sm font-bold text-white">Вы в списке участников!</div>
                    <p className="text-xs text-neutral-300">
                      Ваша оплата на {formatDateLabel(currentEvent.date).full} подтверждена. До встречи в бане!
                    </p>
                  </div>
                </>
              )}

              {/* Спецпредложение — дубликат карточки из раздела «Подарки» (общий компонент) */}
              <PackOfferCard user={user} />

              {/* Вариант 1: Оплата переводом по СБП */}
              <div className="p-3.5 rounded-2xl bg-[#181B20] border border-white/10 space-y-3">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#D4AF37]" />
                  Вариант 1: Оплата переводом по СБП
                </div>

                {/* SBP Details Box */}
                <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-400">Номер телефона:</span>
                    <div className="flex items-center gap-1.5 font-bold text-white">
                      <span>{currentEvent.sbp_phone || '89064381399'}</span>
                      <button
                        onClick={handleCopyPhone}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 text-[#D4AF37] transition-colors"
                        title="Скопировать номер"
                      >
                        {copiedPhone ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-400">Банк:</span>
                    <span className="text-neutral-200">{currentEvent.sbp_bank || 'Т-Банк'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-400">Получатель:</span>
                    <span className="text-neutral-200">{currentEvent.sbp_recipient || 'Любовь К.'}</span>
                  </div>
                </div>

                {/* Ticket Calculator & Dual Booking */}
                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs text-white font-bold block">Количество билетов</span>
                      <span className="text-[10px] text-neutral-400">
                        {ticketCount === 0 ? 'нажмите +, чтобы выбрать' : ticketCount === 1 ? '1 участник' : `${ticketCount} участника`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 bg-[#14161A] p-1 rounded-xl border border-white/10">
                      <button
                        type="button"
                        onClick={() => setTicketCount(prev => Math.max(0, prev - 1))}
                        disabled={ticketCount <= 0}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-white/10 text-white font-black text-sm flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-black text-[#F3E5AB]">
                        {ticketCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTicketCount(prev => prev + 1)}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white font-black text-sm flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                    <span className="text-neutral-400 font-medium">Итого к переводу по СБП:</span>
                    <span className="text-sm font-extrabold text-[#D4AF37]">
                      {(ticketCount * (currentEvent.price_rub || 990)).toLocaleString('ru-RU')} ₽
                    </span>
                  </div>

                  {ticketCount > 1 && (
                    <div className="pt-2.5 border-t border-white/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-[#F3E5AB] font-bold block">
                          Второй участник (резидент клуба):
                        </label>
                        {selectedSecondGuest && (
                          <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                            <Check className="w-3 h-3" /> Выбран
                          </span>
                        )}
                      </div>

                      {selectedSecondGuest ? (
                        <div className="p-2.5 rounded-xl bg-black/60 border border-[#D4AF37]/50 flex items-center justify-between gap-2 shadow-md">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {selectedSecondGuest.avatar_url && !selectedSecondGuest.avatar_url.includes('unsplash') ? (
                              <img
                                src={selectedSecondGuest.avatar_url}
                                alt={selectedSecondGuest.full_name}
                                className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/40 shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-xs text-[#F3E5AB] shrink-0">
                                {selectedSecondGuest.full_name?.charAt(0)?.toUpperCase() || 'Р'}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {selectedSecondGuest.full_name}
                              </div>
                              <div className="text-[10px] text-neutral-400 truncate">
                                {selectedSecondGuest.niche || `@${selectedSecondGuest.username || 'resident'}`}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSecondGuest(null);
                              setSecondGuestName('');
                              loadResidentsForGuest();
                              setShowGuestSelectorModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-[#D4AF37] border border-white/10 shrink-0 transition-colors cursor-pointer"
                          >
                            Изменить
                          </button>
                        </div>
                      ) : customGuestMode ? (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            value={secondGuestName}
                            onChange={(e) => setSecondGuestName(e.target.value)}
                            placeholder="Имя и фамилия гостя"
                            className="w-full px-3 py-2 rounded-xl bg-black/60 border border-[#D4AF37]/40 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setCustomGuestMode(false);
                              loadResidentsForGuest();
                              setShowGuestSelectorModal(true);
                            }}
                            className="text-[10px] text-[#D4AF37] hover:underline cursor-pointer"
                          >
                            ← Выбрать из зарегистрированных в клубе
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              loadResidentsForGuest();
                              setShowGuestSelectorModal(true);
                            }}
                            className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#D4AF37]/60 hover:border-[#D4AF37] bg-[#D4AF37]/5 text-xs text-[#F3E5AB] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm active:scale-[0.99]"
                          >
                            <Users className="w-4 h-4 text-[#D4AF37]" />
                            <span>🔍 Выбрать профиль участника из клуба</span>
                          </button>
                          <div className="text-right">
                            <button
                              type="button"
                              onClick={() => setCustomGuestMode(true)}
                              className="text-[10px] text-neutral-400 hover:text-white cursor-pointer"
                            >
                              или указать имя вручную
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* File Upload for Receipt */}
                <div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*,application/pdf"
                    className="hidden"
                  />

                  {receiptPreview ? (
                    <div className="relative rounded-xl overflow-hidden border border-[#D4AF37]/50 max-h-40 bg-black flex items-center justify-center p-2">
                      <img
                        src={receiptPreview}
                        alt="Чек об оплате"
                        className="max-h-36 object-contain rounded-lg"
                      />
                      <button
                        onClick={() => {
                          setReceiptBase64(null);
                          setReceiptPreview(null);
                        }}
                        className="absolute top-2 right-2 px-2 py-1 rounded-md bg-black/80 text-red-400 text-[10px] font-bold border border-red-500/40"
                      >
                        Заменить
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-3 rounded-xl border-2 border-dashed border-[#D4AF37]/40 hover:border-[#D4AF37] bg-[#D4AF37]/5 text-xs text-[#F3E5AB] font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-[#D4AF37]" />
                      <span>📎 Прикрепить скриншот / квитанцию об оплате</span>
                    </button>
                  )}
                </div>

                {/* Submit Receipt Button */}
                <button
                  onClick={handleSbpBooking}
                  disabled={submitting || !receiptBase64 || ticketCount < 1}
                  className={`w-full py-3.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer ${
                    receiptBase64 && ticketCount >= 1 && !submitting
                      ? 'bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black shadow-[#D4AF37]/25 hover:opacity-95'
                      : 'bg-white/5 text-neutral-500 border border-white/5 cursor-not-allowed opacity-60'
                  }`}
                >
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      Отправляем на проверку...
                    </span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{isUserConfirmed ? '💎 Доплатить — Отправить чек' : '✅ Я оплатил — Отправить на проверку'}</span>
                    </>
                  )}
                </button>
              </div>
              {/* Вариант 2: Оплата бонусами (можно оплатить повторно) */}
              <div className="p-3.5 rounded-2xl bg-[#1A1E24] border border-[#D4AF37]/30 space-y-2">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-[#D4AF37]" />
                  Вариант 2: Оплата бонусами
                </div>

                {/* Info box — как в Варианте Б: отдельный блок с текстом */}
                <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-1.5 text-[11px] leading-tight">
                  <p className="text-neutral-400">
                    1 000 бонусов = 1 бесплатное посещение.
                  </p>
                  <p className="text-[#F3E5AB] font-semibold">
                    👥 Поделись с друзьями: 10 регистраций в приложении = 1 000 бонусов = 1 бесплатное посещение
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs text-white font-bold block">Количество билетов</span>
                      <span className="text-[10px] text-neutral-400">{bonusTicketCount} {bonusSeatsWord}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-[#14161A] p-1 rounded-xl border border-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          setBonusTicketCount(prev => {
                            const next = Math.max(1, prev - 1);
                            setBonusGuestIds(ids => ids.slice(0, next - 1));
                            return next;
                          });
                        }}
                        disabled={bonusTicketCount <= 1}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-white/10 text-white font-black text-sm flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-black text-[#F3E5AB]">
                        {bonusTicketCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBonusTicketCount(prev => prev + 1)}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white font-black text-sm flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                    <span className="text-neutral-400 font-medium">Итого бонусами:</span>
                    <span className="text-sm font-extrabold text-[#D4AF37]">
                      {bonusCost.toLocaleString('ru-RU')}
                    </span>
                  </div>
                </div>

                {bonusTicketCount > 1 && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        loadResidentsForGuest();
                        setShowBonusGuestPicker(true);
                      }}
                      className="w-full py-2 px-3 rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#D4AF37]/5 text-[11px] text-[#F3E5AB] font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Кого записываем · выбрано {bonusGuestIds.length} из {bonusTicketCount - 1}</span>
                    </button>

                    {bonusGuestIds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {bonusGuestIds.map(id => {
                          const g = residentsList.find(r => r.id === id);
                          return (
                            <span
                              key={id}
                              className="px-2 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[10px] text-[#F3E5AB] flex items-center gap-1.5"
                            >
                              <span className="truncate max-w-[130px]">{g?.full_name || (g?.username ? `@${g.username}` : `#${id}`)}</span>
                              <button
                                type="button"
                                onClick={() => setBonusGuestIds(prev => prev.filter(x => x !== id))}
                                className="text-neutral-400 hover:text-white cursor-pointer"
                              >
                                ✕
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={handleBonusBooking}
                  disabled={submitting || !canAffordBonus}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    canAffordBonus
                      ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg hover:opacity-95'
                      : 'bg-white/5 text-neutral-500 border border-white/5 cursor-not-allowed opacity-60'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>
                    {canAffordBonus
                      ? `🎁 Оплатить ${bonusCost.toLocaleString('ru-RU')} бонусами · ${bonusTicketCount} ${bonusSeatsWord}`
                      : `У вас ${user.bonus_balance || 0} / ${bonusCost.toLocaleString('ru-RU')} бонусов`}
                  </span>
                </button>

                {/* Поделиться ссылкой под Вариантом А */}
                <div className="pt-2 border-t border-white/5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShareRef}
                    className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md hover:opacity-95 cursor-pointer active:scale-[0.98]"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>📤 ПОДЕЛИСЬ ССЫЛКОЙ</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyRef}
                    className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] text-xs font-bold flex items-center gap-1 border border-white/10 cursor-pointer active:scale-95 shrink-0"
                    title="Скопировать реферальную ссылку"
                  >
                    {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRef ? 'Скопировано!' : '📋'}</span>
                  </button>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* ‼️ ПРАВИЛА БАННОГО ПИКНИКА                                */}
      {/* ======================================================== */}
      <div 
        className="p-5 rounded-2xl bg-[#14161A]/95 shadow-xl space-y-4 text-white"
        style={{
          border: '1px solid rgba(212, 175, 55, 0.3)'
        }}
      >
        {/* Заголовок блока */}
        <div className="flex items-center gap-2">
          <span className="text-lg">‼️</span>
          <h2 className="text-sm font-black uppercase tracking-wider text-white">
            ПРАВИЛА БАННОГО ПИКНИКА
          </h2>
        </div>

        {/* Список правил */}
        <div className="space-y-3 text-xs text-neutral-200">
          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div className="leading-relaxed">
              <strong className="text-white">Нет Алкоголя</strong>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <div className="leading-relaxed">
              <strong className="text-white">Можно с детьми</strong>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <div className="leading-relaxed">
              <strong className="text-white">Оплата участия 990 руб.</strong> Ребёнок 490 руб.
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              4
            </span>
            <div className="leading-relaxed">
              <strong className="text-white">Оплата не возвращается.</strong> Не можешь быть сам, отправь друга
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              5
            </span>
            <div className="leading-relaxed">
              <strong className="text-[#F3E5AB] uppercase">БЕРЁШЬ ВКУСНЯШКИ СЕБЕ И УГОСТИТЬ НОВОГО ЗНАКОМОГО.</strong>{' '}
              <span>ФРУКТЫ, ОВОЩИ, ОРЕШКИ, ЧАЙ, МЁД, ВСЁ ЧТО ХОЧЕШЬ ❤️</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              6
            </span>
            <div className="leading-relaxed space-y-1">
              <div>
                <strong className="text-white">13:00 Шашлык от организатора Пикника и Знакомство</strong>
              </div>
              <p className="text-neutral-300 pl-2.5 border-l-2 border-[#D4AF37]/40 text-[11px]">
                • 30 секунд на презентацию себя — имя, компетенции, ваше предложение или запрос
              </p>
            </div>
          </div>
        </div>

        {/* Футер блока */}
        <div className="pt-3 border-t border-white/10 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-neutral-300">
            <span>Вопросы:</span>
            <button
              type="button"
              onClick={handleOpenAdminTelegram}
              className="text-[#D4AF37] hover:text-[#F3E5AB] font-bold underline cursor-pointer transition-colors"
            >
              @bogdiscipliny_admin
            </button>
          </div>

          <div className="text-[11px] text-neutral-400 italic">
            С уважением, Пикники Сочи
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 📍 ПУНКТ 90: КАК ДОБРАТЬСЯ (ИНТЕРАКТИВНАЯ КАРТА)          */}
      {/* ======================================================== */}
      <div 
        className="p-5 rounded-2xl bg-[#14161A]/95 shadow-xl space-y-4 text-white"
        style={{
          border: '1px solid rgba(212, 175, 55, 0.3)'
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-lg">📍</span>
          <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
            КАК ДОБРАТЬСЯ: ХОСТА, СНТ РАССВЕТ, Д. 8А
          </h2>
        </div>

        {/* Interactive Yandex.Map iframe widget */}
        <div className="relative w-full h-64 rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-black/60 shadow-inner">
          <iframe 
            src="https://yandex.ru/map-widget/v1/?text=%D0%A1%D0%BE%D1%87%D0%B8,+%D0%A5%D0%BE%D1%81%D1%82%D0%B0,+%D0%A1%D0%9D%D0%A2+%D0%A0%D0%B0%D1%81%D1%81%D0%B2%D0%B5%D1%82,+%D0%B4.+8%D0%90&z=16"
            width="100%" 
            height="100%" 
            frameBorder="0" 
            allowFullScreen={true}
            style={{ position: 'relative' }}
            title="Интерактивная карта проезда"
          />
        </div>

        {/* Action Button */}
        <div className="pt-1">
          <a
            href="https://yandex.ru/maps/?text=%D0%A1%D0%BE%D1%87%D0%B8,+%D0%A5%D0%BE%D1%81%D1%82%D0%B0,+%D0%A1%D0%9D%D0%A2+%D0%A0%D0%B0%D1%81%D1%81%D0%B2%D0%B5%D1%82,+%D0%B4.+8%D0%90"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-extrabold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>🗺 Открыть в Яндекс.Картах / Навигаторе</span>
          </a>
        </div>
      </div>

      {/* Видео о клубе — внизу главного раздела */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#101418] to-[#0D0F12] border border-[#D4AF37]/30 space-y-2.5">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-[#D4AF37]" />
          <span className="text-[clamp(10px,3vw,12px)] font-black text-[#F3E5AB] uppercase tracking-wide">Дорога к базе Отдыха</span>
        </div>
        <button
          type="button"
          onClick={() => setShowGlavnoeVideo(true)}
          className="relative w-full rounded-2xl overflow-hidden border border-[#D4AF37]/40 cursor-pointer"
        >
          <img src="/videos/glavnoe-poster.jpg" alt="Дорога к базе Отдыха" className="w-full max-h-[420px] object-cover" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="w-14 h-14 rounded-full bg-[#D4AF37]/90 text-black text-xl flex items-center justify-center shadow-lg shadow-black/40">▶</span>
          </span>
        </button>
      </div>

      {showGlavnoeVideo && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/95 p-2" onClick={() => setShowGlavnoeVideo(false)}>
          <video
            src="/videos/glavnoe.mp4"
            poster="/videos/glavnoe-poster.jpg"
            controls
            autoPlay
            playsInline
            className="max-h-[92vh] w-full max-w-md rounded-2xl"
            onClick={e => e.stopPropagation()}
          />
          <button
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 text-white text-lg flex items-center justify-center cursor-pointer hover:bg-white/20"
            onClick={() => setShowGlavnoeVideo(false)}
          >
            ✕
          </button>
        </div>
      )}

      {/* Second Guest Selection Modal */}
      {showBonusGuestPicker && (
        <GuestMultiPickerModal
          residents={residentsList}
          selectedIds={bonusGuestIds}
          max={Math.max(0, bonusTicketCount - 1)}
          onToggle={(id) =>
            setBonusGuestIds(prev =>
              prev.includes(id) ? prev.filter(x => x !== id) : prev.length < bonusTicketCount - 1 ? [...prev, id] : prev
            )
          }
          onClose={() => setShowBonusGuestPicker(false)}
        />
      )}

      {showGuestSelectorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-[#181B20] border border-[#D4AF37]/50 p-4 space-y-3 shadow-2xl flex flex-col max-h-[82vh]">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-xs font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D4AF37]" />
                <span>Выберите второго участника</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGuestSelectorModal(false)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-3" />
              <input
                type="text"
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
                placeholder="Поиск по имени или нише..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#D4AF37]"
                autoFocus
              />
            </div>

            {/* Residents List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 min-h-[220px] max-h-[50vh] pr-1">
              {loadingResidents ? (
                <div className="py-10 text-center text-xs text-neutral-400">
                  <div className="w-6 h-6 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Загрузка участников клуба...
                </div>
              ) : (() => {
                const query = guestSearch.trim().toLowerCase();
                const filtered = residentsList.filter(r => {
                  if (!query) return true;
                  const nameMatch = r.full_name?.toLowerCase().includes(query);
                  const nicheMatch = r.niche?.toLowerCase().includes(query);
                  const usernameMatch = r.username?.toLowerCase().includes(query);
                  return nameMatch || nicheMatch || usernameMatch;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="py-10 text-center text-xs text-neutral-400">
                      Участник не найден.
                    </div>
                  );
                }

                return filtered.map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setPendingGuestToConfirm(r);
                    }}
                    className="w-full p-2.5 rounded-xl bg-black/40 hover:bg-[#D4AF37]/15 border border-white/5 hover:border-[#D4AF37]/50 flex items-center gap-2.5 text-left transition-all cursor-pointer group"
                  >
                    {r.avatar_url && !r.avatar_url.includes('unsplash') ? (
                      <img
                        src={r.avatar_url}
                        alt={r.full_name}
                        className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/30 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#1A1D24] border border-[#D4AF37]/30 flex items-center justify-center font-bold text-xs text-[#F3E5AB] shrink-0 group-hover:border-[#D4AF37]">
                        {r.full_name?.charAt(0)?.toUpperCase() || 'Р'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white group-hover:text-[#F3E5AB] truncate">
                        {r.full_name}
                      </div>
                      <div className="text-[10px] text-neutral-400 truncate">
                        {r.niche || `@${r.username || 'resident'}`}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-[#D4AF37] opacity-0 group-hover:opacity-100 transition-opacity">
                      Выбрать →
                    </span>
                  </button>
                ));
              })()}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowGuestSelectorModal(false);
                  setCustomGuestMode(true);
                }}
                className="text-[11px] text-neutral-400 hover:text-white cursor-pointer"
              >
                Указать имя вручную
              </button>
              <button
                type="button"
                onClick={() => setShowGuestSelectorModal(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Gifting Ticket (Anti-misclick) */}
      {pendingGuestToConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-sm bg-gradient-to-b from-[#1C1F26] to-[#121418] border border-[#D4AF37]/60 rounded-3xl p-5 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center mx-auto text-2xl shadow-lg shadow-[#D4AF37]/20">
              🎁
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-black text-white uppercase tracking-wider">
                Подтвердите подарок билета
              </h4>
              <p className="text-xs text-neutral-300">
                Вы уверены, что хотите передать второй билет на {formatDateLabel(currentEvent?.date || '').full}?
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-black/50 border border-white/10 flex items-center gap-3 text-left">
              {pendingGuestToConfirm.avatar_url && !pendingGuestToConfirm.avatar_url.includes('unsplash') ? (
                <img src={pendingGuestToConfirm.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/50 shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center font-bold text-sm text-[#F3E5AB] shrink-0">
                  {pendingGuestToConfirm.full_name?.charAt(0) || '+'}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-white truncate">{pendingGuestToConfirm.full_name}</div>
                <div className="text-[10px] text-[#D4AF37] truncate">{pendingGuestToConfirm.niche || `@${pendingGuestToConfirm.username || ''}`}</div>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingGuestToConfirm(null)}
                className="flex-1 py-3 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-neutral-300 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedSecondGuest(pendingGuestToConfirm);
                  setSecondGuestName(pendingGuestToConfirm.full_name);
                  setPendingGuestToConfirm(null);
                  setShowGuestSelectorModal(false);
                  setGuestSearch('');
                }}
                className="flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/25 hover:brightness-105 active:scale-98 cursor-pointer"
              >
                Подтвердить
              </button>
            </div>
          </div>
        </div>
      )}

      {shareData && (
        <ShareSheetModal
          title={shareData.title}
          text={shareData.text}
          url={shareData.url}
          onClose={() => setShareData(null)}
        />
      )}
    </div>
  );
};
