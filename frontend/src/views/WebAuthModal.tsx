import React, { useState } from 'react';
import { api } from '../services/api';
import { User } from '../types';
import { Send, ShieldCheck, Flame, ArrowRight } from 'lucide-react';

interface Props {
  botUsername: string;
  onAuthenticated: (user: User) => void;
}

export const WebAuthModal: React.FC<Props> = ({ botUsername, onAuthenticated }) => {
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleWebLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) {
      setError('Введите ваш Telegram @username или телефон');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const savedRef = sessionStorage.getItem('picnics_referrer_id') || localStorage.getItem('picnics_referrer_id');
      const savedSource = sessionStorage.getItem('picnics_referral_source') || localStorage.getItem('picnics_referral_source') || undefined;
      const referrerId = savedRef && /^\d+$/.test(savedRef) ? Number(savedRef) : undefined;
      const res = await api.webLogin(contact.trim(), referrerId, savedSource);
      if (res.user) {
        localStorage.setItem('picnics_user', JSON.stringify(res.user));
        localStorage.setItem('user_telegram_id', String(res.user.telegram_id || res.user.id));
        localStorage.setItem('picnics_user_id', String(res.user.id));
        if (res.user.username) {
          localStorage.setItem('picnics_username', res.user.username);
        }
        try {
          const maxAge = 31536000;
          document.cookie = `picnics_user_id=${res.user.id}; path=/; max-age=${maxAge}; SameSite=Lax`;
          if (res.user.telegram_id) {
            document.cookie = `picnics_tg_id=${res.user.telegram_id}; path=/; max-age=${maxAge}; SameSite=Lax`;
          }
        } catch {}
        onAuthenticated(res.user);
      }
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Ошибка входа. Попробуйте снова.');
    } finally {
      setLoading(false);
    }
  };

  const savedRef = typeof window !== 'undefined' ? (sessionStorage.getItem('picnics_referrer_id') || localStorage.getItem('picnics_referrer_id')) : null;
  const tgBotLink = savedRef 
    ? `https://t.me/${botUsername || 'Pikniki_Sochi_bot'}?start=ref_${savedRef}`
    : `https://t.me/${botUsername || 'Pikniki_Sochi_bot'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 backdrop-blur-md">
      <div className="w-full max-w-sm bg-[#121418] border border-[#D4AF37]/40 rounded-3xl p-7 shadow-2xl text-center relative animate-fade-in">
        {/* Glow & Icon */}
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-xl shadow-[#D4AF37]/30">
          <Flame className="w-8 h-8 fill-black" />
        </div>

        <h1 className="text-2xl font-extrabold text-white tracking-wide">
          ПИКНИКИ СОЧИ
        </h1>
        <p className="text-xs text-neutral-400 mt-1.5 mb-6">
          Сообщество предпринимателей и активных людей Сочи
        </p>

        {/* Primary Option: Open via Telegram */}
        <a
          href={tgBotLink}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center gap-2 shadow-lg hover:opacity-95 transition-all mb-5"
        >
          <Send className="w-4 h-4 fill-white" />
          <span>Войти через Telegram-бота</span>
        </a>

        {/* Divider */}
        <div className="relative flex py-2 items-center mb-5">
          <div className="flex-grow border-t border-white/10"></div>
          <span className="flex-shrink mx-3 text-[11px] text-neutral-500 uppercase tracking-wider">
            или быстрый веб-вход
          </span>
          <div className="flex-grow border-t border-white/10"></div>
        </div>

        {error && (
          <div className="mb-4 p-2.5 bg-red-950/60 border border-red-500/40 rounded-xl text-red-300 text-xs text-left">
            {error}
          </div>
        )}

        {/* Fast Web Login Form */}
        <form onSubmit={handleWebLogin} className="space-y-3">
          <input
            type="text"
            value={contact}
            onChange={e => setContact(e.target.value)}
            placeholder="@username или +7 (999) 000-00-00"
            className="w-full bg-[#181B20] text-sm text-white px-3.5 py-3 rounded-xl border border-white/15 focus:border-[#D4AF37] focus:outline-none transition-colors"
          />

          <button
            type="submit"
            disabled={loading || !contact.trim()}
            className="w-full py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/20 flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>Войти на сайт</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
          <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Конфиденциально и только для резидентов</span>
        </div>

        {/* Реквизиты оператора — требование модерации Telegram Mini App */}
        <div className="mt-4 pt-4 border-t border-white/10 text-center space-y-1">
          <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-400">
            Реквизиты
          </div>
          <div className="text-[11px] text-neutral-300 leading-snug">
            Шокуров Павел Александрович
            <br />
            ИНН 026505074978 · ОГРНИП 325028000139224
          </div>
          <a
            href="/offer.html"
            className="inline-block mt-1 text-[11px] text-[#D4AF37] underline underline-offset-2"
          >
            Публичная оферта
          </a>
        </div>
      </div>
    </div>
  );
};
