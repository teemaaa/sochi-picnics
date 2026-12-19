import React from 'react';
import { Sparkles, Gift, Check, ArrowRight, Flame, Heart } from 'lucide-react';

interface BloggerWelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookPicnic: () => void;
  userName?: string;
}

export const BloggerWelcomeModal: React.FC<BloggerWelcomeModalProps> = ({
  isOpen,
  onClose,
  onBookPicnic,
  userName
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md bg-gradient-to-b from-[#1E2229] via-[#14161A] to-[#0D0F12] border border-[#D4AF37]/50 rounded-3xl p-6 shadow-2xl text-center space-y-4 overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute -top-16 -left-16 w-36 h-36 bg-[#D4AF37]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -right-16 w-36 h-36 bg-[#D4AF37]/20 rounded-full blur-3xl pointer-events-none" />

        {/* Icon & Badge */}
        <div className="relative flex justify-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#D4AF37] to-[#F3E5AB] flex items-center justify-center shadow-lg shadow-[#D4AF37]/30">
            <Gift className="w-9 h-9 text-black fill-black/10" />
          </div>
          <div className="absolute -bottom-1 bg-black/80 border border-[#D4AF37]/60 px-2 py-0.5 rounded-full flex items-center gap-1 text-[10px] text-[#F3E5AB] font-bold">
            <Sparkles className="w-3 h-3 text-[#D4AF37]" />
            VIP БЛОГЕР
          </div>
        </div>

        {/* Heading */}
        <div className="space-y-1">
          <h2 className="text-xl font-black text-white tracking-wide">
            Добро пожаловать в семью{userName ? `, ${userName}` : ''}! 🎉
          </h2>
          <p className="text-xs font-semibold text-[#D4AF37]">
            Рады приветствовать в закрытом сообществе лидеров и инфлюенсеров Сочи
          </p>
        </div>

        {/* Message Box */}
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-left space-y-2 text-xs text-neutral-300 leading-relaxed">
          <p>
            Наша команда невероятно рада видеть вас среди резидентов клуба «Банный Нетворкинг»! Мы объединяем ярких, открытых и сильных людей.
          </p>
          <div className="p-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37]/20 to-transparent border border-[#D4AF37]/40 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37] text-black font-black flex items-center justify-center shrink-0">
              💎
            </div>
            <div className="text-[11px] leading-tight">
              <span className="font-bold text-[#F3E5AB]">Статус блогера активирован!</span>
              <p className="text-neutral-300 text-[10px] mt-0.5">
                Специальные условия, инвайтинг в сообщество и закрытые коллаборации для лидеров мнений Сочи!
              </p>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="space-y-2 pt-1">
          <button
            onClick={() => {
              onClose();
              onBookPicnic();
            }}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#AA7C11] text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/30 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>Посмотреть афишу мероприятий</span>
            <ArrowRight className="w-4 h-4 text-black" />
          </button>

          <button
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl text-neutral-400 hover:text-white font-medium text-xs transition-colors cursor-pointer"
          >
            Спасибо, посмотреть клуб
          </button>
        </div>
      </div>
    </div>
  );
};
