import React from 'react';
import { User } from '../types';
import { Trophy, Flame, Award, Send, X, Briefcase, HelpCircle, Gift } from 'lucide-react';

interface ResidentCardModalProps {
  resident: User;
  onClose: () => void;
}

export const ResidentCardModal: React.FC<ResidentCardModalProps> = ({ resident, onClose }) => {
  const cleanUsername = (resident.username || '').replace(/^@/, '');
  const tgLink = cleanUsername 
    ? `https://t.me/${cleanUsername}` 
    : resident.contact && resident.contact.startsWith('@') 
      ? `https://t.me/${resident.contact.replace('@', '')}` 
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in">
      <div 
        className="w-full max-w-sm bg-[#14161A] border-2 border-[#D4AF37]/50 rounded-3xl p-5 shadow-2xl relative space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-neutral-300 transition-colors cursor-pointer z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Gold Mini Badge */}
        <div className="text-[10px] font-black tracking-widest uppercase text-[#D4AF37] flex items-center gap-1.5">
          <span>💎</span>
          <span>SOCHI PICNICS RESIDENCE • № {String(resident.id).padStart(4, '0')}</span>
        </div>

        {/* Avatar & Name */}
        <div className="flex items-center gap-3.5">
          <img
            src={resident.avatar_url || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'}
            alt={resident.full_name}
            className="w-16 h-16 rounded-2xl object-cover border-2 border-[#D4AF37] shadow-lg shrink-0"
          />
          <div className="min-w-0">
            <h3 className="text-lg font-black text-white truncate">
              {resident.full_name}
            </h3>
            <p className="text-xs text-[#D4AF37] font-semibold truncate">
              {resident.niche || 'Резидент клуба'}
            </p>
            {cleanUsername && (
              <span className="text-[11px] text-sky-400 font-mono block">
                @{cleanUsername}
              </span>
            )}
          </div>
        </div>

        {/* Status Badges */}
        <div className="flex gap-2">
          {resident.status_3 ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#D4AF37] text-black shadow-md flex items-center gap-1">
              <Trophy className="w-3 h-3 fill-black" />
              СТАТУС-3 (Амбассадор)
            </span>
          ) : resident.status_2 ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-amber-500 text-black shadow-md flex items-center gap-1">
              <Flame className="w-3 h-3 fill-black" />
              СТАТУС-2 (Стрик 3+)
            </span>
          ) : resident.status_1 ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-emerald-500 text-black shadow-md flex items-center gap-1">
              <Award className="w-3 h-3 fill-black" />
              СТАТУС-1 (Резидент)
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-semibold bg-white/10 text-neutral-300">
              Гость клуба
            </span>
          )}
        </div>

        {/* Requests & Offers */}
        <div className="space-y-2.5 pt-1 text-xs">
          {resident.requests && (
            <div className="p-3 rounded-2xl bg-black/50 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5" />
                Ищет в клубе:
              </span>
              <p className="text-neutral-200 text-xs leading-relaxed">
                {resident.requests}
              </p>
            </div>
          )}

          {resident.offers && (
            <div className="p-3 rounded-2xl bg-black/50 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                <Gift className="w-3.5 h-3.5" />
                Может дать резидентам:
              </span>
              <p className="text-neutral-200 text-xs leading-relaxed">
                {resident.offers}
              </p>
            </div>
          )}
        </div>

        {/* CTA: Telegram Message Button */}
        {tgLink ? (
          <a
            href={tgLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-sky-500/20 hover:opacity-95 cursor-pointer block text-center"
          >
            <Send className="w-4 h-4 fill-white" />
            <span>💬 Написать в Telegram</span>
          </a>
        ) : resident.contact ? (
          <div className="p-3 bg-black/60 rounded-xl text-center text-xs text-neutral-300">
            Контакт: <strong className="text-white">{resident.contact}</strong>
          </div>
        ) : null}

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl text-neutral-400 hover:text-white text-xs font-semibold cursor-pointer"
        >
          Закрыть
        </button>
      </div>
    </div>
  );
};
