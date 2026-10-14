import React, { useState, useEffect } from 'react';
import { User, PncTransaction } from '../types.js';
import { api } from '../services/api.js';
import confetti from 'canvas-confetti';
import { 
  CreditCard, Sparkles, Trophy, QrCode, Share2, 
  Copy, Check, Flame, ChevronRight, Settings, Star, X
} from 'lucide-react';

interface ProfileViewProps {
  user: User;
  onRefreshUser: () => void;
  onEditOnboarding: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  onRefreshUser,
  onEditOnboarding,
}) => {
  const [profileData, setProfileData] = useState<any | null>(null);
  const [cardSide, setCardSide] = useState<'front' | 'back'>('front');
  const [copiedReferral, setCopiedReferral] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);

  // Review modal
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('Отличная баня, мощный пар и душевный нетворкинг!');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [botUsername, setBotUsername] = useState('PicnicsSochiBot');

  useEffect(() => {
    api.getProfile().then(setProfileData).catch(console.error);
    api.getConfig().then(cfg => {
      if (cfg?.botUsername) setBotUsername(cfg.botUsername);
    }).catch(() => {});
  }, [user.id, user.pnc_balance, user.xp]);

  const copyReferralLink = () => {
    const link = `https://t.me/${botUsername}?start=ref_${user.id}`;
    navigator.clipboard.writeText(link);
    setCopiedReferral(true);
    setTimeout(() => setCopiedReferral(false), 2500);
  };

  const shareResidentCard = () => {
    const cardUrl = `https://t.me/${botUsername}?startapp=card_${user.id}`;
    const text = `Клубный Резидент «Пикники Сочи»\nИмя: ${user.full_name}\nНиша: ${user.niche || 'Бизнес & IT'}\nЗапросы: ${user.requests || 'Партнерство'}\nПодробнее в Mini App: ${cardUrl}`;

    const tgShareUrl = `https://t.me/share/url?url=${encodeURIComponent(cardUrl)}&text=${encodeURIComponent(text)}`;

    if (window.Telegram?.WebApp?.openTelegramLink) {
      window.Telegram.WebApp.openTelegramLink(tgShareUrl);
    } else {
      navigator.clipboard.writeText(text);
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 2500);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await api.leaveReview(reviewText, reviewRating);
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#D4AF37', '#2ECC71', '#FFFFFF'],
      });

      alert(res.message);
      setShowReviewModal(false);
      onRefreshUser();
      api.getProfile().then(setProfileData);
    } catch (err: any) {
      alert(err.message || 'Ошибка отправки отзыва');
    } finally {
      setSubmittingReview(false);
    }
  };

  const streak = user.attendance_streak || 3;
  const currentXp = user.xp || 320;
  const neededXp = profileData?.progress?.neededXp || 500;
  const progressPct = Math.min(100, Math.round((currentXp / neededXp) * 100));
  const personalDiscount = Math.min(25, 10 + streak * 3);

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="text-base">💎</span>
          <h1 className="text-xs font-black uppercase tracking-wider text-white">
            МОЙ КЛУБНЫЙ ПРОФИЛЬ
          </h1>
        </div>
        <button
          onClick={onEditOnboarding}
          className="text-[10px] text-gold hover:underline flex items-center gap-1 font-semibold"
        >
          <Settings size={12} />
          <span>Анкета</span>
        </button>
      </div>

      {/* 1. VISUAL GOLD CLUB CARD WITH FLIP SIDES */}
      <div className="mx-1 space-y-2">
        <div 
          onClick={() => setCardSide(cardSide === 'front' ? 'back' : 'front')}
          className="gold-club-card p-5 relative text-[#141619] select-none shadow-2xl cursor-pointer transition-transform active:scale-99 min-h-[160px] flex flex-col justify-between"
        >
          {cardSide === 'front' ? (
            <div className="relative z-10 flex flex-col justify-between h-36">
              <div>
                <div className="text-xs font-black tracking-widest uppercase opacity-90 flex items-center justify-between">
                  <span>{user.is_vip ? 'VIP КЛУБНАЯ КАРТА' : 'КЛУБНАЯ КАРТА: ЗОЛОТАЯ'}</span>
                  <span className="text-[9px] bg-black/20 px-1.5 py-0.2 rounded font-mono">№ {user.id.toString().padStart(4, '0')}</span>
                </div>
                <div className="text-[10px] font-bold text-amber-950/80 tracking-wider">
                  SOCHI PICNICS RESIDENCE
                </div>
              </div>

              <div>
                <div className="text-lg font-black uppercase tracking-wide text-black drop-shadow-sm truncate">
                  {user.full_name}
                </div>
                <div className="flex items-center justify-between mt-1 text-xs font-bold text-black/90">
                  <span>ГОДЕН ДО: 12/26</span>
                  <span className="bg-black/15 px-2 py-0.5 rounded-lg border border-black/20">
                    БАЛАНС PNC: {user.pnc_balance}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative z-10 flex flex-col justify-between h-36 text-black">
              <div className="flex items-center justify-between border-b border-black/20 pb-1">
                <span className="text-xs font-black uppercase tracking-wider">ПРИВИЛЕГИИ И СКИДКА</span>
                <span className="text-[10px] font-bold bg-black/15 px-1.5 py-0.5 rounded">
                  {user.level}
                </span>
              </div>

              <div className="space-y-1 text-xs font-semibold py-1">
                <div className="flex items-center justify-between">
                  <span>Текущий стрик:</span>
                  <strong className="text-amber-950">🔥 {streak} бани подряд</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Персональная скидка:</span>
                  <strong className="text-emerald-950 font-black">{personalDiscount}% на выезды</strong>
                </div>
                <div className="text-[10px] text-black/80">
                  Приоритетное бронирование первого чана и доступ в VIP-лаундж
                </div>
              </div>

              <div className="text-[9px] text-right font-bold text-black/60 uppercase">
                Нажмите, чтобы перевернуть карту
              </div>
            </div>
          )}
        </div>

        {/* Slider Indicator Dots */}
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            onClick={() => setCardSide('front')}
            className={`h-1.5 rounded-full transition-all ${cardSide === 'front' ? 'w-6 bg-gold' : 'w-2 bg-zinc-700'}`}
          />
          <button
            onClick={() => setCardSide('back')}
            className={`h-1.5 rounded-full transition-all ${cardSide === 'back' ? 'w-6 bg-gold' : 'w-2 bg-zinc-700'}`}
          />
        </div>
      </div>

      {/* 2. ИСТОРИЯ PNCБ (Transactions Log matching Screenshot 4) */}
      <div className="luxury-card p-4 mx-1 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-white tracking-wide">
            <span>💳</span>
            <span>ИСТОРИЯ PNCБ</span>
          </div>
          <button
            onClick={() => setShowReviewModal(true)}
            className="text-[10px] bg-gold/15 text-gold border border-gold/40 px-2 py-0.5 rounded-lg font-bold flex items-center gap-1 hover:bg-gold/25"
          >
            <Star size={11} className="fill-gold" />
            <span>⭐ Отзыв (+200 PNC)</span>
          </button>
        </div>

        <div className="space-y-1.5">
          {profileData?.transactions && profileData.transactions.length > 0 ? (
            profileData.transactions.slice(0, 5).map((tx: PncTransaction) => {
              const isPositive = tx.amount > 0;
              return (
                <div
                  key={tx.id}
                  className="px-3 py-2 rounded-xl bg-[#121417] border border-zinc-800/90 flex items-center justify-between text-xs"
                >
                  <span className="text-zinc-300 font-medium truncate max-w-[230px]">{tx.reason}</span>
                  <span
                    className={`font-black font-mono shrink-0 ${
                      isPositive ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {isPositive ? `+${tx.amount}` : tx.amount}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="text-xs text-zinc-400 py-2 text-center">
              История начислений пока пуста
            </div>
          )}
        </div>
      </div>

      {/* 3. ПРОГРЕСС & СТРИК («Бог Дисциплины») */}
      <div className="luxury-card p-4 mx-1 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-white tracking-wide">
            <span>📈</span>
            <span>ПРОГРЕСС</span>
          </div>
          <div className="text-xs font-bold text-amber-400 flex items-center gap-1">
            <Flame size={14} className="fill-amber-500" />
            <span>Стрик: {streak} бани подряд</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="w-full bg-zinc-800 h-2.5 rounded-full overflow-hidden p-0.5 border border-gold/30">
            <div
              className="h-full rounded-full bg-gradient-to-r from-gold-dark via-gold to-gold-light transition-all duration-500 shadow-sm shadow-gold/50"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-white flex items-center gap-1">
              <span>УРОВЕНЬ:</span>
              <span className="text-gold">🥇 {user.level} ({currentXp} XP / {neededXp} XP)</span>
            </span>
            <span className="text-zinc-400">{progressPct}%</span>
          </div>
        </div>
      </div>

      {/* 4. ШЕРИНГ КОНТАКТОВ (QR-код и кнопка Поделиться) */}
      <div className="luxury-card p-4 mx-1 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-white tracking-wide">
          <span>📱</span>
          <span>ШЕРИНГ КОНТАКТОВ</span>
        </div>

        <div className="flex items-center gap-4 bg-[#121417] p-3 rounded-xl border border-gold/30">
          {/* Dynamic QR Code */}
          <div className="w-20 h-20 bg-white rounded-xl p-1.5 shrink-0 flex items-center justify-center shadow-md">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://t.me/${botUsername}?startapp=card_${user.id}`}
              alt="QR Code"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="space-y-1">
            <div className="text-xs font-bold text-white flex items-center gap-1">
              <span>📥 Сканируй для мгновенной связи</span>
            </div>
            <div className="text-[10px] text-zinc-400">
              Открывает вашу визитку в Telegram Mini App и сохраняет контакт в базе сообщества.
            </div>
          </div>
        </div>

        <button
          onClick={shareResidentCard}
          className="w-full gold-btn py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2"
        >
          {copiedCard ? <Check size={16} /> : <Share2 size={16} />}
          <span>{copiedCard ? 'Визитка скопирована!' : 'ПОДЕЛИТЬСЯ ВИЗИТКОЙ'}</span>
        </button>
      </div>

      {/* 5. РЕФЕРАЛЬНАЯ ПРОГРАММА */}
      <div className="luxury-card p-4 mx-1 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-extrabold uppercase text-gold tracking-wide flex items-center gap-1.5">
            <span>🎁</span>
            <span>ПРИГЛАСИ ДРУГА (+500 PNC)</span>
          </div>
        </div>

        <p className="text-[11px] text-zinc-300">
          За каждого приглашенного резидента начисляется <strong>500 PNC</strong> и <strong>+100 XP</strong>.
        </p>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={`https://t.me/${botUsername}?start=ref_${user.id}`}
            className="flex-1 bg-[#121417] border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-300 select-all"
          />
          <button
            onClick={copyReferralLink}
            className="gold-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1"
          >
            {copiedReferral ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedReferral ? 'Копия!' : 'Копировать'}</span>
          </button>
        </div>
      </div>

      {/* Modal: Leave Review */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleReviewSubmit}
            className="luxury-card p-5 max-w-sm w-full space-y-3.5 border border-gold shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                <Star size={14} className="fill-gold text-gold" />
                <span>Отзыв о банном пикнике (+200 PNC)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="text-[11px] font-bold text-zinc-400 uppercase">Оценка атмосферы</label>
              <div className="flex items-center gap-2 mt-1.5">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 transition-transform active:scale-90"
                  >
                    <Star
                      size={22}
                      className={star <= reviewRating ? 'fill-gold text-gold' : 'text-zinc-600'}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-zinc-400 uppercase">Ваш отзыв</label>
              <textarea
                rows={3}
                value={reviewText}
                onChange={e => setReviewText(e.target.value)}
                className="w-full mt-1 bg-[#121417] border border-gold/30 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-gold resize-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="py-2.5 rounded-xl text-xs bg-zinc-800 text-zinc-400"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="gold-btn py-2.5 rounded-xl text-xs uppercase font-black"
              >
                {submittingReview ? 'Отправка...' : 'Отправить'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
