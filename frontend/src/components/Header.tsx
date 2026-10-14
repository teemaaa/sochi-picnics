import React, { useState, useEffect } from 'react';
import { User } from '../types.js';
import { api } from '../services/api.js';
import { ShieldCheck, UserCheck, Sparkles, ChevronDown } from 'lucide-react';

interface HeaderProps {
  user: User | null;
  onUserChanged: (newUser: User) => void;
  onOpenAdmin: () => void;
  isAdminTabActive: boolean;
}

export const Header: React.FC<HeaderProps> = ({ user, onUserChanged, onOpenAdmin, isAdminTabActive }) => {
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    api.getDemoUsers().then(setDemoUsers).catch(() => {});
  }, []);

  const switchUser = async (targetId: number) => {
    try {
      const res = await api.loginTelegram('', targetId);
      onUserChanged(res.user);
      setDropdownOpen(false);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0D0F12]/90 backdrop-blur-md border-b border-gold/20 px-4 py-2.5 flex items-center justify-between">
      <div className="flex items-center space-x-2.5">
        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-gold-dark via-gold to-gold-light p-[1.5px] shadow-sm shadow-gold/30">
          <div className="w-full h-full bg-[#121417] rounded-full flex items-center justify-center font-bold text-gold text-xs">
            ПС
          </div>
        </div>
        <div>
          <div className="text-[13px] font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
            <span>ПИКНИКИ СОЧИ</span>
            <span className="text-[9px] bg-gold/15 text-gold border border-gold/40 px-1.5 py-0.2 rounded font-semibold">
              CLUB
            </span>
          </div>
          <div className="text-[10px] text-zinc-400 tracking-tight flex items-center gap-1">
            <span>{user?.city || 'Сочи'}</span>
            <span>•</span>
            <span className="text-emerald-400 font-medium">Онлайн</span>
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        {user?.role === 'admin' && (
          <button
            onClick={onOpenAdmin}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
              isAdminTabActive
                ? 'bg-gold text-black shadow-md shadow-gold/30'
                : 'bg-zinc-800/80 text-gold border border-gold/30 hover:border-gold'
            }`}
          >
            <ShieldCheck size={13} />
            <span>Админка</span>
          </button>
        )}

        {/* Demo User Switcher Pill */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 bg-[#181A1E] border border-gold/30 hover:border-gold/60 px-2.5 py-1 rounded-full text-xs text-zinc-300 transition-colors"
          >
            <img
              src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
              alt={user?.full_name}
              className="w-5 h-5 rounded-full object-cover border border-gold/50"
            />
            <span className="max-w-[70px] truncate text-[11px] font-medium">{user?.full_name?.split(' ')[0] || 'Профиль'}</span>
            <ChevronDown size={12} className="text-gold" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-[#16181D] border border-gold/40 rounded-xl shadow-2xl py-1.5 z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-1 text-[10px] uppercase font-bold text-zinc-400 border-b border-zinc-800">
                Сменить резидента (Демо)
              </div>
              {demoUsers.map(u => (
                <button
                  key={u.id}
                  onClick={() => switchUser(u.id)}
                  className={`w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-gold/10 transition-colors text-xs ${
                    u.id === user?.id ? 'text-gold font-bold bg-gold/5' : 'text-zinc-200'
                  }`}
                >
                  <img src={u.avatar_url || ''} className="w-6 h-6 rounded-full object-cover" />
                  <div className="truncate flex-1">
                    <div className="truncate font-medium">{u.full_name}</div>
                    <div className="text-[10px] text-zinc-400 truncate">{u.niche || u.role}</div>
                  </div>
                  {u.role === 'admin' && <ShieldCheck size={12} className="text-gold shrink-0" />}
                </button>
              ))}
              <div className="border-t border-zinc-800 mt-1 pt-1">
                <button
                  onClick={() => {
                    localStorage.removeItem('picnics_user_id');
                    window.location.reload();
                  }}
                  className="w-full px-3 py-1.5 text-left text-[11px] text-amber-300 hover:bg-amber-500/10 flex items-center gap-1.5"
                >
                  <Sparkles size={12} />
                  <span>Сбросить и пройти онбординг заново</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
