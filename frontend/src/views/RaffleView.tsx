import React, { useState, useEffect, useRef } from 'react';
import { Trophy, Gift, Share2, Ticket, Clock, Users, Sparkles, Send, X, Play } from 'lucide-react';
import { api } from '../services/api';
import ShareSheetModal from '../components/ShareSheetModal';

interface User {
  id: number;
  telegram_id?: string;
  username?: string;
  full_name?: string;
  [key: string]: any;
}

interface RaffleViewProps {
  user: User;
  botUsername?: string;
}

export default function RaffleView({ user, botUsername }: RaffleViewProps) {
  const [stats, setStats] = useState<{
    total: number;
    claimed: number;
    remaining: number;
    target_date: string;
    user_tickets: { ticket_number: number; type: string; created_at: string }[];
    user_ticket_count: number;
    referral_count: number;
    welcome_claimed: boolean;
  } | null>(null);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [sendingPromo, setSendingPromo] = useState(false);
  const [promoSent, setPromoSent] = useState(false);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [justClaimed, setJustClaimed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadStats();
  }, [user.id]);

  // Цифры пула не должны «залипать»: обновляем при возврате в приложение и раз в минуту.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadStats();
    };
    document.addEventListener('visibilitychange', onVisible);
    const id = setInterval(loadStats, 60000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(id);
    };
  }, [user.id]);

  useEffect(() => {
    // Countdown timer to target date
    const targetMs = new Date('2026-12-31T18:00:00+03:00').getTime();
    const updateCountdown = () => {
      const now = Date.now();
      const diff = Math.max(0, targetMs - now);
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      setCountdown({ days, hours, minutes, seconds });
    };
    updateCountdown();
    timerRef.current = setInterval(updateCountdown, 1000);
  return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const loadStats = async () => {
    try {
      const res = await api.getRaffleStats(user.id);
      setStats(res);
    } catch (err) {
      console.error('Failed to load raffle stats:', err);
    }
  };

  const handleShare = () => {
    // Выбор канала (Telegram / WhatsApp / VK / копирование), ссылки — на отдельном домене
    setShowShare(true);
  };

  const handleClaim = async () => {
    setClaiming(true);
    setClaimError(null);
    try {
      await api.claimRaffleTicket(user.id);
      setJustClaimed(true);
      await loadStats();
    } catch (err: any) {
      setClaimError(err?.message || 'Не удалось забрать билет');
    } finally {
      setClaiming(false);
    }
  };

  const openTicketModal = () => {
    setClaimError(null);
    setJustClaimed(false);
    setShowTicketModal(true);
  };

  const handleSendPromo = async () => {
    setSendingPromo(true);
    try {
      await api.sendRafflePromo(user.id);
      setPromoSent(true);
      setTimeout(() => setPromoSent(false), 5000);
    } catch (err: any) {
      alert(err.message || 'Ошибка отправки');
    } finally {
      setSendingPromo(false);
    }
  };

  const remaining = stats?.remaining ?? 1000;
  const claimed = stats?.claimed ?? 0;
  const progressPct = Math.min(100, (claimed / 1000) * 100);

  const hasWelcome = !!stats?.welcome_claimed || justClaimed;
  const ticketCount = stats?.user_ticket_count || 0;
  const ticketPhrase = (() => {
    const n = ticketCount;
    if (n % 10 === 1 && n % 100 !== 11) return `У вас ${n} билет`;
    if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return `У вас ${n} билета`;
    return `У вас ${n} билетов`;
  })();

  return (
    <div className="p-4 space-y-5 pb-28 animate-fade-in">
      {/* Banner → превью видео: клик открывает ролик, отдельного видео-блока снизу больше нет */}
      <button
        type="button"
        onClick={() => setShowVideoModal(true)}
        className="relative w-full rounded-3xl overflow-hidden shadow-2xl shadow-[#D4AF37]/30 cursor-pointer group"
        title="Смотреть видео о розыгрыше"
      >
        <img
          src="/raffle/raffle-vip-2027.jpg"
          alt="Розыгрыш VIP-карты 2027"
          className="w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-[#D4AF37] text-black flex items-center justify-center shadow-xl shadow-black/40 border-2 border-white/40 group-hover:scale-110 transition-transform">
            <Play className="w-6 h-6 fill-black ml-0.5" />
          </div>
        </div>
      </button>

      {/* Countdown Timer */}
      <div className="relative p-4 rounded-2xl bg-gradient-to-r from-[#D4AF37]/20 via-[#B38728]/15 to-[#D4AF37]/20 border border-[#D4AF37]/40 shadow-lg">
        <div className="flex items-center justify-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-[#F3E5AB]" />
          <span className="text-xs font-bold text-[#F3E5AB] uppercase tracking-wider">До розыгрыша осталось</span>
        </div>
        <div className="flex items-center justify-center gap-3">
          {[
            { value: countdown.days, label: 'дн' },
            { value: countdown.hours, label: 'ч' },
            { value: countdown.minutes, label: 'мин' },
            { value: countdown.seconds, label: 'сек' }
          ].map((item, i) => (
            <React.Fragment key={i}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-xl bg-black/60 border border-[#D4AF37]/50 flex items-center justify-center shadow-inner">
                  <span className="text-2xl font-black text-[#F3E5AB] tabular-nums">
                    {String(item.value).padStart(2, '0')}
                  </span>
                </div>
                <span className="text-[9px] mt-1 text-neutral-400 font-bold uppercase">{item.label}</span>
              </div>
              {i < 3 && <span className="text-xl font-black text-[#D4AF37]/60 -mt-4">:</span>}
            </React.Fragment>
          ))}
        </div>
        <p className="text-center text-[10px] text-neutral-400 mt-2">
          31 декабря 2026 • 18:00 МСК
        </p>
      </div>

      {/* Ticket Pool Progress */}
      <div className="p-4 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#D4AF37]" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Лотерейные билеты</span>
          </div>
          <span className="text-xs font-black text-[#F3E5AB]">{remaining} / 1 000</span>
        </div>
        <div className="w-full h-3 rounded-full bg-black/60 border border-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#FCF6BA] transition-all duration-700 ease-out shadow-lg shadow-[#D4AF37]/30"
            style={{ width: `${100 - progressPct}%` }}
          />
        </div>
        <p className="text-[10px] text-neutral-400 text-center">
          Осталось <span className="text-[#F3E5AB] font-bold">{remaining}</span> из 1 000 билетов
        </p>
      </div>

      {/* User's Tickets */}
      {stats && stats.user_ticket_count > 0 && (
        <div className="p-4 rounded-2xl bg-gradient-to-br from-[#D4AF37]/15 to-[#AA771C]/10 border border-[#D4AF37]/40 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
            <span className="text-xs font-bold text-[#F3E5AB] uppercase tracking-wider">
              Ваши билеты ({stats.user_ticket_count})
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {stats.user_tickets.map(t => (
              <div
                key={t.ticket_number}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38728] text-black text-xs font-black shadow-md"
              >
                №{String(t.ticket_number).padStart(4, '0')}
              </div>
            ))}
          </div>

          <p className="text-[11px] text-neutral-300 leading-relaxed">
            Хотите больше шансов? <b className="text-white">Подарите билет другу</b> — как только он зарегистрируется,
            вам начислится ещё один билет. Каждый билет — это отдельный шанс в розыгрыше 31.12.
          </p>
          <button
            type="button"
            onClick={openTicketModal}
            className="w-full py-2.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/50 text-[#F3E5AB] text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#D4AF37]/25 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Поделись и получи ещё билет</span>
          </button>
        </div>
      )}

      {stats && stats.user_ticket_count === 0 && (
        <div className="p-4 rounded-2xl bg-[#181B20] border border-white/10 text-center">
          <Ticket className="w-8 h-8 text-neutral-500 mx-auto mb-2" />
          <p className="text-xs text-neutral-400">
            У вас пока нет лотерейных билетов
          </p>
          <p className="text-[10px] text-neutral-500 mt-1">
            Заберите стартовый билет (1 на человека), затем пригласите друга — за его регистрацию вы получите ещё билет.
          </p>
          <button
            type="button"
            onClick={openTicketModal}
            className="mt-3 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Забрать билет</span>
          </button>
        </div>
      )}

      {/* Description */}
      <div className="p-4 rounded-2xl bg-[#181B20] border border-white/10 space-y-3">
        <h3 className="text-sm font-bold text-[#F3E5AB] flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#D4AF37]" />
          ГЛАВНЫЙ ПРИЗ
        </h3>
        <p className="text-xs text-neutral-300 leading-relaxed">
          🎁 <strong className="text-white">ЗОЛОТАЯ VIP-КАРТА НА ВЕСЬ 2027 ГОД</strong> — безлимитный бесплатный доступ на все субботние встречи!
        </p>
        <ul className="text-xs text-neutral-400 space-y-1.5">
          <li>🥩 Вкусный шашлык и пикники на свежем воздухе каждую субботу</li>
          <li>🧖‍♂️ Жаркая баня и бассейн для полного релакса</li>
          <li>🤝 Сильное окружение: новые друзья, партнёры и клиенты</li>
        </ul>

        <div className="pt-2 border-t border-white/10">
          <h4 className="text-xs font-bold text-[#F3E5AB] mb-2">🔥 КАК УВЕЛИЧИТЬ ШАНСЫ:</h4>
          <ol className="text-[11px] text-neutral-400 space-y-1 list-decimal list-inside">
            <li>Поделитесь ссылкой на розыгрыш со своими друзьями</li>
            <li>Чем больше друзей зарегистрируется — тем больше билетов вы получите!</li>
            <li>Отслеживайте количество билетов прямо здесь в приложении</li>
          </ol>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-3">
        <button
          onClick={openTicketModal}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-[#D4AF37]/30 hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Ticket className="w-4 h-4" />
          <span>{stats?.welcome_claimed ? 'Забрать билет и поделиться' : 'Забрать свой билет'}</span>
        </button>

        <button
          onClick={handleSendPromo}
          disabled={sendingPromo || promoSent}
          className="w-full py-3.5 rounded-xl bg-[#181B20] border border-[#D4AF37]/40 text-[#F3E5AB] font-extrabold text-xs uppercase tracking-wider hover:bg-[#D4AF37]/10 active:scale-[0.99] disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>
            {promoSent
              ? '✅ Отправлено в бот!'
              : sendingPromo
              ? 'Отправка...'
              : 'Получить видео и текст в боте'}
          </span>
        </button>
      </div>

      {/* MODAL: стартовый билет + шеринг */}
      {showTicketModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md my-auto rounded-3xl bg-[#121418] border border-[#D4AF37]/50 shadow-2xl animate-fade-in overflow-hidden">
            <div className="relative">
              <img
                src="/raffle/raffle-vip-2027.jpg"
                alt="Розыгрыш золотой VIP-карты"
                className="w-full max-h-[300px] object-cover"
              />
              <button
                type="button"
                onClick={() => setShowTicketModal(false)}
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 border border-white/20 text-white hover:bg-black/80 cursor-pointer"
                title="Закрыть"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <h3 className="text-sm font-black text-white uppercase tracking-wider leading-snug">
                🏆 Розыгрыш золотой VIP-карты на 2027 год
              </h3>

              {hasWelcome ? (
                <>
                  <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 space-y-1">
                    <p className="text-xs font-bold text-emerald-300">
                      ✅ Готово! {ticketPhrase} — это столько же шансов на победу.
                    </p>
                    <p className="text-[11px] text-neutral-300 leading-relaxed">
                      Хотите больше шансов? <b className="text-white">Поделитесь с друзьями</b>: подарите им билет,
                      и как только друг зарегистрируется — вам начислится ещё один билет.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleShare}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/25 hover:brightness-110 active:scale-[0.99] cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Поделись и получи ещё билет</span>
                  </button>
                </>
              ) : (
                <>
                  <p className="text-[11px] text-neutral-300 leading-relaxed">
                    В пуле <b className="text-white">1 000 билетов</b>. Забрать можно <b className="text-white">только один</b> —
                    дальше шансы растут, когда вы дарите билеты друзьям.
                  </p>

                  {claimError && (
                    <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs">
                      {claimError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleClaim}
                    disabled={claiming}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/30 hover:brightness-110 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                  >
                    <Ticket className="w-5 h-5" />
                    <span>{claiming ? 'Забираем…' : '🎟 Забрать билет'}</span>
                  </button>

                  <p className="text-[10px] text-neutral-500 text-center">
                    Билет закрепляется за вашим аккаунтом и участвует в розыгрыше 31.12.2026 в 18:00 МСК
                  </p>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowTicketModal(false)}
                className="w-full py-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px] text-neutral-400 hover:text-white cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: видео розыгрыша (клик по превью в шапке) */}
      {showVideoModal && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/95 p-3"
          onClick={() => setShowVideoModal(false)}
        >
          <div className="w-full max-w-md" onClick={e => e.stopPropagation()}>
            <video
              src="/videos/roz.mp4"
              controls
              autoPlay
              playsInline
              preload="metadata"
              poster="/raffle/raffle-vip-2027.jpg"
              className="w-full rounded-2xl shadow-2xl"
            />
            <button
              type="button"
              onClick={() => setShowVideoModal(false)}
              className="mt-3 mx-auto block px-6 py-2 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-bold cursor-pointer"
            >
              Закрыть
            </button>
          </div>
        </div>
      )}

      {/* MODAL: выбор канала для шеринга */}
      {showShare && (
        <ShareSheetModal
          title="Поделиться розыгрышем"
          text={
            `🏆 РОЗЫГРЫШ ЗОЛОТОЙ VIP-КАРТЫ 31.12.2026г в 18:00!\n\n` +
            `Бесплатное посещение (52шт) всех субботних Пикников в 2027 году\n\n` +
            `🎟 Успей получить лотерейный билет — их всего 1000!\n\n` +
            `👉 Присоединяйся:`
          }
          url={`https://t.me/${botUsername || 'Pikniki_Sochi_bot'}?start=raffle_${user.id}`}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  );
}
