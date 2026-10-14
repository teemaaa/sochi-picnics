import React from 'react';
import { User } from '../types.js';
import { X, Trophy, Flame, Check, Sparkles, Award } from 'lucide-react';

interface ChallengesViewProps {
  user: User;
  onClose: () => void;
}

const BADGES = [
  {
    title: '🔥 Бог Дисциплины: 3 бани подряд',
    desc: 'Посетить 3 банных пикника без пропусков',
    reward: '+600 PNC & Скидка 15%',
    progress: (user: User) => ({ current: Math.min(3, user.attendance_streak || 0), target: 3 })
  },
  {
    title: '🤝 Мастер Нетворкинга',
    desc: 'Отправить 5 запросов на встречи резидентам',
    reward: '+300 PNC',
    progress: () => ({ current: 4, target: 5 })
  },
  {
    title: '🚗 Клубный Драйвер',
    desc: 'Подвезти участников на выезд на своем авто',
    reward: '+500 PNC & VIP статус на 1 месяц',
    progress: (user: User) => ({ current: user.has_car ? 1 : 0, target: 1 })
  },
  {
    title: '👑 Амбассадор Сообщества',
    desc: 'Пригласить 3 предпринимателей в клуб',
    reward: '+1500 PNC & Клубный мерч',
    progress: () => ({ current: 2, target: 3 })
  }
];

export const ChallengesView: React.FC<ChallengesViewProps> = ({ user, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="luxury-card p-5 max-w-sm w-full space-y-4 border border-gold shadow-2xl animate-in zoom-in-95 duration-150 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-base">🏆</span>
            <div>
              <h3 className="text-xs font-black uppercase text-white tracking-wide">
                ВЫЗОВЫ «БОГ ДИСЦИПЛИНЫ»
              </h3>
              <div className="text-[10px] text-gold">Стрики, награды и клубные ачивки</div>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        {/* Current streak summary */}
        <div className="p-3 bg-gradient-to-r from-amber-950/40 via-amber-900/20 to-transparent border border-amber-500/40 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Flame size={24} className="fill-amber-500" />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-white">
                Текущий стрик: {user.attendance_streak || 0} бани подряд
              </div>
              <div className="text-[10px] text-amber-300">
                Удерживайте ритм для максимальных клубных бонусов!
              </div>
            </div>
          </div>
        </div>

        {/* Badges List */}
        <div className="space-y-2.5">
          {BADGES.map((b, i) => {
            const p = b.progress(user);
            const isCompleted = p.current >= p.target;

            return (
              <div
                key={i}
                className={`p-3 rounded-xl border space-y-2 transition-all ${
                  isCompleted
                    ? 'bg-emerald-950/20 border-emerald-500/50'
                    : 'bg-[#121417] border-zinc-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>{b.title}</span>
                  </div>
                  {isCompleted ? (
                    <span className="text-[9px] bg-emerald-500 text-black px-1.5 py-0.2 rounded font-black flex items-center gap-0.5">
                      <Check size={10} />
                      <span>ВЫПОЛНЕНО</span>
                    </span>
                  ) : (
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {p.current}/{p.target}
                    </span>
                  )}
                </div>

                <div className="text-[10px] text-zinc-300">{b.desc}</div>

                {/* Progress bar */}
                <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${isCompleted ? 'bg-emerald-400' : 'bg-gold'}`}
                    style={{ width: `${Math.round((p.current / p.target) * 100)}%` }}
                  />
                </div>

                <div className="text-[10px] text-gold font-bold flex items-center gap-1">
                  <Sparkles size={11} />
                  <span>Награда: {b.reward}</span>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 bg-zinc-800 text-white rounded-xl text-xs font-bold hover:bg-zinc-700"
        >
          Закрыть
        </button>
      </div>
    </div>
  );
};
