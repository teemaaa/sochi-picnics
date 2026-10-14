import React, { useState, useEffect } from 'react';
import { User, PncTransaction } from '../types.js';
import { api } from '../services/api.js';
import { 
  CreditCard, Sparkles, Trophy, QrCode, Share2, 
  Copy, Check, Flame, ChevronRight, Settings, ExternalLink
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
  const [copiedReferral, setCopiedReferral] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);

  useEffect(() => {
    api.getProfile().then(setProfileData).catch(console.error);
  }, [user.id, user.pnc_balance, user.xp]);

  const copyReferralLink = () => {
    const link = profileData?.referral?.link || `https://t.me/PicnicsSochiBot?start=ref_${user.id}`;
    navigator.clipboard.writeText(link);
    setCopiedReferral(true);
    setTimeout(() => setCopiedReferral(false), 2500);
  };

  const copyContactCard = () => {
    const cardText = `Клубный Резидент «Пикники Сочи»\nИмя: ${user.full_name}\nНиша: ${user.niche || 'Бизнес'}\nЗапросы: ${user.requests || 'Нетворкинг'}\nTelegram: @${user.username || 'resident'}`;
    navigator.clipboard.writeText(cardText);
    setCopiedCard(true);
    setTimeout(() => setCopiedCard(false), 2500);
  };

  const streak = user.attendance_streak || 0;
  const currentXp = user.xp || 100;
  const neededXp = profileData?.progress?.neededXp || 500;
  const progressPct = Math.min(100, Math.round((currentXp / neededXp) * 100));

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="text-sm">💎</span>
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

      {/* 1. VISUAL GOLD CLUB CARD (Matching Screenshot 4) */}
      <div className="gold-club-card p-5 mx-1 relative text-[#141619] select-none shadow-2xl">
        <div className="relative z-10 flex flex-col justify-between h-40">
          <div>
            <div className="text-xs font-black tracking-widest uppercase opacity-90">
              {user.is_vip ? 'VIP КЛУБНАЯ КАРТА' : 'КЛУБНАЯ КАРТА: ЗОЛОТАЯ'}
            </div>
            <div className="text-[10px] font-bold text-amber-950/80 tracking-wider">
              SOCHI PICNICS RESIDENCE
            </div>
          </div>

          <div>
            <div className="text-lg font-black uppercase tracking-wide text-black drop-shadow-sm">
              {user.full_name}
            </div>
            <div className="flex items-center justify-between mt-1 text-xs font-bold text-black/90">
              <span>ГОДЕН ДО: 12/26</span>
              <span className="bg-black/10 px-2 py-0.5 rounded-lg border border-black/20">
                БАЛАНС PNC: {user.pnc_balance}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. ИСТОРИЯ PNCБ (Transactions Log matching Screenshot 4) */}
      <div className="luxury-card p-4 mx-1 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-white tracking-wide">
            <span>💳</span>
            <span>ИСТОРИЯ PNCБ</span>
          </div>
          <span className="text-[10px] text-gold font-bold">
            Всего: {user.pnc_balance} PNC
          </span>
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
                  <span className="text-zinc-300 font-medium">{tx.reason}</span>
                  <span
                    className={`font-black font-mono ${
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

        <div className="text-[11px] text-zinc-400 bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-800">
          🔥 За каждое следующее посещение подряд вы получаете <strong>+300 PNC</strong> и скидку на клубные выезды!
        </div>
      </div>

      {/* 4. ШЕРИНГ КОНТАКТОВ (QR-код и кнопка Поделиться) */}
      <div className="luxury-card p-4 mx-1 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-white tracking-wide">
          <span>📱</span>
          <span>ШЕРИНГ КОНТАКТОВ</span>
        </div>

        <div className="flex items-center gap-4 bg-[#121417] p-3 rounded-xl border border-gold/30">
          {/* Visual QR Code Generator */}
          <div className="w-20 h-20 bg-white rounded-xl p-1.5 shrink-0 flex items-center justify-center">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://t.me/PicnicsSochiBot?start=user_${user.id}`}
              alt="QR Code"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="space-y-1">
            <div className="text-xs font-bold text-white flex items-center gap-1">
              <span>📥 Сканируй для мгновенной связи</span>
            </div>
            <div className="text-[10px] text-zinc-400">
              Дает обоим участникам бонус +200 PNC за оффлайн-знакомство на пикнике
            </div>
          </div>
        </div>

        <button
          onClick={copyContactCard}
          className="w-full gold-btn py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2"
        >
          {copiedCard ? <Check size={16} /> : <Share2 size={16} />}
          <span>{copiedCard ? 'Визитка скопирована в буфер!' : 'ПОДЕЛИТЬСЯ ВИЗИТКОЙ'}</span>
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
          Отправьте ссылку предпринимателю или другу. За каждого, кто пройдет анкету, вы получаете <strong>500 PNC</strong>.
        </p>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={profileData?.referral?.link || `https://t.me/PicnicsSochiBot?start=ref_${user.id}`}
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
    </div>
  );
};
