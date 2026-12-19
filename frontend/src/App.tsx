import React, { useState, useEffect } from 'react';
import { User } from './types';
import { api } from './services/api';
import { isTelegramLink, openTelegramUrl } from './utils/telegramLinks';
import { PicnicView } from './views/PicnicView';
import { ResidentsView } from './views/ResidentsView';
import { ProfileView } from './views/ProfileView';
import { ReviewsPhotosView } from './views/ReviewsPhotosView';
import { AfishaView } from './views/AfishaView';
import { GiftView } from './views/GiftView';
import { PartnersView } from './views/PartnersView';
import { NewsView } from './views/NewsView';
import { PartnerView } from './views/PartnerView';
import { AdminView } from './views/AdminView';
import RaffleView from './views/RaffleView';
import { OnboardingModal } from './views/OnboardingModal';
import { WebAuthModal } from './views/WebAuthModal';
import { ResidentCardModal } from './components/ResidentCardModal';
import { AvatarPromptModal } from './components/AvatarPromptModal';
import { SecondGuestModal } from './components/SecondGuestModal';
import { PncTransferModal } from './components/PncTransferModal';
import { Flame, Users, User as UserIcon, ShieldCheck, Camera, Handshake, Calendar, Trophy, Gift, Sparkles, Building2 } from 'lucide-react';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [botUsername, setBotUsername] = useState('PicnicSochi_bot');
  const [activeTab, setActiveTab] = useState<'picnic' | 'news' | 'raffle' | 'gifts' | 'residents' | 'profile' | 'reviews' | 'afisha' | 'collab' | 'partners' | 'admin'>('picnic');
  const [selectedResidentCard, setSelectedResidentCard] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showWebAuth, setShowWebAuth] = useState(false);
  const [showBloggerModal, setShowBloggerModal] = useState(false);
  const [pendingReceiptsCount, setPendingReceiptsCount] = useState<number>(0);
  const [totalRegisteredCount, setTotalRegisteredCount] = useState<number | null>(null);
  const [isCounterIncrementing, setIsCounterIncrementing] = useState<boolean>(false);
  const [counterDelta, setCounterDelta] = useState<number | null>(null);
  const [secondGuestBooking, setSecondGuestBooking] = useState<{
    booking_id: number;
    ticket_count: number;
    event_title: string;
    event_date: string;
  } | null>(null);
  const [showPwaTeaser, setShowPwaTeaser] = useState(false);
  const [dismissedOnboarding, setDismissedOnboarding] = useState(false);
  const [showPncTransfer, setShowPncTransfer] = useState(false);
  const [giftsBadge, setGiftsBadge] = useState(0);

  // Все t.me-ссылки в приложении открываем через единый хелпер:
  // внутри Telegram — клиентом Telegram, в браузере — нативной схемой tg://,
  // никогда не уходя на https://t.me (в РФ он недоступен → ERR_CONNECTION_TIMED_OUT).
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      const a = el?.closest?.('a') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (!isTelegramLink(href)) return;
      e.preventDefault();
      openTelegramUrl(href);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, []);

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
            setCounterDelta(count - prev);
            setTimeout(() => setIsCounterIncrementing(false), 2000);
            setTimeout(() => setCounterDelta(null), 3500);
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
          try {
            tg.ready();
            tg.expand();
          } catch (e) {
            console.warn('Telegram WebApp expand warning:', e);
          }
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

        // Check localStorage and cookies for saved session
        let cachedUser: any = null;
        let savedTgId: string | null = null;
        let savedUserId: string | null = null;
        let savedUsername: string | null = null;

        try {
          const raw = localStorage.getItem('picnics_user');
          if (raw) cachedUser = JSON.parse(raw);
          savedTgId = localStorage.getItem('user_telegram_id');
          savedUserId = localStorage.getItem('picnics_user_id');
          savedUsername = localStorage.getItem('picnics_username');
        } catch {}

        let cookieTgId = '';
        let cookieUserId = '';
        try {
          const cookies = document.cookie.split(';');
          for (const c of cookies) {
            const [k, v] = c.trim().split('=');
            if (k === 'picnics_tg_id') cookieTgId = decodeURIComponent(v || '');
            if (k === 'picnics_user_id') cookieUserId = decodeURIComponent(v || '');
          }
        } catch {}

        // Pre-populate user state immediately from cached session to prevent login modal flash
        if (cachedUser && (cachedUser.id || cachedUser.telegram_id)) {
          setUser(cachedUser);
          setShowWebAuth(false);
        }

        const authPayload: any = {};
        if (initData) authPayload.initData = initData;

        // Effective user identifier: URL -> localStorage -> cookies
        const effectiveTgId =
          urlTgId ||
          savedTgId ||
          cachedUser?.telegram_id ||
          cookieTgId ||
          savedUserId ||
          (cachedUser?.id ? String(cachedUser.id) : '') ||
          cookieUserId;

        if (effectiveTgId) {
          authPayload.auth_tg_id = effectiveTgId;
        }

        const effectiveUsername =
          urlUsername ||
          savedUsername ||
          cachedUser?.username ||
          cachedUser?.contact;

        if (effectiveUsername) {
          authPayload.username = effectiveUsername;
        }

        // Check for referral param (?ref=10, ?ref=cert_10, ?ref=raffle_10 or start=ref_10 / tg start_param)
        const refQuery = urlParams.get('ref') || urlParams.get('start_param') || urlParams.get('start') || tg?.initDataUnsafe?.start_param;
        if (refQuery) {
          const sourceMatch = refQuery.match(/^(ref|cert|raffle)_(\d+)$/);
          const cleanRef = sourceMatch ? sourceMatch[2] : refQuery.replace(/^ref_/, '');
          const cleanSource = sourceMatch ? sourceMatch[1] : 'ref';
          if (/^\d+$/.test(cleanRef)) {
            try {
              sessionStorage.setItem('picnics_referrer_id', cleanRef);
              localStorage.setItem('picnics_referrer_id', cleanRef);
              sessionStorage.setItem('picnics_referral_source', cleanSource);
              localStorage.setItem('picnics_referral_source', cleanSource);
            } catch {}
          }
        }

        // Partner QR token (?partner=XXXX or tg start_param p_XXXX)
        const partnerQuery = urlParams.get('partner') || (tg?.initDataUnsafe?.start_param && String(tg.initDataUnsafe.start_param).startsWith('p_') ? String(tg.initDataUnsafe.start_param).slice(2) : null);
        if (partnerQuery && /^[a-f0-9]{6,}$/i.test(partnerQuery)) {
          try {
            sessionStorage.setItem('picnics_partner_token', partnerQuery);
            localStorage.setItem('picnics_partner_token', partnerQuery);
          } catch {}
        }

        let savedRef: string | null = null;
        let savedSource: string | null = null;
        try {
          savedRef = sessionStorage.getItem('picnics_referrer_id') || localStorage.getItem('picnics_referrer_id');
          savedSource = sessionStorage.getItem('picnics_referral_source') || localStorage.getItem('picnics_referral_source');
        } catch {}
        if (savedRef && /^\d+$/.test(savedRef)) {
          authPayload.referrerId = Number(savedRef);
          if (savedSource) authPayload.referralSource = savedSource;
        }

        const authRes = await Promise.race([
          api.getAuthMe(authPayload),
          new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Auth timeout')), 5000))
        ]).catch(err => {
          console.warn('Auth request timed out or failed, falling back:', err);
          return { user: null };
        });

        if (authRes.user) {
          setUser(authRes.user);
          try {
            localStorage.setItem('picnics_user', JSON.stringify(authRes.user));
            localStorage.setItem('user_telegram_id', String(authRes.user.telegram_id || authRes.user.id));
            localStorage.setItem('picnics_user_id', String(authRes.user.id));
            if (authRes.user.username) localStorage.setItem('picnics_username', authRes.user.username);
          } catch {}
          try {
            const maxAge = 31536000;
            document.cookie = `picnics_user_id=${authRes.user.id}; path=/; max-age=${maxAge}; SameSite=Lax`;
            if (authRes.user.telegram_id) {
              document.cookie = `picnics_tg_id=${authRes.user.telegram_id}; path=/; max-age=${maxAge}; SameSite=Lax`;
            }
          } catch {}
          setShowWebAuth(false);

          if (authRes.user.role === 'admin') {
            api.adminGetPendingCount()
              .then(res => setPendingReceiptsCount(res.count))
              .catch(() => {});
          }
        } else if (cachedUser && (cachedUser.id || cachedUser.telegram_id)) {
          // If server didn't find or temporary error, keep cached user
          setUser(cachedUser);
          setShowWebAuth(false);
        } else {
          // Web visitor without session -> show WebAuthModal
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
        try {
          const raw = localStorage.getItem('picnics_user');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.id || parsed?.telegram_id) {
              setUser(parsed);
              setShowWebAuth(false);
              return;
            }
          }
        } catch {}
        setShowWebAuth(true);
      } finally {
        setLoading(false);
      }
    };

    initApp();
  }, []);

  const mainContentRef = React.useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
    } catch {}
  }, []);

  // Куплено больше одного билета, но второй участник не выбран — просим указать
  useEffect(() => {
    if (!user || !user.id || !Boolean(user.onboarding_completed)) {
      setSecondGuestBooking(null);
      return;
    }
    let cancelled = false;
    api.getBookingsNeedingSecondGuest(user.id)
      .then(res => {
        if (!cancelled) setSecondGuestBooking(res.bookings?.[0] || null);
      })
      .catch(() => { /* это напоминание, а не блокировка */ });
    return () => { cancelled = true; };
  }, [user?.id, user?.onboarding_completed]);

  // Пуш про приложение: показываем при каждом заходе на 5 секунд
  useEffect(() => {
    if (!user || !user.id) return;

    // Установлено ли уже приложение (PWA standalone) — тогда пуш не нужен
    let installed = false;
    try {
      installed = window.matchMedia?.('(display-mode: standalone)').matches
        || window.matchMedia?.('(display-mode: minimal-ui)').matches
        || Boolean((window.navigator as any).standalone)
        || localStorage.getItem('pikniki_pwa_installed') === '1';
    } catch { installed = false; }
    if (installed) return;

    setShowPwaTeaser(true);
    const t = setTimeout(() => setShowPwaTeaser(false), 5000);

    // Как только установил — запоминаем и больше не показываем
    const onInstalled = () => {
      try { localStorage.setItem('pikniki_pwa_installed', '1'); } catch { /* приватный режим */ }
      setShowPwaTeaser(false);
    };
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      clearTimeout(t);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [user?.id]);

  // Бейдж «Подарки»: незабранный стартовый билет + пакеты, ожидающие подтверждения
  useEffect(() => {
    if (!user || !user.id || !Boolean(user.onboarding_completed)) {
      setGiftsBadge(0);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const [stats, packs] = await Promise.all([
          api.getRaffleStats(user.id).catch(() => null),
          api.getMyPacks(user.id).catch(() => null)
        ]);
        if (cancelled) return;
        const welcome = stats && !stats.welcome_claimed ? 1 : 0;
        const pendingPacks = Array.isArray(packs?.packs)
          ? (packs.packs as any[]).filter(p => p.status === 'pending' || p.status === 'pending_verification').length
          : 0;
        setGiftsBadge(welcome + pendingPacks);
      } catch {
        if (!cancelled) setGiftsBadge(0);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [user?.id, user?.onboarding_completed, activeTab]);

  // Pages always open from the top. The shell is a fixed viewport, only <main> scrolls.
  useEffect(() => {
    const scrollToTop = () => {
      try {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        if (mainContentRef.current) {
          mainContentRef.current.scrollTop = 0;
        }
      } catch {}
    };

    scrollToTop();
    const rAF = requestAnimationFrame(scrollToTop);
    const t1 = setTimeout(scrollToTop, 50);
    const t2 = setTimeout(scrollToTop, 200);

    return () => {
      cancelAnimationFrame(rAF);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [activeTab, selectedResidentCard, showWebAuth]);

  const handleUserUpdated = (updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem('picnics_user', JSON.stringify(updatedUser));
  };

  const handleOnboardingCompleted = (updatedUser: User) => {
    setDismissedOnboarding(false);
    handleUserUpdated(updatedUser);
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

  if (isProfileIncomplete && user && !dismissedOnboarding) {
    return (
      <div className="min-h-screen bg-[#07080A] flex justify-center text-white antialiased font-sans">
        <div className="w-full max-w-[480px] min-h-screen bg-[#0D0F12] flex flex-col relative shadow-2xl border-x border-white/5">
          <OnboardingModal
            user={user}
            onCompleted={handleOnboardingCompleted}
            onDismiss={() => setDismissedOnboarding(true)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07080A] flex justify-center text-white antialiased font-sans">
      {/* Centered Mobile Container (max-width: 480px on desktop) */}
      <div className="w-full max-w-[480px] h-[100dvh] max-h-[100dvh] bg-[#0D0F12] flex flex-col relative shadow-2xl border-x border-white/5 overflow-hidden">
        {/* App Header */}
        <header className="shrink-0 z-40 bg-[#0D0F12]/95 backdrop-blur-md border-b border-[#D4AF37]/25 px-[clamp(10px,3vw,16px)] py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-[clamp(6px,1.8vw,8px)] min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black font-black shadow-md shadow-[#D4AF37]/20">
              <Flame className="w-4 h-4 fill-black" />
            </div>
            <div>
              <span className="text-[clamp(12px,3.5vw,14px)] font-black tracking-wider text-white block leading-none">
                ПИКНИКИ СОЧИ
              </span>
              <span className="text-[clamp(7px,2.2vw,9px)] text-[#D4AF37] font-semibold tracking-wider block mt-0.5 uppercase">
                КЛУБНЫЙ НЕТВОРКИНГ
              </span>
            </div>
          </div>

          <div className="flex items-center gap-[clamp(4px,1.4vw,8px)] shrink-0">
            {totalRegisteredCount !== null && (
              <button
                type="button"
                onClick={() => { setActiveTab('residents'); setShowPwaTeaser(false); }}
                className={`relative px-[clamp(6px,2vw,10px)] py-1 rounded-xl bg-gradient-to-b from-[#1E2229] to-[#121418] shadow-[0_2px_8px_rgba(0,0,0,0.45)] border flex flex-col items-center leading-none transition-all duration-300 cursor-pointer active:scale-95 ${
                  isCounterIncrementing
                    ? 'border-emerald-400 bg-emerald-950/80 text-emerald-300 scale-105 shadow-lg shadow-emerald-500/30'
                    : activeTab === 'residents'
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F3E5AB] ring-1 ring-[#D4AF37]/50'
                    : 'border-[#D4AF37]/45 text-[#F3E5AB] hover:border-[#D4AF37]/80'
                }`}
                title="Участники клуба — нажмите, чтобы открыть раздел"
              >
                <span className="flex items-center gap-1 text-[12px] font-black">
                  <Users className={`w-3.5 h-3.5 shrink-0 ${isCounterIncrementing ? 'text-emerald-300 animate-bounce' : 'text-[#D4AF37]'}`} />
                  {totalRegisteredCount}
                </span>
                <span className={`text-[7px] font-bold uppercase tracking-wider mt-0.5 ${isCounterIncrementing ? 'text-emerald-300' : 'text-neutral-400'}`}>участники</span>
                {counterDelta !== null && (
                  <span className="absolute -top-2 -right-2 min-w-[18px] h-4 px-1 rounded-full bg-emerald-500 text-white text-[9px] font-black flex items-center justify-center shadow-md border border-white/40 animate-bounce">
                    +{counterDelta}
                  </span>
                )}
              </button>
            )}

            {user && (
              <button
                type="button"
                onClick={() => setShowPncTransfer(true)}
                className="px-[clamp(6px,2.2vw,10px)] py-1.5 rounded-xl bg-gradient-to-b from-[#1E2229] to-[#121418] shadow-[0_2px_8px_rgba(0,0,0,0.45)] border border-[#D4AF37]/45 text-[clamp(10px,2.9vw,11px)] font-bold text-[#F3E5AB] flex items-center gap-1 cursor-pointer hover:border-[#D4AF37]/80 transition-colors active:scale-95"
                title="Бонусы — нажмите, чтобы перевести другому участнику"
              >
                <span>{(user.bonus_balance || 0).toLocaleString('ru-RU')}</span>
                <span className="text-[#D4AF37]">бонусов</span>
              </button>
            )}


            {/* Task #116: Compact circular/rounded golden shield icon with live red badge */}
            {isAdmin && (
              <button
                onClick={() => setActiveTab(activeTab === 'admin' ? 'picnic' : 'admin')}
                className={`relative p-2 rounded-xl transition-all cursor-pointer shadow-md flex items-center justify-center active:scale-95 ${
                  activeTab === 'admin'
                    ? 'bg-[#D4AF37] text-black shadow-[#D4AF37]/30 ring-2 ring-white/30'
                    : 'bg-gradient-to-b from-[#1E2229] to-[#121418] shadow-[0_2px_8px_rgba(0,0,0,0.45)] text-[#D4AF37] border border-[#D4AF37]/45 hover:border-[#D4AF37]/80'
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

            {/* Профиль — правый верхний угол (убран из нижнего меню) */}
            {user && (
              <button
                onClick={() => { setActiveTab('profile'); setShowPwaTeaser(false); }}
                className={`relative w-[clamp(30px,8.5vw,36px)] h-[clamp(30px,8.5vw,36px)] rounded-full overflow-hidden flex items-center justify-center transition-all cursor-pointer active:scale-95 border shadow-[0_2px_8px_rgba(0,0,0,0.45)] ${
                  activeTab === 'profile'
                    ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/60'
                    : 'border-[#D4AF37]/45 hover:border-[#D4AF37]/80'
                }`}
                title="Мой профиль"
              >
                <span className="absolute inset-0 bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center">
                  <UserIcon className="w-4 h-4 text-black" />
                </span>
                {user.avatar_url && (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
              </button>
            )}
          </div>
        </header>

        {/* Main Content Area */}
        <main ref={mainContentRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {user && dismissedOnboarding && isProfileIncomplete && (
            <button
              type="button"
              onClick={() => setDismissedOnboarding(false)}
              className="w-full px-4 py-2.5 mb-1 bg-gradient-to-r from-[#D4AF37]/20 to-[#AA7C11]/20 border-b border-[#D4AF37]/30 text-[#F3E5AB] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              📝 Анкета не заполнена до конца — нажмите, чтобы заполнить
            </button>
          )}
          {activeTab === 'picnic' && user && (
            <PicnicView 
              user={user} 
              onUserUpdated={handleUserUpdated} 
              onOpenPartners={() => setActiveTab('partners')}
              onSelectResident={(res) => setSelectedResidentCard(res)}
            />
          )}

          {activeTab === 'raffle' && user && (
            <RaffleView user={user} botUsername={botUsername} />
          )}

          {activeTab === 'gifts' && user && (
            <GiftView user={user} botUsername={botUsername} />
          )}

          {activeTab === 'residents' && user && (
            <ResidentsView currentUser={user} />
          )}

          {activeTab === 'profile' && user && (
            <ProfileView 
              user={user} 
              onUserUpdated={handleUserUpdated} 
              onShowBloggerModal={() => setShowBloggerModal(true)}
              onOpenPncTransfer={() => setShowPncTransfer(true)}
            />
          )}

          {activeTab === 'reviews' && user && (
            <ReviewsPhotosView user={user} />
          )}

          {activeTab === 'afisha' && user && (
            <AfishaView 
              user={user} 
              onSelectEvent={() => {
                setActiveTab('picnic');
              }} 
            />
          )}

          {activeTab === 'partners' && user && (
            <PartnersView user={user} />
          )}

          {activeTab === 'news' && user && (
            <NewsView />
          )}

          {activeTab === 'collab' && user && (
            <PartnerView user={user} />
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

        {/* Bottom Navigation (6 tabs with Afisha before Partners) */}
        {user && (
          <nav className="shrink-0 z-40 w-full bg-[#121418]/95 backdrop-blur-lg border-t border-[#D4AF37]/25 shadow-2xl pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))]">
            <div className="w-full grid grid-cols-8 gap-0">
              {([
                { key: 'picnic', label: 'Пикник', Icon: Flame },
                { key: 'news', label: 'О нас', Icon: Sparkles },
                { key: 'raffle', label: 'Розыгрыш', Icon: Trophy, vip: true },
                { key: 'gifts', label: 'Подарки', Icon: Gift, badge: 3 },
                { key: 'reviews', label: 'Фото', Icon: Camera },
                { key: 'afisha', label: 'Афиша', Icon: Calendar },
                { key: 'collab', label: 'Партнёры', Icon: Handshake },
                { key: 'partners', label: 'Франшиза', Icon: Building2 },
              ] as { key: 'picnic' | 'news' | 'raffle' | 'gifts' | 'reviews' | 'afisha' | 'collab' | 'partners'; label: string; Icon: typeof Flame; vip?: boolean; badge?: number }[]).map(({ key, label, Icon, vip, badge }) => {
                const isActive = activeTab === key;
                const isRaffle = key === 'raffle';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`min-w-0 py-2.5 px-0 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#F3E5AB]'
                        : isRaffle
                        ? 'text-[#D4AF37] hover:text-[#F3E5AB]'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span className="relative flex items-center justify-center h-[22px]">
                      <Icon
                        className={`w-[22px] h-[22px] ${isActive ? 'text-[#D4AF37]' : ''} ${
                          isActive && (key === 'picnic' || isRaffle) ? 'fill-[#D4AF37]' : ''
                        }`}
                      />
                      {vip && (
                        <span className="absolute -top-1.5 -right-2.5 px-1 rounded-full text-[7px] font-black leading-[10px] bg-gradient-to-r from-[#D4AF37] to-[#B38728] text-black">
                          VIP
                        </span>
                      )}
                      {!!badge && badge > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center border border-white/50 shadow-md">
                          +{badge}
                        </span>
                      )}
                    </span>
                    <span className={`w-full text-center text-[clamp(8px,2.5vw,10px)] leading-none tracking-tighter truncate px-0.5 ${isActive ? 'font-bold' : 'font-medium'}`}>
                      {label}
                    </span>
                  </button>
                );
              })}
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
        {user && !dismissedOnboarding && (!user.onboarding_completed || user.onboarding_completed === 0 || !user.niche?.trim() || !user.requests?.trim() || !user.offers?.trim()) && (
          <OnboardingModal
            user={user}
            onCompleted={handleOnboardingCompleted}
            onDismiss={() => setDismissedOnboarding(true)}
          />
        )}

        {/* Modal: Mandatory Avatar Upload for profiles without photo */}
        {user && Boolean(user.onboarding_completed) && (!user.avatar_url || user.avatar_url.trim() === '' || user.avatar_url.includes('placeholder')) && (
          <AvatarPromptModal
            user={user}
            onAvatarUpdated={handleUserUpdated}
          />
        )}

        {/* Modal: указать, кому второй оплаченный билет */}
        {user &&
          secondGuestBooking &&
          Boolean(user.onboarding_completed) &&
          !!user.avatar_url && !user.avatar_url.includes('placeholder') && (
          <SecondGuestModal
            user={user}
            booking={secondGuestBooking}
            onDone={() => setSecondGuestBooking(null)}
            onClose={() => setSecondGuestBooking(null)}
          />
        )}

        {/* Modal: перевод PNC (открывается кликом по чипу бонусов) */}
        {user && showPncTransfer && (
          <PncTransferModal
            user={user}
            onUserUpdated={handleUserUpdated}
            onClose={() => setShowPncTransfer(false)}
          />
        )}

        {/* Пуш про приложение (5 секунд при каждом заходе) */}
        {showPwaTeaser && user && (
          <div className="fixed bottom-24 left-0 right-0 z-[70] flex justify-center pointer-events-none px-4">
            <div className="w-full max-w-[440px] pointer-events-auto rounded-2xl bg-[#0F1115] border border-sky-500/50 shadow-2xl p-3.5 flex items-center gap-3 animate-fade-in">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-[#D4AF37] flex items-center justify-center text-lg shrink-0">
                📲
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-black text-white leading-snug">
                  Не пропустите: у «Пикников Сочи» появилось приложение!
                </div>
                <button
                  type="button"
                  onClick={() => { setActiveTab('profile'); setShowPwaTeaser(false); }}
                  className="mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-[#D4AF37] text-white text-[11px] font-black uppercase tracking-wide cursor-pointer active:scale-[0.99]"
                >
                  Установить на телефон
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowPwaTeaser(false)}
                className="self-start text-neutral-500 hover:text-white text-sm px-1 cursor-pointer"
                aria-label="Закрыть"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Modal: Deep Linked Resident Card */}
        {selectedResidentCard && (
          <ResidentCardModal
            resident={selectedResidentCard}
            currentUser={user}
            onClose={() => setSelectedResidentCard(null)}
          />
        )}
      </div>
    </div>
  );
};
export default App;
