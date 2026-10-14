import React, { useState, useEffect } from 'react';
import { User, ClubEvent } from './types.js';
import { api } from './services/api.js';
import { Header } from './components/Header.js';
import { BottomNav, TabType } from './components/BottomNav.js';
import { OnboardingWizard } from './views/OnboardingWizard.js';
import { DashboardView } from './views/DashboardView.js';
import { CatalogView } from './views/CatalogView.js';
import { NetworkingView } from './views/NetworkingView.js';
import { ProfileView } from './views/ProfileView.js';
import { GamificationView } from './views/GamificationView.js';
import { AdminView } from './views/AdminView.js';
import { LocationMapView } from './views/LocationMapView.js';
import { ChallengesView } from './views/ChallengesView.js';

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<TabType>('events');
  const [viewMode, setViewMode] = useState<'dashboard' | 'catalog'>('dashboard');
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);

  // Modals
  const [showMap, setShowMap] = useState<boolean>(false);
  const [showChallenges, setShowChallenges] = useState<boolean>(false);
  const [forceOnboarding, setForceOnboarding] = useState<boolean>(false);

  useEffect(() => {
    // Expand Telegram WebApp if available
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.ready();
      window.Telegram.WebApp.expand();
      try {
        window.Telegram.WebApp.setHeaderColor?.('#0D0F12');
        window.Telegram.WebApp.setBackgroundColor?.('#0D0F12');
      } catch (e) {}
    }

    const initData = window.Telegram?.WebApp?.initData || '';
    const savedUserId = localStorage.getItem('picnics_user_id');
    const demoId = savedUserId ? parseInt(savedUserId, 10) : 1;

    api.loginTelegram(initData, demoId)
      .then(res => {
        setCurrentUser(res.user);

        // Check if query has startapp=card_<userId>
        const urlParams = new URLSearchParams(window.location.search);
        const startapp = urlParams.get('startapp');
        if (startapp && startapp.startsWith('card_')) {
          setActiveTab('networking');
        }
      })
      .catch(err => {
        console.error('Init error:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const refreshUser = () => {
    api.getMe().then(setCurrentUser).catch(console.error);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0F12] flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 rounded-full border-2 border-gold border-t-transparent animate-spin mb-3" />
        <div className="text-xs font-bold text-gold uppercase tracking-widest">
          ПИКНИКИ СОЧИ
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#0D0F12] flex flex-col items-center justify-center p-4 text-center">
        <p className="text-xs text-zinc-400 mb-3">Не удалось авторизоваться</p>
        <button
          onClick={() => window.location.reload()}
          className="gold-btn px-4 py-2 rounded-xl text-xs"
        >
          Попробовать снова
        </button>
      </div>
    );
  }

  // Force onboarding if not completed
  if (!currentUser.onboarding_completed || forceOnboarding) {
    return (
      <OnboardingWizard
        currentUser={currentUser}
        onComplete={updated => {
          setCurrentUser(updated);
          setForceOnboarding(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0D0F12] text-white flex flex-col selection:bg-gold/30">
      {/* Top Header */}
      <Header
        user={currentUser}
        onUserChanged={newUser => {
          setCurrentUser(newUser);
          api.setUserId(newUser.id);
        }}
        onOpenAdmin={() => setActiveTab('admin')}
        isAdminTabActive={activeTab === 'admin'}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-md w-full mx-auto px-2 pt-3 pb-20">
        {activeTab === 'events' && (
          <>
            {/* Toggle between Dashboard & Catalog */}
            <div className="flex items-center gap-1.5 p-1 bg-[#16181D] rounded-xl border border-zinc-800/80 mb-3 mx-1">
              <button
                onClick={() => setViewMode('dashboard')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-extrabold uppercase transition-all ${
                  viewMode === 'dashboard'
                    ? 'gold-btn shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Главный дашборд
              </button>
              <button
                onClick={() => setViewMode('catalog')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-extrabold uppercase transition-all ${
                  viewMode === 'catalog'
                    ? 'gold-btn shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Каталог и бронь
              </button>
            </div>

            {viewMode === 'dashboard' ? (
              <DashboardView
                user={currentUser}
                onNavigateTab={tab => {
                  if (tab === 'events') setViewMode('catalog');
                  else setActiveTab(tab);
                }}
                onSelectEvent={ev => {
                  setSelectedEventId(ev.id);
                  setViewMode('catalog');
                }}
                onOpenMap={() => setShowMap(true)}
                onOpenChallenges={() => setActiveTab('bonuses')}
              />
            ) : (
              <CatalogView
                user={currentUser}
                selectedEventId={selectedEventId}
                onRefreshUser={refreshUser}
              />
            )}
          </>
        )}

        {activeTab === 'networking' && (
          <NetworkingView user={currentUser} />
        )}

        {activeTab === 'bonuses' && (
          <GamificationView
            user={currentUser}
            onRefreshUser={refreshUser}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={currentUser}
            onRefreshUser={refreshUser}
            onEditOnboarding={() => setForceOnboarding(true)}
          />
        )}

        {activeTab === 'admin' && (
          <AdminView
            user={currentUser}
            onClose={() => setActiveTab('events')}
          />
        )}
      </main>

      {/* Modals */}
      {showMap && <LocationMapView onClose={() => setShowMap(false)} />}
      {showChallenges && <ChallengesView user={currentUser} onClose={() => setShowChallenges(false)} />}

      {/* Bottom Navigation */}
      <BottomNav
        currentTab={activeTab}
        onTabChange={tab => {
          setActiveTab(tab);
          if (tab === 'events') setViewMode('dashboard');
        }}
        isAdmin={currentUser.role === 'admin'}
      />
    </div>
  );
};
