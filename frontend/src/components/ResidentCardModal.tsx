import React, { useState, useEffect } from 'react';
import { User, UserFolder } from '../types';
import { api } from '../services/api';
import { Trophy, Flame, Award, Send, X, HelpCircle, Gift, Mic, FolderPlus, Check, Edit3, ShieldCheck, Sparkles } from 'lucide-react';

interface ResidentCardModalProps {
  resident: User;
  currentUser?: User | null;
  onClose: () => void;
}

export const ResidentCardModal: React.FC<ResidentCardModalProps> = ({ resident, currentUser, onClose }) => {
  const cleanUsername = (resident.username || '').replace(/^@/, '');
  const tgLink = cleanUsername 
    ? `https://t.me/${cleanUsername}` 
    : resident.contact && resident.contact.startsWith('@') 
      ? `https://t.me/${resident.contact.replace('@', '')}` 
      : null;

  const isAdminOrMod = currentUser && (currentUser.role === 'admin' || currentUser.role === 'moderator');

  // Folder & Note state (for admin/moderator CRM only)
  const [folders, setFolders] = useState<UserFolder[]>([]);
  const [memberFolderIds, setMemberFolderIds] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);

  useEffect(() => {
    if (!currentUser || currentUser.id === resident.id || !isAdminOrMod) return;
    // Load folders & note for admin CRM
    const loadUserData = async () => {
      try {
        const [fRes, mRes] = await Promise.all([
          api.getFolders(currentUser.id),
          api.getUserMemberships(currentUser.id, resident.id)
        ]);
        setFolders(fRes.folders || []);
        setMemberFolderIds(mRes.folder_ids || []);
        setNote(mRes.note || '');
      } catch (e) {
        console.error('Error loading CRM data for resident:', e);
      }
    };
    loadUserData();
  }, [currentUser, resident.id, isAdminOrMod]);

  const toggleFolder = async (folderId: number) => {
    if (!currentUser) return;
    const exists = memberFolderIds.includes(folderId);
    try {
      if (exists) {
        await api.removeFolderMember(folderId, resident.id);
        setMemberFolderIds(prev => prev.filter(id => id !== folderId));
      } else {
        await api.addFolderMember(folderId, resident.id);
        setMemberFolderIds(prev => [...prev, folderId]);
      }
    } catch (e) {
      console.error('Error toggling folder member:', e);
    }
  };

  const handleSaveNote = async () => {
    if (!currentUser) return;
    try {
      setNoteSaving(true);
      await api.setUserNote(currentUser.id, resident.id, note);
      setIsEditingNote(false);
    } catch (e) {
      console.error('Error saving note:', e);
    } finally {
      setNoteSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in">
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
          <span>SOCHI PIKNIKI RESIDENCE • № {String(resident.id).padStart(4, '0')}</span>
        </div>

        {/* Avatar & Name */}
        <div className="flex items-center gap-3.5">
          {resident.avatar_url && !resident.avatar_url.includes('unsplash') ? (
            <img
              src={resident.avatar_url}
              alt={resident.full_name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#D4AF37] shadow-lg shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#14161A] via-[#1F232B] to-[#2A2E39] border-2 border-[#D4AF37] flex items-center justify-center font-black text-xl text-[#F3E5AB] shadow-lg shrink-0">
              {resident.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
            </div>
          )}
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

        {/* Status & Role Badges */}
        <div className="flex flex-wrap gap-1.5">
          {resident.role === 'admin' && (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-[#D4AF37] text-black shadow-md">
              ADMIN
            </span>
          )}
          {resident.role === 'moderator' && (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-sky-500 text-white shadow-md flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              МОДЕРАТОР
            </span>
          )}
          {resident.status_network_master ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-purple-500 text-white shadow-md flex items-center gap-1">
              <span>👑</span>
              МАСТЕР СЕТИ
            </span>
          ) : null}
          {resident.status_3 ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#D4AF37] text-black shadow-md flex items-center gap-1">
              <Trophy className="w-3 h-3 fill-black" />
              Партнёр клуба
            </span>
          ) : resident.status_2 ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-amber-500 text-black shadow-md flex items-center gap-1">
              <Flame className="w-3 h-3 fill-black" />
              Амбассадор
            </span>
          ) : resident.status_1 ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-emerald-500 text-black shadow-md flex items-center gap-1">
              <Award className="w-3 h-3 fill-black" />
              Завсегдатай
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-semibold bg-white/10 text-neutral-300">
              Резидент клуба
            </span>
          )}

          {Boolean(resident.in_discipline_game) ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/40 shadow-sm flex items-center gap-1">
              ⚡ В игре: Марафон Бог Дисциплины
            </span>
          ) : null}

          {Boolean(resident.ready_for_podcast) ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm flex items-center gap-1">
              <Mic className="w-3 h-3" />
              <span>Подкаст / Интервью</span>
            </span>
          ) : null}

          {Boolean(resident.has_car || resident.car_status === 'driver') ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm flex items-center gap-1">
              🚗 На авто{resident.car_details ? `: ${resident.car_details}` : ''}
            </span>
          ) : null}

          {/* Networking status badge */}
          {resident.open_to_networking === false || resident.open_to_networking === 0 ? (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-semibold bg-neutral-800 text-neutral-400 border border-white/5">
              ⚪️ Знакомства на паузе
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 shadow-sm flex items-center gap-1">
              <span>🤝</span>
              <span>Открыт к общению</span>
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

        {/* CRM Personal Folders & Notes for Current User (Admins and Moderators only) */}
        {currentUser && currentUser.id !== resident.id && isAdminOrMod && (
          <div className="p-3 rounded-2xl bg-[#0D0F12] border border-[#D4AF37]/30 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider flex items-center gap-1">
                <FolderPlus className="w-3.5 h-3.5" />
                Мои CRM-папки:
              </span>
            </div>

            {/* Folder tags to toggle */}
            <div className="flex flex-wrap gap-1.5">
              {folders.map(f => {
                const inFolder = memberFolderIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    onClick={() => toggleFolder(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      inFolder
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                        : 'bg-white/5 text-neutral-400 border border-white/10 hover:text-white'
                    }`}
                  >
                    {inFolder && <Check className="w-3 h-3 text-amber-300" />}
                    <span>{f.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Personal Note */}
            <div className="pt-1 border-t border-white/5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-neutral-400 font-bold uppercase">
                <span>Моя заметка о резиденте:</span>
                {!isEditingNote && (
                  <button 
                    onClick={() => setIsEditingNote(true)} 
                    className="text-[#D4AF37] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{note ? 'Изменить' : 'Добавить'}</span>
                  </button>
                )}
              </div>
              {isEditingNote ? (
                <div className="space-y-1.5">
                  <textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="Например: Договорились о встрече в четверг по инвестициям..."
                    rows={2}
                    className="w-full bg-black/60 border border-white/10 rounded-xl p-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      onClick={() => setIsEditingNote(false)}
                      className="px-2.5 py-1 rounded-lg bg-white/5 text-neutral-400 text-[10px]"
                    >
                      Отмена
                    </button>
                    <button
                      onClick={handleSaveNote}
                      disabled={noteSaving}
                      className="px-3 py-1 rounded-lg bg-[#D4AF37] text-black font-bold text-[10px]"
                    >
                      {noteSaving ? 'Сохранение...' : 'Сохранить'}
                    </button>
                  </div>
                </div>
              ) : note ? (
                <p className="text-neutral-200 text-xs italic bg-black/40 p-2 rounded-xl border border-white/5">
                  "{note}"
                </p>
              ) : (
                <p className="text-neutral-500 text-[11px] italic">
                  Заметок пока нет. Нажмите «Добавить», чтобы записать договоренности.
                </p>
              )}
            </div>
          </div>
        )}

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
