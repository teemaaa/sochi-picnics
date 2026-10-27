import React, { useState, useEffect, useRef } from 'react';
import { User, PicnicEvent, Attendee } from '../types';
import { api } from '../services/api';
import {
  Calendar, MapPin, Clock, Users, Flame, Gift, Copy, Check,
  Upload, CheckCircle, AlertCircle, Send, Sparkles, Trophy, Share2, ShieldCheck, Handshake, Search, X
} from 'lucide-react';

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
  onOpenAdmin?: () => void;
  onOpenPartners?: () => void;
  pendingReceiptsCount?: number;
}

export const PicnicView: React.FC<Props> = ({ user, onUserUpdated, onOpenAdmin, onOpenPartners, pendingReceiptsCount = 0 }) => {
  const [events, setEvents] = useState<PicnicEvent[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // Booking states
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [ticketCount, setTicketCount] = useState<number>(1);
  const [selectedSecondGuest, setSelectedSecondGuest] = useState<User | null>(null);
  const [secondGuestName, setSecondGuestName] = useState<string>('');
  const [residentsList, setResidentsList] = useState<User[]>([]);
  const [loadingResidents, setLoadingResidents] = useState<boolean>(false);
  const [showGuestSelectorModal, setShowGuestSelectorModal] = useState<boolean>(false);
  const [guestSearch, setGuestSearch] = useState<string>('');
  const [customGuestMode, setCustomGuestMode] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingMessage, setBookingMessage] = useState<{ text: string; isError?: boolean } | null>(null);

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
      if (res.events && res.events.length > 0) {
        setEvents(res.events);
      }
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [user.id]);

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
    const refUrl = `https://t.me/Pikniki_Sochi_bot?start=ref_${user.id}`;
    const fullText = `Сообщество предпринимателей и активных людей Сочи.\n\nКаждая суббота с 12:00 до 17:00 Баня + Пикник + Шашлык + Нетворкинг\n\n🤝 40 человек\n💰 990 руб/чел\n\n❤️ ПРИСОЕДИНЯЙТЕСЬ ${refUrl}`;
    const tgUrl = `https://t.me/share/url?text=${encodeURIComponent(fullText)}`;
    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(tgUrl);
    } else {
      window.open(tgUrl, '_blank');
    }
  };

  const handleCopyRef = () => {
    const refUrl = `https://t.me/Pikniki_Sochi_bot?start=ref_${user.id}`;
    navigator.clipboard.writeText(refUrl);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleOpenAdminTelegram = () => {
    const adminUrl = 'https://t.me/bogdiscipliny_admin';
    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(adminUrl);
    } else {
      window.open(adminUrl, '_blank');
    }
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
      setTicketCount(1);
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
    if (user.bonus_balance < 1000) {
      setBookingMessage({
        text: `У вас ${user.bonus_balance} бонусов. Для бесплатного посещения нужно 1 000 бонусов.`,
        isError: true
      });
      return;
    }

    try {
      setSubmitting(true);
      setBookingMessage(null);

      const res = await api.createBooking({
        eventId: currentEvent.id,
        userId: user.id,
        paymentMethod: 'bonus_1000'
      });

      setBookingMessage({ text: 'Поздравляем! Вы успешно записаны за 1 000 бонусов!' });
      onUserUpdated({
        ...user,
        bonus_balance: Math.max(0, user.bonus_balance - 1000)
      });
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
      <div className="p-6 text-center text-neutral-400">
        Нет доступных пикников в расписании.
      </div>
    );
  }

  const isUserConfirmed = currentEvent.user_booking_status === 'confirmed';
  const isUserPending = currentEvent.user_booking_status === 'pending_verification';
  const selectedDateLabel = formatDateLabel(currentEvent.date);
  const currentEventDescription = DATE_DESCRIPTIONS[currentEvent.date] || currentEvent.description;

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
                {currentEvent.location || 'Хоста, СНТ Рассвет, ул.Центральная, д.8А'}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                {currentEvent.time || '12:00 - 17:00'}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Selector of 4 Upcoming Dates */}
        <div className="p-4 border-b border-white/10">
          <div className="text-center mb-3">
            <span className="text-xs font-bold text-neutral-200 uppercase tracking-widest">
              ВЫБЕРИТЕ ДАТУ
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {events.map((ev, idx) => {
              const dt = formatDateLabel(ev.date);
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={ev.id}
                  onClick={() => {
                    setSelectedIndex(idx);
                    setBookingMessage(null);
                  }}
                  className={`py-2.5 px-1.5 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#D4AF37] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/30 scale-[1.03] font-bold'
                      : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-white/20'
                  }`}
                >
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${isSelected ? 'text-black/85 font-extrabold' : 'text-neutral-400'}`}>
                    {dt.dayOfWeek}
                  </span>
                  <span className="text-xs font-black my-0.5 leading-tight whitespace-nowrap">
                    {dt.dayNum} {dt.month}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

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
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#181B20]/90 border border-white/5 hover:border-[#D4AF37]/30 transition-all"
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
                            СТАТУС-3
                          </span>
                        ) : Boolean(att.status_2) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-black">
                            СТАТУС-2
                          </span>
                        ) : Boolean(att.status_1) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500 text-black">
                            СТАТУС-1
                          </span>
                        ) : null}

                        {/* Discipline Game Badge */}
                        {Boolean(att.in_discipline_game) ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                            ⚡ В игре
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

          {isUserConfirmed ? (
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-center space-y-1">
              <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto" />
              <div className="text-sm font-bold text-white">Вы в списке участников!</div>
              <p className="text-xs text-neutral-300">
                Ваша оплата на {formatDateLabel(currentEvent.date).full} подтверждена. До встречи в бане!
              </p>
            </div>
          ) : isUserPending ? (
            <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-center space-y-1">
              <Clock className="w-8 h-8 text-amber-400 mx-auto animate-pulse" />
              <div className="text-sm font-bold text-white">Чек отправлен на проверку</div>
              <p className="text-xs text-neutral-300">
                Администратор проверяет вашу квитанцию. Как только оплата будет подтверждена, вы получите пуш в Telegram и появится отметка в списке.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Option A: Pay with 1000 Bonuses */}
              <div className="p-3.5 rounded-2xl bg-[#1A1E24] border border-[#D4AF37]/30 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-[#D4AF37]" />
                    Вариант А: Оплата бонусами
                  </span>
                  <span className="text-[#D4AF37] font-bold">
                    Баланс: {user.bonus_balance} бонусов
                  </span>
                </div>

                <p className="text-[11px] text-neutral-400 leading-tight">
                  1 000 бонусов = 1 бесплатное посещение = 10 регистраций в приложении по вашей реферальной ссылке (без обязательного посещения).
                </p>

                <button
                  onClick={handleBonusBooking}
                  disabled={submitting || (user.bonus_balance || 0) < 1000}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    (user.bonus_balance || 0) >= 1000
                      ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg hover:opacity-95'
                      : 'bg-white/5 text-neutral-500 border border-white/5 cursor-not-allowed opacity-60'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>
                    {(user.bonus_balance || 0) >= 1000
                      ? '🎁 Оплатить 1 000 бонусами (Бесплатно)'
                      : `У вас ${user.bonus_balance || 0} / 1 000 бонусов`}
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
                    <span>📤 Поделиться ссылкой</span>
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

              {/* Option B: Pay via SBP + Attach Receipt */}
              <div className="p-3.5 rounded-2xl bg-[#181B20] border border-white/10 space-y-3">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#D4AF37]" />
                  Вариант Б: Оплата переводом по СБП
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
                        {ticketCount === 1 ? '1 участник' : `${ticketCount} участника`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 bg-[#14161A] p-1 rounded-xl border border-white/10">
                      <button
                        type="button"
                        onClick={() => setTicketCount(prev => Math.max(1, prev - 1))}
                        disabled={ticketCount <= 1}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-white/10 text-white font-black text-sm flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-black text-[#F3E5AB]">
                        {ticketCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTicketCount(prev => Math.min(5, prev + 1))}
                        disabled={ticketCount >= 5}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-white/10 text-white font-black text-sm flex items-center justify-center transition-colors cursor-pointer active:scale-95"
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
                  disabled={submitting || !receiptBase64}
                  className={`w-full py-3.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer ${
                    receiptBase64 && !submitting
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
                      <span>✅ Я оплатил — Отправить на проверку</span>
                    </>
                  )}
                </button>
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
              <strong className="text-white">Только взрослые с 20 лет</strong>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <div className="leading-relaxed">
              <strong className="text-white">Оплата участия 990 руб</strong>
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
            <div className="leading-relaxed">
              <strong className="text-white">С организатора шашлык</strong>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
              7
            </span>
            <div className="leading-relaxed space-y-1">
              <div>
                <strong className="text-white">В 15:00+- знакомимся:</strong>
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
            КАК ДОБРАТЬСЯ: ХОСТА, СНТ РАССВЕТ, УЛ. ЦЕНТРАЛЬНАЯ, Д. 8А
          </h2>
        </div>

        {/* Interactive Yandex.Map iframe widget */}
        <div className="relative w-full h-64 rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-black/60 shadow-inner">
          <iframe 
            src="https://yandex.ru/map-widget/v1/?text=%D0%A1%D0%BE%D1%87%D0%B8,+%D0%A5%D0%BE%D1%81%D1%82%D0%B0,+%D0%A1%D0%9D%D0%A2+%D0%A0%D0%B0%D1%81%D1%81%D0%B2%D0%B5%D1%82,+%D1%83%D0%BB%D0%B8%D1%86%D0%B0+%D0%A6%D0%B5%D0%BD%D1%82%D1%80%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F,+8%D0%90&z=16"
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
            href="https://yandex.ru/maps/?text=%D0%A1%D0%BE%D1%87%D0%B8,+%D0%A5%D0%BE%D1%81%D1%82%D0%B0,+%D0%A1%D0%9D%D0%A2+%D0%A0%D0%B0%D1%81%D1%81%D0%B2%D0%B5%D1%82,+%D1%83%D0%BB%D0%B8%D1%86%D0%B0+%D0%A6%D0%B5%D0%BD%D1%82%D1%80%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F,+8%D0%90"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-extrabold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>🗺 Открыть в Яндекс.Картах / Навигаторе</span>
          </a>
        </div>
      </div>

      {/* Second Guest Selection Modal */}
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
                      setSelectedSecondGuest(r);
                      setSecondGuestName(r.full_name);
                      setShowGuestSelectorModal(false);
                      setGuestSearch('');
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
    </div>
  );
};
