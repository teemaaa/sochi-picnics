import React, { useState, useEffect } from 'react';
import { User, ShopItem, Achievement } from '../types.js';
import { api } from '../services/api.js';
import confetti from 'canvas-confetti';
import { 
  Trophy, Sparkles, Lock, Check, Gift, Sunrise, 
  ShoppingBag, Flame, ExternalLink, AlertCircle
} from 'lucide-react';

interface GamificationViewProps {
  user: User;
  onRefreshUser: () => void;
}

export const GamificationView: React.FC<GamificationViewProps> = ({ user, onRefreshUser }) => {
  const [activeSubTab, setActiveSubTab] = useState<'shop' | 'earlybird'>('shop');
  const [gamificationData, setGamificationData] = useState<any | null>(null);
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [purchasingId, setPurchasingId] = useState<number | null>(null);
  const [purchaseNotice, setPurchaseNotice] = useState<string | null>(null);

  const loadData = () => {
    api.getGamification().then(setGamificationData).catch(console.error);
    api.getShopItems().then(setShopItems).catch(console.error);
  };

  useEffect(() => {
    loadData();
  }, [user.id, user.pnc_balance, user.xp]);

  const handlePurchase = async (item: ShopItem) => {
    if (user.pnc_balance < item.price_pnc) {
      alert(`Недостаточно PNC. У вас: ${user.pnc_balance} PNC, нужно: ${item.price_pnc} PNC`);
      return;
    }

    setPurchasingId(item.id);
    try {
      const res = await api.purchaseShopItem(item.id);
      confetti({
        particleCount: 90,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#D4AF37', '#2ECC71', '#FFFFFF'],
      });

      setPurchaseNotice(res.message);
      setTimeout(() => setPurchaseNotice(null), 5000);
      onRefreshUser();
      loadData();
    } catch (err: any) {
      alert(err.message || 'Ошибка покупки товара');
    } finally {
      setPurchasingId(null);
    }
  };

  const xp = gamificationData?.xp || user.xp || 320;
  const nextXp = gamificationData?.nextLevelXp || 500;
  const xpPct = Math.min(100, Math.round((xp / nextXp) * 100));

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-200">
      {/* Toast Notice */}
      {purchaseNotice && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-black font-extrabold px-4 py-2.5 rounded-2xl text-xs shadow-2xl flex items-center gap-2 max-w-sm text-center animate-bounce">
          <Sparkles size={16} />
          <span>{purchaseNotice}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 px-1">
        <span className="text-base">🏆</span>
        <h1 className="text-xs font-black uppercase tracking-wider text-white">
          ГЕЙМИФИКАЦИЯ И ДОСТИЖЕНИЯ
        </h1>
      </div>

      {/* 1. Клубный прогресс XP */}
      <div className="luxury-card p-4 mx-1 space-y-2.5 border border-gold/40">
        <div className="flex items-center justify-between text-xs">
          <span className="font-extrabold uppercase text-white tracking-wide flex items-center gap-1.5">
            <Trophy size={14} className="text-gold" />
            <span>КЛУБНЫЙ ПРОГРЕСС XP</span>
          </span>
          <span className="text-gold font-bold">
            Баланс: {user.pnc_balance} PNC
          </span>
        </div>

        {/* Golden Progress Bar */}
        <div className="space-y-1">
          <div className="w-full bg-zinc-800 h-2.5 rounded-full overflow-hidden p-0.5 border border-gold/30">
            <div
              className="h-full rounded-full bg-gradient-to-r from-gold-dark via-gold to-gold-light transition-all duration-500 shadow-sm shadow-gold/50"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-zinc-200">
              Уровень: <strong className="text-gold">🏅 {gamificationData?.level || user.level || 'Амбассадор'}</strong>
            </span>
            <span className="text-zinc-400 font-mono">
              {xp} XP / {nextXp} XP
            </span>
          </div>
        </div>

        <div className="text-[10px] text-zinc-400 pt-0.5 flex items-center gap-1">
          <Flame size={12} className="text-amber-500" />
          <span>Стрик: <strong>{user.attendance_streak || 3} бани подряд</strong> (+300 PNC к каждому выезду)</span>
        </div>
      </div>

      {/* 2. Сетка достижений (2x2 карточки в клубном стиле) */}
      <div className="mx-1 space-y-2">
        <div className="text-xs font-black uppercase text-gold tracking-wide px-1">
          ДОСТИЖЕНИЯ КЛУБА
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {gamificationData?.achievements?.map((ach: Achievement) => (
            <div
              key={ach.id}
              className={`p-3 rounded-2xl border flex flex-col justify-between space-y-2 transition-all ${
                ach.isCompleted
                  ? 'bg-emerald-950/20 border-emerald-500/50 shadow-sm'
                  : 'bg-[#181A1E] border-gold/25'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between">
                  <span className="text-xl">{ach.icon}</span>
                  {ach.isCompleted ? (
                    <span className="text-emerald-400 p-1 bg-emerald-950/80 rounded-full border border-emerald-500/40">
                      <Check size={12} />
                    </span>
                  ) : (
                    <span className="text-zinc-500 p-1 bg-zinc-900 rounded-full border border-zinc-700">
                      <Lock size={12} />
                    </span>
                  )}
                </div>

                <div className="text-xs font-bold text-white line-clamp-1">
                  {ach.title}
                </div>
                <div className="text-[10px] text-zinc-400 line-clamp-2">
                  {ach.condition}
                </div>
              </div>

              {/* Progress and status */}
              <div className="space-y-1 pt-1 border-t border-zinc-800">
                <div className="w-full bg-zinc-800 h-1 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${ach.isCompleted ? 'bg-emerald-400' : 'bg-gold'}`}
                    style={{ width: `${Math.round((ach.current / ach.target) * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[9px] font-bold text-zinc-400">
                  <span>{ach.reward}</span>
                  <span>{ach.current}/{ach.target}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Переключатели под сеткой: 🎁 Магазин бонусов / 🌅 Ранняя пташка */}
      <div className="flex items-center gap-2 p-1 bg-[#16181D] rounded-xl border border-zinc-800/80 mx-1">
        <button
          onClick={() => setActiveSubTab('shop')}
          className={`flex-1 py-2 rounded-lg text-xs font-extrabold uppercase transition-all flex items-center justify-center gap-1.5 ${
            activeSubTab === 'shop'
              ? 'gold-btn shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Gift size={14} />
          <span>🎁 Магазин бонусов</span>
        </button>
        <button
          onClick={() => setActiveSubTab('earlybird')}
          className={`flex-1 py-2 rounded-lg text-xs font-extrabold uppercase transition-all flex items-center justify-center gap-1.5 ${
            activeSubTab === 'earlybird'
              ? 'gold-btn shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Sunrise size={14} />
          <span>🌅 Ранняя пташка</span>
        </button>
      </div>

      {/* 4. Раздел «Магазин PNC-бонусов» */}
      {activeSubTab === 'shop' && (
        <div className="space-y-2.5 mx-1 animate-in fade-in duration-150">
          <div className="text-[11px] text-zinc-400 px-1">
            Обменивайте баллы PNC на клубный мерч и эксклюзивные проходки. Заказы мгновенно передаются администраторам.
          </div>

          <div className="space-y-2">
            {shopItems.map(item => {
              const canAfford = user.pnc_balance >= item.price_pnc;
              const isPurchasing = purchasingId === item.id;

              return (
                <div
                  key={item.id}
                  className="luxury-card p-3.5 flex items-center justify-between gap-3 border border-zinc-800 hover:border-gold/50 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1d2026] to-[#121417] border border-gold/40 flex items-center justify-center text-2xl shrink-0 shadow-md">
                      {item.icon}
                    </div>

                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>{item.title}</span>
                      </div>
                      <div className="text-[10px] text-zinc-400 line-clamp-1">
                        {item.description}
                      </div>
                      <div className="text-xs font-black text-gold">
                        {item.price_pnc.toLocaleString()} PNC
                      </div>
                    </div>
                  </div>

                  <button
                    disabled={!canAfford || isPurchasing}
                    onClick={() => handlePurchase(item)}
                    className={`px-3 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap uppercase tracking-wider transition-all flex items-center gap-1 shrink-0 ${
                      canAfford
                        ? 'gold-btn shadow-md shadow-gold/30 active:scale-95'
                        : 'bg-zinc-800/80 text-zinc-500 border border-zinc-700 cursor-not-allowed'
                    }`}
                  >
                    {!canAfford ? (
                      <>
                        <Lock size={12} />
                        <span>Мало PNC</span>
                      </>
                    ) : isPurchasing ? (
                      <span>Обмен...</span>
                    ) : (
                      <span>Обменять</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Раздел «Ранняя пташка» */}
      {activeSubTab === 'earlybird' && (
        <div className="luxury-card p-4 mx-1 space-y-3 animate-in fade-in duration-150 border border-amber-500/40">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🌅</span>
            <div>
              <h3 className="text-xs font-black uppercase text-amber-400">
                ПРИВИЛЕГИИ РАННЕГО БРОНИРОВАНИЯ
              </h3>
              <div className="text-[10px] text-zinc-400">
                Скидка 10% и выбор лучших мест в авто
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-zinc-300">
            <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
              <strong className="text-white block font-semibold">1. Гарантия места в первом чане</strong>
              <span>Бронируя проходку за 3+ дня до события, вы первыми выбираете время индивидуального парения.</span>
            </div>

            <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
              <strong className="text-white block font-semibold">2. Двойные баллы лояльности (+600 PNC)</strong>
              <span>За каждое раннее бронирование начисляется повышенный кэшбэк в фонд клубной карты.</span>
            </div>

            <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
              <strong className="text-white block font-semibold">3. Приоритетный трансфер</strong>
              <span>Бронь мест в автомобилях других участников и комфортная поездка из Сочи в Поляну.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
