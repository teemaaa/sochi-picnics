import React, { useState } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { X, Send } from 'lucide-react';

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
  onClose: () => void;
}

/**
 * Перевод PNC другому участнику. Открывается по клику на чип бонусов в шапке,
 * чтобы не раздувать профиль.
 */
export const PncTransferModal: React.FC<Props> = ({ user, onUserUpdated, onClose }) => {
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const submit = async () => {
    if (sending) return;
    const value = Math.floor(Number(amount));
    const handle = to.trim().replace(/^@/, '');
    if (!handle) { setMessage({ text: 'Укажите @username участника', isError: true }); return; }
    if (!value || value < 1) { setMessage({ text: 'Укажите сумму (минимум 1)', isError: true }); return; }

    setSending(true);
    setMessage(null);
    try {
      const res = await api.transferPnc(user.id, handle, value);
      onUserUpdated({
        ...user,
        pnc_balance: res.balance,
        bonus_balance: res.bonus_balance ?? user.bonus_balance
      });
      setMessage({ text: res.message || 'Переведено' });
      setTo('');
      setAmount('');
      setTimeout(onClose, 1800);
    } catch (err: any) {
      setMessage({ text: err?.response?.data?.error || 'Не удалось перевести', isError: true });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className="w-full max-w-sm bg-[#121418] border border-sky-500/40 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="text-sm font-bold text-white flex items-center gap-2">
            <span>💸</span>
            <span>Перевод бонусов</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-[11px] font-bold text-sky-300">
              {(user.pnc_balance ?? user.bonus_balance ?? 0).toLocaleString('ru-RU')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 cursor-pointer"
              aria-label="Закрыть"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-[11px] text-neutral-400 leading-snug">
            Можно передать бонусы другому резиденту — например, если оплатили проходку за друга.
            Получатель увидит начисление в своём балансе и получит уведомление в боте.
          </p>

          <input
            type="text"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="@username участника"
            className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/10 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-sky-400"
          />

          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Сколько"
              className="flex-1 px-3 py-2.5 rounded-xl bg-black/60 border border-white/10 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-sky-400"
            />
            {[100, 500, 1000].map(v => (
              <button
                key={v}
                type="button"
                onClick={() => setAmount(String(v))}
                className="px-2.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px] font-bold text-neutral-300 hover:text-white cursor-pointer"
              >
                {v}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={sending}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer active:scale-[0.99]"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Отправляем…' : 'Передать бонусы'}</span>
          </button>

          {message && (
            <p className={`text-[11px] ${message.isError ? 'text-red-400' : 'text-emerald-400'}`}>
              {message.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
