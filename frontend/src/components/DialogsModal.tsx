import React, { useState, useEffect } from 'react';
import { User, DialogItem } from '../types';
import { api } from '../services/api';
import { MessageSquare, X, Check, Users, Search, Sparkles, Send } from 'lucide-react';

interface Props {
  currentUser: User;
  onClose: () => void;
  onOpenChat: (partner: User) => void;
  onOpenResidentCard?: (partner: User) => void;
  onDialogsUpdated?: () => void;
}

export const DialogsModal: React.FC<Props> = ({
  currentUser,
  onClose,
  onOpenChat,
  onOpenResidentCard,
  onDialogsUpdated
}) => {
  const [dialogs, setDialogs] = useState<DialogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<number | null>(null);

  const loadDialogs = async () => {
    try {
      setLoading(true);
      const res = await api.getDialogs(currentUser.id);
      if (res?.dialogs) {
        setDialogs(res.dialogs);
      }
    } catch (e) {
      console.error('Failed to load dialogs:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDialogs();
  }, [currentUser.id]);

  const handleRespond = async (matchId: number, action: 'accept' | 'decline', partner: User) => {
    try {
      setRespondingId(matchId);
      await api.respondNetworkingRequest(matchId, action, currentUser.id);
      await loadDialogs();
      onDialogsUpdated?.();
      if (action === 'accept') {
        onOpenChat(partner);
      }
    } catch (e) {
      console.error('Failed to respond to match:', e);
    } finally {
      setRespondingId(null);
    }
  };

  const incomingRequests = dialogs.filter(d => d.matchStatus === 'pending_received');
  const activeChats = dialogs.filter(d => d.matchStatus === 'accepted' || d.lastMessage !== null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 animate-fade-in">
      <div 
        className="w-full max-w-md bg-[#121418] border-2 border-[#D4AF37]/50 rounded-3xl shadow-2xl flex flex-col h-[85vh] max-h-[700px] overflow-hidden relative"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-[#181B20] border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-md">
              <MessageSquare className="w-5 h-5 fill-black" />
            </div>
            <div>
              <h3 className="font-black text-sm text-white uppercase tracking-wider">
                Мои диалоги и знакомства
              </h3>
              <p className="text-[11px] text-neutral-400">
                Переписки и новые контакты клуба
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-black/20">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-48 text-neutral-400 text-xs gap-2">
              <span className="w-6 h-6 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
              <span>Загрузка диалогов...</span>
            </div>
          ) : dialogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center p-6 space-y-3">
              <div className="w-14 h-14 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-2xl">
                🤝
              </div>
              <h4 className="text-white font-bold text-sm">
                Пока нет активных диалогов
              </h4>
              <p className="text-neutral-400 text-xs leading-relaxed max-w-xs">
                Перейдите во вкладку <b>«Участники»</b> или нажмите на участника ближайшего пикника и нажмите <b>«🤝 Познакомимся?»</b>, чтобы начать общение!
              </p>
            </div>
          ) : (
            <>
              {/* Incoming Requests Section */}
              {incomingRequests.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider flex items-center gap-1.5 px-1">
                    <span>🔥</span>
                    <span>Хотят познакомиться ({incomingRequests.length}):</span>
                  </div>

                  {incomingRequests.map(item => (
                    <div
                      key={'req-' + item.partner.id}
                      className="p-3 rounded-2xl bg-gradient-to-r from-[#D4AF37]/15 to-transparent border border-[#D4AF37]/40 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div 
                          onClick={() => onOpenResidentCard?.(item.partner)}
                          className="flex items-center gap-2.5 min-w-0 cursor-pointer hover:opacity-85"
                        >
                          {item.partner.avatar_url && !item.partner.avatar_url.includes('unsplash') ? (
                            <img
                              src={item.partner.avatar_url}
                              alt={item.partner.full_name}
                              className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/50 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/50 flex items-center justify-center font-bold text-xs text-[#F3E5AB] shrink-0">
                              {item.partner.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-white truncate flex items-center gap-1">
                              <span>{item.partner.full_name}</span>
                              <span className="text-[9px] text-[#D4AF37]">👤</span>
                            </div>
                            <div className="text-[11px] text-[#D4AF37] font-medium truncate">
                              {item.partner.niche || 'Резидент клуба'}
                            </div>
                          </div>
                        </div>

                        <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-[#D4AF37] text-black shrink-0">
                          Запрос
                        </span>
                      </div>

                      {/* Request action buttons */}
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          disabled={respondingId === item.matchId}
                          onClick={() => item.matchId && handleRespond(item.matchId, 'accept', item.partner)}
                          className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-bold text-xs shadow-md hover:opacity-95 cursor-pointer flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Да, познакомимся!</span>
                        </button>
                        <button
                          type="button"
                          disabled={respondingId === item.matchId}
                          onClick={() => item.matchId && handleRespond(item.matchId, 'decline', item.partner)}
                          className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 text-xs font-semibold cursor-pointer"
                        >
                          Позже
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Active Dialogs Section */}
              {activeChats.length > 0 && (
                <div className="space-y-2">
                  {incomingRequests.length > 0 && (
                    <div className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider px-1 pt-1">
                      Диалоги ({activeChats.length}):
                    </div>
                  )}

                  {activeChats.map(item => {
                    const cleanUsername = (item.partner.username || '').replace(/^@/, '');
                    const timeStr = item.lastMessage?.created_at
                      ? new Date(item.lastMessage.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
                      : '';

                    return (
                      <div
                        key={'chat-' + item.partner.id}
                        onClick={() => onOpenChat(item.partner)}
                        className="p-3 rounded-2xl bg-[#14161A] border border-white/5 hover:border-[#D4AF37]/50 hover:bg-[#1A1E24] transition-all cursor-pointer flex items-center justify-between gap-3 active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative shrink-0">
                            {item.partner.avatar_url && !item.partner.avatar_url.includes('unsplash') ? (
                              <img
                                src={item.partner.avatar_url}
                                alt={item.partner.full_name}
                                className="w-11 h-11 rounded-full object-cover border border-[#D4AF37]/40"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/50 flex items-center justify-center font-bold text-sm text-[#F3E5AB]">
                                {item.partner.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                              </div>
                            )}
                            {item.unreadCount > 0 && (
                              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center shadow-lg border-2 border-[#121418]">
                                {item.unreadCount}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-xs text-white truncate">
                                {item.partner.full_name}
                              </span>
                              {cleanUsername && (
                                <span className="text-[10px] text-neutral-400 font-mono hidden sm:inline">
                                  @{cleanUsername}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#D4AF37] truncate font-medium">
                              {item.partner.niche || 'Резидент клуба'}
                            </div>
                            <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                              {item.lastMessage ? (
                                item.lastMessage.sender_id === currentUser.id ? (
                                  <span><span className="text-neutral-500">Вы: </span>{item.lastMessage.text}</span>
                                ) : (
                                  <span className={item.unreadCount > 0 ? 'text-white font-semibold' : ''}>
                                    {item.lastMessage.text}
                                  </span>
                                )
                              ) : (
                                <span className="text-emerald-400 italic">Взаимное знакомство — напишите первое сообщение</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {timeStr && (
                            <span className="text-[10px] text-neutral-500 font-mono">
                              {timeStr}
                            </span>
                          )}
                          <span className="text-[#D4AF37] hover:scale-110 transition-transform">
                            <Send className="w-4 h-4 fill-[#D4AF37]" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
