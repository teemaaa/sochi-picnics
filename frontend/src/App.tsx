import React, { useState, useEffect } from 'react';
import { User } from './types';
import { api } from './services/api';
import { PicnicView } from './views/PicnicView';
import { ResidentsView } from './views/ResidentsView';
import { ProfileView } from './views/ProfileView';
import { ReviewsPhotosView } from './views/ReviewsPhotosView';
import { PartnersView } from './views/PartnersView';
import { AdminView } from './views/AdminView';
import { OnboardingModal } from './views/OnboardingModal';
import { WebAuthModal } from './views/WebAuthModal';
import { ResidentCardModal } from './components/ResidentCardModal';
import { Flame, Users, User as UserIcon, ShieldCheck, Camera, Handshake } from 'lucide-react';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [botUsername, setBotUsername] = useState('PicnicSochi_bot');
  const [activeTab, setActiveTab] = useState<'picnic' | 'residents' | 'profile' | 'reviews' | 'partners' | 'admin'>('picnic');
  const [selectedResidentCard, setSelectedResidentCard] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showWebAuth, setShowWebAuth] = useState(false);
  const [pendingReceiptsCount, setPendingReceiptsCount] = useState<number>(0);
  const [totalRegisteredCount, setTotalRegisteredCount] = useState<number | null>(null);
  const [isCounterIncrementing, setIsCounterIncrementing] = useState<boolean>(false);

  // Sound synthesis for Task #128 (crystal chime)
  const playChimeSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const now = ctx.currentTime;

      // Primary chime harmonic
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(1318.5, now); // E6 note
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.6);

      // Sparkle chime harmonic
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1975.5, now + 0.08); // B6 note
      gain2.gain.setValueAtTime(0.12, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.7);
    } catch (e) {
      // AudioContext could be suspended until user gesture
    }
  };

  // Poll total participants counter for Task #128
  useEffect(() => {
    let isMounted = true;
    const fetchStats = async () => {
      try {
        const stats = await api.getStatsSummary();
        if (!isMounted) return;
        const count = stats.completedResidentsCount || stats.totalUsersCount;
        setTotalRegisteredCount(prev => {
          if (prev !== null && count > prev) {
            playChimeSound();
            setIsCounterIncrementing(true);
            setTimeout(() => setIsCounterIncrementing(false), 2000);
          }
          return count;
        });
      } catch (e) {
        // ignore
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Initialize Telegram & Web Authentication
  useEffect(() => {
    const initApp = async () => {
      try {
        setLoading(true);

        // Notify Telegram WebApp ready
        const tg = (window as any).Telegram?.WebApp;
        if (tg) {
          tg.ready();
          tg.expand();
        }

        // Fetch Config (bot username, etc.)
        const config = await api.getConfig().catch(() => null);
        if (config?.botUsername) {
          setBotUsername(config.botUsername);
        }

        const urlParams = new URLSearchParams(window.location.search);
        const urlTgId = urlParams.get('telegram_id') || urlParams.get('auth_tg_id');
        const urlUsername = urlParams.get('username');

        // Check initData
        const initData = tg?.initData || '';

        const authPayload: any = {};
        if (initData) authPayload.initData = initData;
        if (urlTgId) authPayload.auth_tg_id = urlTgId;
        if (urlUsername) authPayload.username = urlUsername;

        // Check for referral param (?ref=10 or start=ref_10 or tg start_param)
        const refQuery = urlParams.get('ref') || urlParams.get('start_param') || urlParams.get('start') || tg?.initDataUnsafe?.start_param;
        if (refQuery) {
          const cleanRef = refQuery.replace(/^ref_/, '');
          if (/^\d+$/.test(cleanRef)) {
            sessionStorage.setItem('picnics_referrer_id', cleanRef);
            localStorage.setItem('picnics_referrer_id', cleanRef);
            // Task #97: Web version opens directly in browser without redirecting!
          }
        }

        const savedRef = sessionStorage.getItem('picnics_referrer_id') || localStorage.getItem('picnics_referrer_id');
        if (savedRef && /^\d+$/.test(savedRef)) {
          authPayload.referrerId = Number(savedRef);
        }

        const authRes = await api.getAuthMe(authPayload);

        if (authRes.user) {
          setUser(authRes.user);
          localStorage.setItem('picnics_user', JSON.stringify(authRes.user));
          setShowWebAuth(false);

          if (authRes.user.role === 'admin') {
            api.adminGetPendingCount()
              .then(res => setPendingReceiptsCount(res.count))
              .catch(() => {});
          }
        } else {
          // Web visitor without Telegram data -> show WebAuthModal
          setShowWebAuth(true);
        }

        // Check for resident card deep link (startapp=card_<userId> or start_param=card_<userId>)
        const startParam = tg?.initDataUnsafe?.start_param || urlParams.get('startapp') || urlParams.get('start') || urlParams.get('tgWebAppStartParam') || urlParams.get('card');
        if (startParam && startParam.startsWith('card_')) {
          const cardUserId = parseInt(startParam.replace('card_', ''), 10);
          if (cardUserId) {
            api.getResident(cardUserId)
              .then(res => {
                if (res?.resident) setSelectedResidentCard(res.resident);
              })
              .catch(err => console.error('Failed to load deep-linked card:', err));
          }
        }
      } catch (err) {
        console.error('Initialization error:', err);
        setShowWebAuth(true);
      } finally {
        setLoading(false);
      }
    };

    initApp();
  }, []);

  const mainContentRef = React.useRef<HTMLElement>(null);

  // Auto scroll to top on tab switch or modal change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      mainContentRef.current.scrollTop = 0;
    }
  }, [activeTab, selectedResidentCard, showWebAuth]);

  const handleUserUpdated = (updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem('picnics_user', JSON.stringify(updatedUser));
  };

  const isAdmin = user?.role === 'admin';

  const isProfileIncomplete = Boolean(
    user && (
      !user.onboarding_completed ||
      user.onboarding_completed === 0 ||
      !user.niche?.trim() ||
      !user.requests?.trim() ||
      !user.offers?.trim()
    )
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0F12] flex flex-col items-center justify-center text-white p-4">
        <div className="w-10 h-10 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin mb-3" />
        <div className="text-xs font-bold text-[#F3E5AB] tracking-widest uppercase">
          Пикники Сочи
        </div>
      </div>
    );
  }

  if (isProfileIncomplete && user) {
    return (
      <div className="min-h-screen bg-[#07080A] flex justify-center text-white antialiased font-sans">
        <div className="w-full max-w-[480px] min-h-screen bg-[#0D0F12] flex flex-col relative shadow-2xl border-x border-white/5">
          <OnboardingModal
            user={user}
            onCompleted={handleUserUpdated}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07080A] flex justify-center text-white antialiased font-sans">
      {/* Centered Mobile Container (max-width: 480px on desktop) */}
      <div className="w-full max-w-[480px] min-h-screen bg-[#0D0F12] flex flex-col relative shadow-2xl border-x border-white/5">
        {/* App Header */}
        <header className="sticky top-0 z-40 bg-[#0D0F12]/95 backdrop-blur-md border-b border-[#D4AF37]/25 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black font-black shadow-md shadow-[#D4AF37]/20">
              <Flame className="w-4 h-4 fill-black" />
            </div>
            <div>
              <span className="text-sm font-black tracking-wider text-white block leading-none">
                ПИКНИКИ СОЧИ
              </span>
              <span className="text-[9px] text-[#D4AF37] font-semibold tracking-wider block mt-0.5 uppercase">
                КЛУБНЫЙ НЕТВОРКИНГ
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {totalRegisteredCount !== null && (
              <div
                className={`px-2 py-1 rounded-xl bg-black/60 border text-[11px] font-bold flex items-center gap-1.5 transition-all duration-300 ${
                  isCounterIncrementing
                    ? 'border-emerald-400 bg-emerald-950/80 text-emerald-300 scale-105 shadow-lg shadow-emerald-500/30'
                    : 'border-[#D4AF37]/30 text-[#F3E5AB]'
                }`}
                title="Всего зарегистрированных участников клуба"
              >
                <Users className={`w-3.5 h-3.5 shrink-0 ${isCounterIncrementing ? 'text-emerald-300 animate-bounce' : 'text-[#D4AF37]'}`} />
                <span>{totalRegisteredCount}</span>
                <span className="text-[10px] text-neutral-400 font-normal hidden xs:inline">уч.</span>
              </div>
            )}

            {user && (
              <div className="px-2.5 py-1 rounded-xl bg-black/50 border border-[#D4AF37]/30 text-[11px] font-bold text-[#F3E5AB] flex items-center gap-1">
                <span>{user.bonus_balance || 0}</span>
                <span className="text-[#D4AF37]">PNC</span>
              </div>
            )}

            {/* Task #116: Compact circular/rounded golden shield icon with live red badge */}
            {isAdmin && (
              <button
                onClick={() => setActiveTab(activeTab === 'admin' ? 'picnic' : 'admin')}
                className={`relative p-2 rounded-xl transition-all cursor-pointer shadow-md flex items-center justify-center active:scale-95 ${
                  activeTab === 'admin'
                    ? 'bg-[#D4AF37] text-black shadow-[#D4AF37]/30 ring-2 ring-white/30'
                    : 'bg-[#181B20] text-[#D4AF37] border border-[#D4AF37]/40 hover:border-[#D4AF37]'
                }`}
                title="Панель Администратора"
              >
                <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
                {pendingReceiptsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center animate-pulse border border-white/50 shadow-md">
                    {pendingReceiptsCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </header>

        {/* Main Content Area */}
        <main ref={mainContentRef} className="flex-1 overflow-y-auto">
          {activeTab === 'picnic' && user && (
            <PicnicView 
              user={user} 
              onUserUpdated={handleUserUpdated} 
              onOpenPartners={() => setActiveTab('partners')}
            />
          )}

          {activeTab === 'residents' && user && (
            <ResidentsView currentUser={user} />
          )}

          {activeTab === 'profile' && user && (
            <ProfileView user={user} onUserUpdated={handleUserUpdated} />
          )}

          {activeTab === 'reviews' && user && (
            <ReviewsPhotosView user={user} />
          )}

          {activeTab === 'partners' && user && (
            <PartnersView />
          )}

          {activeTab === 'admin' && user && isAdmin && (
            <AdminView 
              user={user} 
              onReceiptsUpdated={() => {
                api.adminGetPendingCount()
                  .then(res => setPendingReceiptsCount(res.count))
                  .catch(() => {});
              }}
            />
          )}
        </main>

        {/* Bottom Navigation (5 tabs for all users) */}
        {user && (
          <nav className="fixed bottom-0 left-0 right-0 z-40 flex justify-center pointer-events-none">
            <div className="w-full max-w-[480px] bg-[#121418]/95 backdrop-blur-lg border-t border-[#D4AF37]/25 px-2 py-2 flex items-center justify-around pointer-events-auto shadow-2xl">
              {/* Tab 1: Пикник */}
              <button
                onClick={() => setActiveTab('picnic')}
                className={`flex-1 py-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                  activeTab === 'picnic'
                    ? 'text-[#F3E5AB] font-bold scale-105'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Flame className={`w-5 h-5 mb-0.5 ${activeTab === 'picnic' ? 'text-[#D4AF37] fill-[#D4AF37]' : ''}`} />
                <span className="text-[10px] tracking-tight">Пикник</span>
              </button>

              {/* Tab 2: Все участники */}
              <button
                onClick={() => setActiveTab('residents')}
                className={`flex-1 py-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                  activeTab === 'residents'
                    ? 'text-[#F3E5AB] font-bold scale-105'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Users className={`w-5 h-5 mb-0.5 ${activeTab === 'residents' ? 'text-[#D4AF37]' : ''}`} />
                <span className="text-[10px] tracking-tight">Участники</span>
              </button>

              {/* Tab 3: Профиль */}
              <button
                onClick={() => setActiveTab('profile')}
                className={`flex-1 py-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                  activeTab === 'profile'
                    ? 'text-[#F3E5AB] font-bold scale-105'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <UserIcon className={`w-5 h-5 mb-0.5 ${activeTab === 'profile' ? 'text-[#D4AF37]' : ''}`} />
                <span className="text-[10px] tracking-tight">Профиль</span>
              </button>

              {/* Tab 4: 📸 Отзывы и Фото */}
              <button
                onClick={() => setActiveTab('reviews')}
                className={`flex-1 py-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                  activeTab === 'reviews'
                    ? 'text-[#F3E5AB] font-bold scale-105'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Camera className={`w-5 h-5 mb-0.5 ${activeTab === 'reviews' ? 'text-[#D4AF37]' : ''}`} />
                <span className="text-[10px] tracking-tight">Отзывы</span>
              </button>

              {/* Tab 5: 🤝 Партнёрам */}
              <button
                onClick={() => setActiveTab('partners')}
                className={`flex-1 py-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                  activeTab === 'partners'
                    ? 'text-[#F3E5AB] font-bold scale-105'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Handshake className={`w-5 h-5 mb-0.5 ${activeTab === 'partners' ? 'text-[#D4AF37]' : ''}`} />
                <span className="text-[10px] tracking-tight">Партнёрам</span>
              </button>
            </div>
          </nav>
        )}

        {/* Modal: Web Auth for outside Telegram visitors */}
        {showWebAuth && !user && (
          <WebAuthModal
            botUsername={botUsername}
            onAuthenticated={u => {
              setUser(u);
              setShowWebAuth(false);
            }}
          />
        )}

        {/* Modal: Mandatory Onboarding (strict 6-field questionnaire) */}
        {user && (!user.onboarding_completed || user.onboarding_completed === 0 || !user.niche?.trim() || !user.requests?.trim() || !user.offers?.trim()) && (
          <OnboardingModal
            user={user}
            onCompleted={handleUserUpdated}
          />
        )}

        {/* Modal: Deep Linked Resident Card */}
        {selectedResidentCard && (
          <ResidentCardModal
            resident={selectedResidentCard}
            onClose={() => setSelectedResidentCard(null)}
          />
        )}
      </div>
    </div>
  );
};
export default App;
