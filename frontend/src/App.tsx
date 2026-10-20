import React, { useState, useEffect } from 'react';
import { User } from './types';
import { api } from './services/api';
import { PicnicView } from './views/PicnicView';
import { ResidentsView } from './views/ResidentsView';
import { ProfileView } from './views/ProfileView';
import { AdminView } from './views/AdminView';
import { OnboardingModal } from './views/OnboardingModal';
import { WebAuthModal } from './views/WebAuthModal';
import { ResidentCardModal } from './components/ResidentCardModal';
import { Flame, Users, User as UserIcon, ShieldCheck } from 'lucide-react';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [botUsername, setBotUsername] = useState('PicnicSochi_bot');
  const [activeTab, setActiveTab] = useState<'picnic' | 'residents' | 'profile' | 'admin'>('picnic');
  const [selectedResidentCard, setSelectedResidentCard] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showWebAuth, setShowWebAuth] = useState(false);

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

        // Try local cache if no url params
        if (!initData && !urlTgId) {
          const storedUser = localStorage.getItem('picnics_user');
          if (storedUser) {
            try {
              const parsed = JSON.parse(storedUser);
              if (parsed.telegram_id) authPayload.telegram_id = parsed.telegram_id;
            } catch {}
          }
        }

        const authRes = await api.getAuthMe(authPayload);

        if (authRes.user) {
          setUser(authRes.user);
          localStorage.setItem('picnics_user', JSON.stringify(authRes.user));
          setShowWebAuth(false);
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

  const handleUserUpdated = (updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem('picnics_user', JSON.stringify(updatedUser));
  };

  const isAdmin = user?.role === 'admin';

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
              <span className="text-[10px] text-[#D4AF37] font-semibold tracking-widest uppercase block mt-0.5">
                Клубный Нетворкинг
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user && (
              <div className="px-2.5 py-1 rounded-xl bg-black/50 border border-[#D4AF37]/30 text-[11px] font-bold text-[#F3E5AB] flex items-center gap-1">
                <span>{user.bonus_balance || 0}</span>
                <span className="text-[#D4AF37]">PNC</span>
              </div>
            )}

            {isAdmin && (
              <button
                onClick={() => setActiveTab('admin')}
                className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-[#D4AF37] text-black shadow-md'
                    : 'bg-white/5 text-[#D4AF37] border border-[#D4AF37]/30'
                }`}
                title="Админ-панель"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto">
          {activeTab === 'picnic' && user && (
            <PicnicView user={user} onUserUpdated={handleUserUpdated} />
          )}

          {activeTab === 'residents' && user && (
            <ResidentsView />
          )}

          {activeTab === 'profile' && user && (
            <ProfileView user={user} onUserUpdated={handleUserUpdated} />
          )}

          {activeTab === 'admin' && user && isAdmin && (
            <AdminView user={user} />
          )}
        </main>

        {/* Bottom Navigation (3-4 tabs) */}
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

              {/* Tab 4: Админка (видна только админам) */}
              {isAdmin && (
                <button
                  onClick={() => setActiveTab('admin')}
                  className={`flex-1 py-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                    activeTab === 'admin'
                      ? 'text-[#F3E5AB] font-bold scale-105'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className={`w-5 h-5 mb-0.5 ${activeTab === 'admin' ? 'text-[#D4AF37]' : ''}`} />
                  <span className="text-[10px] tracking-tight">Админка</span>
                </button>
              )}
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
        {user && user.onboarding_completed === 0 && (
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
