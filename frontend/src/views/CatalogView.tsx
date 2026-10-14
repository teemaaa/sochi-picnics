import React, { useState, useEffect } from 'react';
import { User, ClubEvent, Ride } from '../types.js';
import { api } from '../services/api.js';
import confetti from 'canvas-confetti';
import { 
  Calendar, MapPin, Sparkles, Check, Car, UserCheck, 
  CreditCard, Send, Plus, Users, Utensils, ShieldAlert,
  ChevronRight, ArrowLeft, ExternalLink
} from 'lucide-react';

interface CatalogViewProps {
  user: User;
  selectedEventId?: number | null;
  onRefreshUser: () => void;
}

const CATEGORIES = [
  { id: 'bath', label: 'Банные пикники', icon: '🛁' },
  { id: 'breakfast', label: 'Бизнес-завтраки', icon: '☕' },
  { id: 'mountain', label: 'Горные выезды', icon: '⛰️' },
  { id: 'vip', label: 'VIP-встречи', icon: '💎' },
];

export const CatalogView: React.FC<CatalogViewProps> = ({
  user,
  selectedEventId,
  onRefreshUser,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('bath');
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);

  // Booking states
  const [selectedTicketType, setSelectedTicketType] = useState<'standard' | 'vip'>('standard');
  const [quantity, setQuantity] = useState<number>(1);
  const [usePncDiscount, setUsePncDiscount] = useState<boolean>(true);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'prodamus' | 'pnc'>('card');
  const [isBooking, setIsBooking] = useState<boolean>(false);
  const [showPaymentChoiceModal, setShowPaymentChoiceModal] = useState<boolean>(false);
  const [bookingSuccessModal, setBookingSuccessModal] = useState<any | null>(null);

  // Carpooling states
  const [rides, setRides] = useState<Ride[]>([]);
  const [showAddRideModal, setShowAddRideModal] = useState<boolean>(false);
  const [rideForm, setRideForm] = useState({
    departurePlace: user.car_district || 'Центр Сочи (Морпорт)',
    departureTime: '17:00',
    seatsTotal: 2,
    comment: 'Еду на машине, комфортный салон, есть место для сумок!',
  });

  const loadEvents = () => {
    api.getEvents(activeCategory).then(data => {
      setEvents(data);
      if (selectedEventId) {
        const found = data.find(e => e.id === selectedEventId);
        if (found) loadEventDetails(found.id);
      } else if (data.length > 0 && !selectedEvent) {
        loadEventDetails(data[0].id);
      }
    });
  };

  useEffect(() => {
    loadEvents();
  }, [activeCategory, selectedEventId]);

  const loadEventDetails = async (id: number) => {
    try {
      const details = await api.getEvent(id);
      setSelectedEvent(details);
      // Load rides for this event
      const ridesData = await api.getRides(id);
      setRides(ridesData);
    } catch (e) {
      console.error(e);
    }
  };

  const handleBook = async () => {
    if (!selectedEvent) return;
    setIsBooking(true);
    try {
      const res = await api.bookTicket({
        eventId: selectedEvent.id,
        ticketType: selectedTicketType,
        quantity,
        usePncDiscount,
        paymentMethod,
      });

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#D4AF37', '#2ECC71', '#FFFFFF'],
      });

      setBookingSuccessModal(res);
      onRefreshUser();
      loadEventDetails(selectedEvent.id);
    } catch (err: any) {
      alert(err.message || 'Ошибка бронирования');
    } finally {
      setIsBooking(false);
    }
  };

  const handleJoinRide = async (rideId: number) => {
    try {
      const res = await api.joinRide(rideId);
      alert(res.message);
      if (selectedEvent) loadEventDetails(selectedEvent.id);
    } catch (err: any) {
      alert(err.message || 'Ошибка записи в экипаж');
    }
  };

  const handleCreateRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    try {
      await api.createRide({
        eventId: selectedEvent.id,
        ...rideForm,
      });
      setShowAddRideModal(false);
      alert('Маршрут добавлен! Вы в списке водителей события.');
      loadEventDetails(selectedEvent.id);
    } catch (err: any) {
      alert(err.message || 'Ошибка добавления маршрута');
    }
  };

  // Pricing calculations
  const unitPrice = selectedTicketType === 'vip' 
    ? (selectedEvent?.vip_price_rub || 15000) 
    : (selectedEvent?.std_price_rub || 7500);

  const subtotalRub = unitPrice * quantity;
  const maxDiscount = Math.floor(subtotalRub * 0.20);
  const pncDiscountRub = usePncDiscount ? Math.min(user.pnc_balance, maxDiscount) : 0;
  const totalDueRub = Math.max(0, subtotalRub - pncDiscountRub);

  return (
    <div className="space-y-4 pb-20 animate-in fade-in duration-200">
      {/* Title */}
      <div className="flex items-center gap-2 px-1">
        <span className="text-sm">📅</span>
        <h1 className="text-xs font-black uppercase tracking-wider text-white">
          КАТАЛОГ И БРОНИРОВАНИЕ
        </h1>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 px-1 no-scrollbar">
        {CATEGORIES.map(cat => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => {
                setActiveCategory(cat.id);
                setSelectedEvent(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wide whitespace-nowrap flex items-center gap-1.5 transition-all ${
                isActive
                  ? 'gold-btn shadow-md shadow-gold/30'
                  : 'bg-[#181A1E] text-zinc-300 border border-gold/30 hover:border-gold/60'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Detailed Event Card (Matching Screenshot 3) */}
      {selectedEvent && (
        <div className="luxury-card overflow-hidden mx-1 border border-gold/40">
          {/* Panoramic bath photo */}
          <div className="relative h-44 w-full overflow-hidden">
            <img
              src={selectedEvent.image_url}
              alt={selectedEvent.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#181A1E] via-transparent to-black/30" />
            <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md border border-gold/50 px-2.5 py-1 rounded-full text-[10px] font-bold text-gold">
              {selectedEvent.category_name}
            </div>
            {selectedEvent.is_booked && (
              <div className="absolute top-3 right-3 bg-emerald-950/90 border border-emerald-500 px-2.5 py-1 rounded-full text-[10px] font-bold text-emerald-300 flex items-center gap-1 shadow-md">
                <Check size={12} />
                <span>ПРОХОДКА ОПЛАЧЕНА</span>
              </div>
            )}
          </div>

          <div className="p-4 space-y-3.5">
            <div>
              <h2 className="text-base font-black text-white uppercase tracking-tight flex items-center gap-2">
                <span>🛁</span>
                <span>{selectedEvent.title}</span>
              </h2>
              <div className="flex items-center gap-3 mt-1.5 text-xs text-zinc-300">
                <div className="flex items-center gap-1 text-gold font-bold">
                  <Calendar size={13} />
                  <span>{selectedEvent.date_time}</span>
                </div>
                <div className="flex items-center gap-1 text-zinc-400">
                  <MapPin size={13} className="text-red-400" />
                  <span>{selectedEvent.location}</span>
                </div>
              </div>
            </div>

            {/* Features (5 часов парения, Вечерний ужин, ПРОГРАММА ВЫЕЗДА, Спикер) */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-zinc-300">
                <span>🪵</span>
                <span>5 часов парения</span>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-300">
                <span>🍽️</span>
                <span>Вечерний ужин</span>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-300">
                <span>🚙</span>
                <span className="font-bold text-gold">ПРОГРАММА ВЫЕЗДА</span>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-300">
                <span>🎤</span>
                <span>Спикер: <strong className="text-white">{selectedEvent.speaker || 'Алексей П.'}</strong></span>
              </div>
            </div>

            {/* Section: БИЛЕТЫ */}
            <div className="pt-2 border-t border-zinc-800">
              <div className="flex items-center gap-1.5 text-xs font-bold text-gold uppercase tracking-wide mb-2.5">
                <span>🎫</span>
                <span>БИЛЕТЫ</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {/* 1. СТАНДАРТ */}
                <div
                  onClick={() => setSelectedTicketType('standard')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                    selectedTicketType === 'standard'
                      ? 'border-emerald-500 bg-emerald-950/20 shadow-md shadow-emerald-500/20'
                      : 'border-zinc-800 bg-[#121417] text-zinc-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>СТАНДАРТ: {selectedEvent.std_price_rub.toLocaleString()} ₽</span>
                  </div>

                  {/* Quantity selector inside Standard card if selected */}
                  {selectedTicketType === 'standard' && (
                    <div className="flex items-center gap-1.5 my-2">
                      {[1, 2, 3, 4].map(num => (
                        <button
                          key={num}
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setQuantity(num);
                          }}
                          className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
                            quantity === num
                              ? 'bg-gold border-gold text-black shadow-sm'
                              : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="text-[10px] text-zinc-400 mt-1 font-semibold">
                    {selectedEvent.std_seats_remaining} МЕСТ СВОБОДНО
                  </div>
                </div>

                {/* 2. VIP-МЕСТО */}
                <div
                  onClick={() => setSelectedTicketType('vip')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                    selectedTicketType === 'vip'
                      ? 'border-gold bg-gold/15 shadow-md shadow-gold/20'
                      : 'border-zinc-800 bg-[#121417] text-zinc-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-gold">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>VIP-МЕСТО: {selectedEvent.vip_price_rub.toLocaleString()} ₽</span>
                  </div>

                  {selectedTicketType === 'vip' && (
                    <div className="flex items-center gap-1.5 my-2">
                      {[1, 2, 3, 4].map(num => (
                        <button
                          key={num}
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setQuantity(num);
                          }}
                          className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
                            quantity === num
                              ? 'bg-gold border-gold text-black shadow-sm'
                              : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="text-[10px] text-zinc-400 mt-1 font-semibold">
                    {selectedEvent.vip_seats_remaining} МЕСТ СВОБОДНО
                  </div>
                  <div className="text-[9px] text-gold font-bold flex items-center gap-1 mt-0.5">
                    <span>💎</span>
                    <span>ОСОБЫЙ ДОСТУП</span>
                  </div>
                </div>
              </div>

              {/* PNC Discount Checkbox */}
              <div className="mt-3 p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={usePncDiscount}
                    onChange={e => setUsePncDiscount(e.target.checked)}
                    className="rounded border-gold/40 text-gold focus:ring-0 w-4 h-4"
                  />
                  <span>Списать накопленные баллы PNC (до 20%)</span>
                </label>
                <span className="text-xs font-bold text-gold">
                  -{pncDiscountRub} ₽
                </span>
              </div>

              {/* Payment Method Selector */}
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border ${
                    paymentMethod === 'card'
                      ? 'border-gold bg-gold/15 text-gold'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  💳 Карта / МИР
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('prodamus')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border ${
                    paymentMethod === 'prodamus'
                      ? 'border-gold bg-gold/15 text-gold'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  ⚡ Prodamus
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pnc')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border ${
                    paymentMethod === 'pnc'
                      ? 'border-gold bg-gold/15 text-gold'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  🎁 Баллы PNC
                </button>
              </div>

              {/* Summary and Pay Button */}
              <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between mb-2">
                <span className="text-xs text-zinc-400">Итого к оплате:</span>
                <span className="text-base font-black text-white">
                  {paymentMethod === 'pnc' ? `${unitPrice * quantity} PNC` : `${totalDueRub.toLocaleString()} ₽`}
                </span>
              </div>

              <button
                disabled={isBooking}
                onClick={() => setShowPaymentChoiceModal(true)}
                className="w-full gold-btn py-3.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <CreditCard size={16} />
                <span>ВЫБРАТЬ И ОПЛАТИТЬ</span>
              </button>
            </div>

            {/* UNLOCKED SECTION: Участники события и Трансфер (Кто на тачке) */}
            {selectedEvent.is_booked && (
              <div className="pt-4 border-t border-gold/30 space-y-3.5 animate-in fade-in duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">🚗</span>
                    <h3 className="text-xs font-black uppercase text-gold tracking-wide">
                      ТРАНСФЕР И КАРПУЛИНГ (КТО НА ТАЧКЕ)
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowAddRideModal(true)}
                    className="text-[10px] bg-emerald-950/80 text-emerald-300 border border-emerald-500/50 px-2 py-1 rounded-lg font-bold flex items-center gap-1 hover:bg-emerald-900"
                  >
                    <Plus size={11} />
                    <span>Я на машине</span>
                  </button>
                </div>

                {/* Rides List */}
                <div className="space-y-2">
                  {rides.length === 0 ? (
                    <div className="text-xs text-zinc-400 text-center py-3 bg-[#121417] rounded-xl border border-zinc-800">
                      Пока никто не добавил авто на эту дату. Будьте первым!
                    </div>
                  ) : (
                    rides.map(ride => (
                      <div
                        key={ride.id}
                        className="p-3 bg-[#121417] rounded-xl border border-gold/30 space-y-2"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={ride.driver_avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
                              alt={ride.driver_name}
                              className="w-8 h-8 rounded-full object-cover border border-emerald-500"
                            />
                            <div>
                              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                                <span>{ride.driver_name}</span>
                                {ride.driver_username && (
                                  <a
                                    href={`https://t.me/${ride.driver_username}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[10px] text-blue-400 hover:underline flex items-center gap-0.5"
                                  >
                                    <span>@{ride.driver_username}</span>
                                    <ExternalLink size={10} />
                                  </a>
                                )}
                              </div>
                              <div className="text-[10px] text-gold font-medium">
                                📍 {ride.departure_place} в {ride.departure_time}
                              </div>
                            </div>
                          </div>

                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            ride.seats_available > 0
                              ? 'bg-emerald-950 text-emerald-400 border-emerald-500/40'
                              : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                          }`}>
                            {ride.seats_available > 0 ? `Свободно: ${ride.seats_available} м.` : 'Мест нет'}
                          </span>
                        </div>

                        {ride.comment && (
                          <div className="text-[11px] text-zinc-300 italic pl-1">
                            «{ride.comment}»
                          </div>
                        )}

                        {/* Join button */}
                        {!ride.is_driver && !ride.is_passenger && ride.seats_available > 0 && (
                          <button
                            onClick={() => handleJoinRide(ride.id)}
                            className="w-full py-1.5 bg-gold/15 text-gold border border-gold/40 hover:bg-gold/25 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Car size={13} />
                            <span>Поехать вместе</span>
                          </button>
                        )}

                        {ride.is_passenger && (
                          <div className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                            <Check size={12} />
                            <span>Вы в экипаже этого авто!</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Dietary summary for organizer & attendees */}
                {selectedEvent.dietary_summary && Object.keys(selectedEvent.dietary_summary).length > 0 && (
                  <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-800 space-y-1.5">
                    <div className="text-[11px] font-bold text-zinc-300 uppercase flex items-center gap-1.5">
                      <Utensils size={13} className="text-gold" />
                      <span>Сводка по кухне выезда (уже подтверждено):</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {Object.entries(selectedEvent.dietary_summary).map(([pref, count]: [string, any]) => (
                        <span
                          key={pref}
                          className="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full border border-zinc-700"
                        >
                          {pref}: <strong>{count} чел.</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Ride Modal */}
      {showAddRideModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRide}
            className="luxury-card p-5 max-w-sm w-full space-y-3.5 border border-gold/50 shadow-2xl"
          >
            <h3 className="text-sm font-extrabold text-white uppercase flex items-center gap-2">
              <span>🚗</span>
              <span>Предложить трансфер на авто</span>
            </h3>

            <div>
              <label className="text-[11px] text-zinc-400 font-bold uppercase">Район выезда</label>
              <input
                type="text"
                value={rideForm.departurePlace}
                onChange={e => setRideForm({ ...rideForm, departurePlace: e.target.value })}
                placeholder="Центр Сочи / Адлер / Красная Поляна"
                className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-xl px-3 py-2 text-xs text-white"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-400 font-bold uppercase">Время выезда</label>
                <input
                  type="text"
                  value={rideForm.departureTime}
                  onChange={e => setRideForm({ ...rideForm, departureTime: e.target.value })}
                  placeholder="17:00"
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-xl px-3 py-2 text-xs text-white"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-400 font-bold uppercase">Свободных мест</label>
                <input
                  type="number"
                  min="1"
                  max="6"
                  value={rideForm.seatsTotal}
                  onChange={e => setRideForm({ ...rideForm, seatsTotal: parseInt(e.target.value, 10) })}
                  className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-xl px-3 py-2 text-xs text-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-zinc-400 font-bold uppercase">Комментарий</label>
              <textarea
                rows={2}
                value={rideForm.comment}
                onChange={e => setRideForm({ ...rideForm, comment: e.target.value })}
                className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-xl px-3 py-1.5 text-xs text-white resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddRideModal(false)}
                className="py-2.5 rounded-xl text-xs bg-zinc-800 text-zinc-400 hover:text-white"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="gold-btn py-2.5 rounded-xl text-xs uppercase font-bold"
              >
                Опубликовать
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Choice Confirmation Modal (Section 4) */}
      {showPaymentChoiceModal && selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="luxury-card p-5 max-w-sm w-full space-y-4 border border-gold shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-2.5">
              <div>
                <h3 className="text-xs font-black uppercase text-white tracking-wide">
                  Подтверждение бронирования
                </h3>
                <div className="text-[10px] text-gold font-bold truncate max-w-[240px]">
                  {selectedEvent.title}
                </div>
              </div>
              <button
                onClick={() => setShowPaymentChoiceModal(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-[#121417] rounded-xl border border-zinc-800 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">Тариф:</span>
                <strong className="text-white">{selectedTicketType === 'vip' ? 'VIP-МЕСТО' : 'СТАНДАРТ'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Количество:</span>
                <strong className="text-gold">{quantity} чел.</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Скидка PNC:</span>
                <span className="text-emerald-400 font-bold">-{pncDiscountRub} ₽</span>
              </div>
            </div>

            {/* 3 Payment Options from Section 4 */}
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block">Выберите способ оплаты</label>

              {/* Option 1: Оплатить PNC */}
              <button
                type="button"
                onClick={() => setPaymentMethod('pnc')}
                className={`w-full p-2.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                  paymentMethod === 'pnc'
                    ? 'border-gold bg-gold/15 text-gold font-bold'
                    : 'border-zinc-800 bg-[#121417] text-zinc-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 font-bold">
                    <span>🎁 Оплатить баллами PNC</span>
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    Спишется: {(unitPrice * quantity).toLocaleString()} PNC (Баланс: {user.pnc_balance})
                  </div>
                </div>
                {paymentMethod === 'pnc' && <Check size={14} />}
              </button>

              {/* Option 2: Prodamus */}
              <button
                type="button"
                onClick={() => setPaymentMethod('prodamus')}
                className={`w-full p-2.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                  paymentMethod === 'prodamus'
                    ? 'border-gold bg-gold/15 text-gold font-bold'
                    : 'border-zinc-800 bg-[#121417] text-zinc-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 font-bold">
                    <span>⚡ Оплата онлайн через Prodamus</span>
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    Сумма: {totalDueRub.toLocaleString()} ₽ (Скидка за стрик учтена)
                  </div>
                </div>
                {paymentMethod === 'prodamus' && <Check size={14} />}
              </button>

              {/* Option 3: Админ / Наличные */}
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`w-full p-2.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                  paymentMethod === 'card'
                    ? 'border-gold bg-gold/15 text-gold font-bold'
                    : 'border-zinc-800 bg-[#121417] text-zinc-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 font-bold">
                    <span>✍️ Подтверждение через админа</span>
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    Оплата на выезде / по согласованию с координатором
                  </div>
                </div>
                {paymentMethod === 'card' && <Check size={14} />}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPaymentChoiceModal(false)}
                className="py-2.5 bg-zinc-800 text-zinc-400 rounded-xl text-xs hover:text-white"
              >
                Отмена
              </button>
              <button
                disabled={isBooking}
                onClick={async () => {
                  setShowPaymentChoiceModal(false);
                  await handleBook();
                }}
                className="gold-btn py-2.5 rounded-xl text-xs uppercase font-black"
              >
                {isBooking ? 'Бронь...' : 'Оплатить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Success Modal */}
      {bookingSuccessModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="luxury-card p-6 max-w-sm w-full text-center space-y-4 border border-gold shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto">
              <Check size={28} />
            </div>

            <h3 className="text-base font-extrabold uppercase text-white">
              Билет успешно забронирован!
            </h3>

            <p className="text-xs text-zinc-300">
              Вы в списке резидентов события «{selectedEvent?.title}». Вам начислено <strong>+100 XP</strong> к уровню!
            </p>

            {bookingSuccessModal.paymentUrl && (
              <a
                href={bookingSuccessModal.paymentUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full gold-btn py-3 rounded-xl text-xs font-bold uppercase flex items-center justify-center gap-2"
              >
                <span>Оплатить через Prodamus</span>
                <ExternalLink size={14} />
              </a>
            )}

            <button
              onClick={() => setBookingSuccessModal(null)}
              className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl text-xs font-semibold"
            >
              Открыть трансфер и участников
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
