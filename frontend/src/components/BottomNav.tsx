import React from 'react';
import { Calendar, Users, Gift, User, ShieldCheck } from 'lucide-react';

export type TabType = 'events' | 'networking' | 'bonuses' | 'profile' | 'admin';

interface BottomNavProps {
  currentTab: TabType;
  onTabChange: (tab: TabType) => void;
  isAdmin: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onTabChange, isAdmin }) => {
  const tabs = [
    { id: 'events' as TabType, label: 'События', icon: Calendar },
    { id: 'networking' as TabType, label: 'Нетворкинг', icon: Users },
    { id: 'bonuses' as TabType, label: 'Бонусы', icon: Gift },
    { id: 'profile' as TabType, label: 'Профиль', icon: User },
  ];

  if (isAdmin) {
    tabs.push({ id: 'admin' as TabType, label: 'Админка', icon: ShieldCheck });
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#0F1115]/95 backdrop-blur-xl border-t border-gold/20 pb-safe">
      <div className="max-w-md mx-auto px-3 py-2 flex items-center justify-around">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center justify-center flex-1 py-1 transition-all duration-200 relative ${
                isActive ? 'text-gold' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <div className="relative">
                <Icon
                  size={22}
                  className={`transition-transform duration-200 ${
                    isActive ? 'scale-110 drop-shadow-[0_0_8px_rgba(212,175,55,0.6)]' : ''
                  }`}
                />
                {isActive && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-gold" />
                )}
              </div>
              <span
                className={`text-[10px] mt-1 font-medium transition-all ${
                  isActive ? 'text-gold font-bold' : 'text-zinc-400'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
