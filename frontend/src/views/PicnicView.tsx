import React, { useState, useEffect, useRef } from 'react';
import { User, PicnicEvent, Attendee } from '../types';
import { api } from '../services/api';
import {
  Calendar, MapPin, Clock, Users, Flame, Gift, Copy, Check,
  Upload, CheckCircle, AlertCircle, Send, Sparkles, Trophy
} from 'lucide-react';

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
}

export const PicnicView: React.FC<Props> = ({ user, onUserUpdated }) => {
  const [events, setEvents] = useState<PicnicEvent[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // Booking states
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bookingMessage, setBookingMessage] = useState<{ text: string; isError?: boolean } | null>(null);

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

  // Format date helper: "22 октября, ЧТ"
  const formatDateLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const months = [
        'янв', 'фев', 'мар', 'апр', 'мая', 'июн',
        'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'
      ];
      const days = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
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

  // Copy SBP phone
  const handleCopyPhone = () => {
    if (!currentEvent?.sbp_phone) return;
    navigator.clipboard.writeText(currentEvent.sbp_phone.replace(/[^\d+]/g, ''));
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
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
        receiptUrl: uploadRes.receipt_url
      });

      setBookingMessage({ text: res.message || 'Квитанция отправлена на проверку!' });
      setReceiptBase64(null);
      setReceiptPreview(null);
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

  return (
    <div className="p-4 space-y-5 pb-24">
      {/* Hero Visual Card */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/35 shadow-2xl bg-gradient-to-b from-[#181B20] to-[#121417]">
        {/* Banner Image */}
        <div className="relative h-48 w-full overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=900&q=80"
            alt="Банный пикник Сочи"
            className="w-full h-full object-cover brightness-[0.75] contrast-[1.1]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121417] via-transparent to-black/40" />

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
              Осталось: {currentEvent.seats_available} из {currentEvent.capacity} мест
            </span>
          </div>

          <div className="absolute bottom-3 left-4 right-4">
            <h1 className="text-xl font-bold text-white tracking-wide drop-shadow-md">
              {currentEvent.title}
            </h1>
            <div className="flex items-center gap-3 text-xs text-neutral-300 mt-1">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                {currentEvent.location}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                {currentEvent.time}
              </span>
            </div>
          </div>
        </div>

        {/* 5.1 Interactive Selector of 4 Upcoming Dates */}
        <div className="p-4 border-b border-white/10">
          <label className="block text-xs font-semibold text-neutral-300 uppercase tracking-wider mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#D4AF37]" />
              Выберите дату пикника (на месяц вперед)
            </span>
            <span className="text-[10px] text-neutral-500 font-normal">
              4 ближайшие даты
            </span>
          </label>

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
                  className={`p-2.5 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#D4AF37] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/30 scale-[1.03] font-bold'
                      : 'bg-[#181B20] text-neutral-300 border border-white/10 hover:border-white/20'
                  }`}
                >
                  <span className={`text-[10px] uppercase tracking-wider ${isSelected ? 'text-black/80 font-bold' : 'text-neutral-400'}`}>
                    {dt.dayOfWeek}
                  </span>
                  <span className="text-base font-extrabold my-0.5">
                    {dt.dayNum}
                  </span>
                  <span className={`text-[10px] ${isSelected ? 'text-black/80' : 'text-neutral-400'}`}>
                    {dt.month}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Description & Perks */}
        <div className="p-4 space-y-3 text-xs text-neutral-300 border-b border-white/10">
          <p className="leading-relaxed">
            {currentEvent.description}
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
            <div className="p-2 rounded-xl bg-black/40 border border-white/5 text-center">
              <span className="block text-[#D4AF37] font-bold">5 часов</span>
              <span className="text-neutral-400 text-[10px]">релакса и пара</span>
            </div>
            <div className="p-2 rounded-xl bg-black/40 border border-white/5 text-center">
              <span className="block text-[#D4AF37] font-bold">До 15 чел</span>
              <span className="text-neutral-400 text-[10px]">камерный формат</span>
            </div>
            <div className="p-2 rounded-xl bg-black/40 border border-white/5 text-center">
              <span className="block text-[#D4AF37] font-bold">🎰 Розыгрыш</span>
              <span className="text-neutral-400 text-[10px]">проходки на баню</span>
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

        {/* 5.1 Public Attendees List on this Selected Date */}
        <div className="p-4 border-b border-white/10 bg-black/20">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-[#D4AF37]" />
              Участники на {formatDateLabel(currentEvent.date).full} ({currentEvent.attendees?.length || 0})
            </h3>
            <span className="text-[10px] text-[#2ECC71] font-semibold">
              Подтверждено: {currentEvent.confirmed_count}
            </span>
          </div>

          {currentEvent.attendees && currentEvent.attendees.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1">
              {currentEvent.attendees.map(att => (
                <div
                  key={att.booking_id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#181B20]/90 border border-white/5 hover:border-[#D4AF37]/30 transition-all"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={att.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                      alt={att.full_name}
                      className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/40 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">
                          {att.full_name}
                        </span>
                        {/* Status Badges */}
                        {att.status_3 ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#D4AF37] text-black">
                            СТАТУС-3
                          </span>
                        ) : att.status_2 ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-black">
                            СТАТУС-2
                          </span>
                        ) : att.status_1 ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500 text-black">
                            СТАТУС-1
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
                  1 000 бонусов = 1 БЕСПЛАТНОЕ посещение пикника (даются за 10 приглашенных резидентов).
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
                      <span>{currentEvent.sbp_phone}</span>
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
                    <span className="text-neutral-200">{currentEvent.sbp_bank}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-400">Получатель:</span>
                    <span className="text-neutral-200">{currentEvent.sbp_recipient}</span>
                  </div>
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
    </div>
  );
};
