import React, { useEffect, useRef, useState } from 'react';
import { Gift, Flame, Share2, Users, Ticket, Send, X } from 'lucide-react';
import { api } from '../services/api';
import { ReferralItem, User } from '../types';
import ShareSheetModal from '../components/ShareSheetModal';
import PackOfferCard from '../components/PackOfferCard';

interface Props {
  user: User;
  botUsername?: string;
}

const SITE = 'https://pikniki-sochi.ru';

export const GiftView: React.FC<Props> = ({ user, botUsername }) => {
  const bot = botUsername || 'Pikniki_Sochi_bot';
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);
  const [offerStats, setOfferStats] = useState({
    ref: 0,
    cert: 0,
    certBought: 0,
    raffle: 0,
    raffleTickets: 0,
    totalReferrals: 0
  });
  const [shareData, setShareData] = useState<{ title: string; text: string; url: string } | null>(null);

  // Рассылка своим приглашённым
  const [showRefBroadcast, setShowRefBroadcast] = useState(false);
  const [refBroadcastText, setRefBroadcastText] = useState('');
  const [refBroadcastSending, setRefBroadcastSending] = useState(false);
  const [refBroadcastReport, setRefBroadcastReport] = useState<string | null>(null);

  // Лотерейка + видео
  const [raffle, setRaffle] = useState<{ count: number; welcome: boolean; remaining: number }>({ count: 0, welcome: false, remaining: 1000 });
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [showVideo, setShowVideo] = useState(false);

  const loadRaffle = () => {
    api.getRaffleStats(user.id)
      .then(r => setRaffle({ count: r.user_ticket_count || 0, welcome: Boolean(r.welcome_claimed), remaining: r.remaining || 0 }))
      .catch(() => {});
  };

  const handleClaimRaffle = async () => {
    if (claiming) return;
    setClaiming(true);
    setClaimMsg(null);
    try {
      const r = await api.claimRaffleTicket(user.id);
      setClaimMsg({ text: r.already ? 'Билет уже у тебя 🎟' : `Забрано! Твой билет №${r.ticket_number} 🎟` });
      loadRaffle();
    } catch (err: any) {
      setClaimMsg({ text: err?.response?.data?.error || 'Не удалось забрать билет', isError: true });
    } finally {
      setClaiming(false);
    }
  };

  useEffect(() => {
    loadRaffle();
    api.getProfile(user.id)
      .then(res => {
        setReferrals(res.referrals || []);
        if (res.offerStats) setOfferStats(res.offerStats);
      })
      .catch(() => {});
  }, [user.id]);

  const handleSendReferralBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refBroadcastText.trim() || refBroadcastSending) return;
    setRefBroadcastSending(true);
    setRefBroadcastReport(null);
    try {
      const res = await api.sendReferralBroadcast(user.id, refBroadcastText.trim());
      setRefBroadcastReport(`Рассылка завершена! Доставлено: ${res.report?.sent || 0} из ${res.report?.total || 0}`);
      setRefBroadcastText('');
    } catch (err: any) {
      setRefBroadcastReport('Ошибка: ' + (err.message || 'Сбой отправки'));
    } finally {
      setRefBroadcastSending(false);
    }
  };

  const tgRefUrl = `https://t.me/${bot}?start=ref_${user.id}`;
  const webRefUrl = `${SITE}/?ref=${user.id}`;

  return (
    <div className="p-4 space-y-5 pb-28 animate-fade-in">
      {/* Hero Header */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/40 shadow-2xl bg-gradient-to-br from-[#181B20] via-[#14161A] to-[#0D0F12] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-lg shadow-[#D4AF37]/25 shrink-0">
              <Gift className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="flex-1">
              <h1 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
                Новогодние подарки
              </h1>
              <p className="text-xs text-[#D4AF37] font-semibold">
                Три подарка к Новому году
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-black shadow-md shrink-0">
            +3
          </span>
        </div>
      </div>

      {/* Спецпредложение: 11 посещений за 3 000 ₽ — общий компонент с главной */}
      <PackOfferCard user={user} />

      {/* Подарки: пакет / лотерейка / пикник за 10 друзей */}
      <div className="p-4 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 space-y-4">
        {/* Подарок 2: лотерейный билет */}
        <div className="p-3.5 rounded-2xl bg-black/40 border border-[#D4AF37]/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#F3E5AB] flex items-center gap-1.5 uppercase tracking-wide">
              <Ticket className="w-4 h-4 text-[#D4AF37]" />
              Забрать лотерейку
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
              {raffle.count} {raffle.count === 1 ? 'билет' : (raffle.count >= 2 && raffle.count <= 4 ? 'билета' : 'билетов')}
            </span>
          </div>
          <p className="text-[11px] text-neutral-300 leading-relaxed">
            🏆 Розыгрыш <b className="text-[#F3E5AB]">Золотой VIP-карты на весь 2027 год</b> — победителя определим 31 декабря в 18:00 (МСК).
            Билетов всего 1000, осталось <b className="text-[#F3E5AB]">{raffle.remaining}</b>.
          </p>
          <div className="flex gap-2">
            {!raffle.welcome && (
              <button
                type="button"
                onClick={handleClaimRaffle}
                disabled={claiming}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black cursor-pointer hover:brightness-110 disabled:opacity-50"
              >
                {claiming ? 'Начисляем…' : '🎟 Забрать лотерейку'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShareData({
                title: 'Розыгрыш VIP-карты 2027',
                text:
                  `🏆 РОЗЫГРЫШ ЗОЛОТОЙ VIP-КАРТЫ 31.12.2026г в 18:00!\n\n` +
                  `Бесплатное посещение (52шт) всех субботних Пикников в 2027 году\n\n` +
                  `🎟 Успей получить лотерейный билет — их всего 1000!\n\n👉 Присоединяйся:`,
                url: `https://t.me/${bot}?start=raffle_${user.id}`
              })}
              className={`${raffle.welcome ? 'flex-1 ' : ''}py-2.5 px-3 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#F3E5AB] text-xs font-bold cursor-pointer hover:border-[#D4AF37] flex items-center justify-center gap-1.5`}
            >
              <Share2 className="w-4 h-4" />
              <span>Поделиться</span>
            </button>
          </div>
          {raffle.welcome && (
            <p className="text-[10px] text-emerald-400 leading-tight">
              ✅ Стартовый билет уже у тебя. Хочешь больше шансов — поделись: как только друг заберёт свой билет, тебе начислится ещё один.
            </p>
          )}
          {claimMsg && <p className={`text-[10px] ${claimMsg.isError ? 'text-red-400' : 'text-emerald-400'}`}>{claimMsg.text}</p>}
        </div>

        {/* Подарок 3: бесплатный пикник за 10 друзей */}
        <div className="p-3.5 rounded-2xl bg-black/40 border border-[#D4AF37]/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#F3E5AB] flex items-center gap-1.5 uppercase tracking-wide">
              <Gift className="w-4 h-4 text-[#D4AF37]" />
              Пикник в подарок за 10 друзей
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
              {offerStats.ref} / 10
            </span>
          </div>
          <p className="text-[11px] text-neutral-300 leading-relaxed">
            Поделись ссылкой на приложение. Как только <b className="text-[#F3E5AB]">10 человек</b> зарегистрируются по твоей ссылке —
            клуб соберёт для тебя <b className="text-[#F3E5AB]">бесплатный пикник</b>: баня, шашлык и нетворкинг за счёт клуба 🍢
          </p>
          <div className="h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] transition-all"
              style={{ width: `${Math.min(100, (offerStats.ref / 10) * 100)}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => setShareData({
              title: 'Приглашение в клуб «Пикники Сочи»',
              text:
                `🍢 «Пикники Сочи» — клубный нетворкинг каждую субботу: баня, шашлык, знакомства.\n\n` +
                `🎁 Приведи 10 друзей по моей ссылке — и весь клуб соберёт тебе бесплатный пикник!\n\n👉 Присоединяйся:`,
              url: webRefUrl
            })}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 active:scale-[0.99]"
          >
            <Share2 className="w-4 h-4" />
            <span>Поделиться ссылкой</span>
          </button>
        </div>

        {/* Приглашённые резиденты (перенесено из Профиля) */}
        <div className="pt-3 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
              Приглашенные вами ({referrals.length})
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
              Вы еще никого не пригласили. Отправьте любую ссылку друзьям и получайте бонусы и билеты!
            </div>
          )}
        </div>
      </div>

      {/* Видео: скоро старт — 100 ₽ */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#101418] to-[#0D0F12] border border-[#D4AF37]/30 space-y-2.5">
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4 text-[#D4AF37]" />
          <span className="text-[clamp(10px,3vw,12px)] font-black text-[#F3E5AB] uppercase tracking-wide">Марафон + игра Бог Дисциплины · Новогодний подарок 🎁</span>
        </div>
        <button
          type="button"
          onClick={() => setShowVideo(true)}
          className="relative w-full rounded-2xl overflow-hidden border border-[#D4AF37]/40 cursor-pointer"
        >
          <img src="/videos/podarki-poster.jpg" alt="Видео: подарок за 100 ₽" className="w-full max-h-[420px] object-cover" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="w-14 h-14 rounded-full bg-[#D4AF37]/90 text-black text-xl flex items-center justify-center shadow-lg shadow-black/40">▶</span>
          </span>
        </button>
      </div>

      {showVideo && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/95 p-2" onClick={() => setShowVideo(false)}>
          <video
            src="/videos/podarki.mp4"
            poster="/videos/podarki-poster.jpg"
            controls
            autoPlay
            playsInline
            className="max-h-[92vh] w-full max-w-md rounded-2xl"
            onClick={e => e.stopPropagation()}
          />
          <button
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 text-white text-lg flex items-center justify-center cursor-pointer hover:bg-white/20"
            onClick={() => setShowVideo(false)}
          >
            ✕
          </button>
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

      {/* Модальное окно: Рассылка моим приглашённым */}
      {showRefBroadcast && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-sky-500/40 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-sky-400" />
                Рассылка моим приглашенным ({referrals.length})
              </h3>
              <button onClick={() => setShowRefBroadcast(false)} className="text-neutral-400 hover:text-white cursor-pointer">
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
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-neutral-300 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={refBroadcastSending || !refBroadcastText.trim()}
                  className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-black text-xs font-bold cursor-pointer"
                >
                  {refBroadcastSending ? 'Отправка...' : 'Отправить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GiftView;
