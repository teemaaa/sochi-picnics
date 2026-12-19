import React, { useState, useEffect, useRef } from 'react';
import { User, ChatMessage } from '../types';
import { api } from '../services/api';
import { Send, X, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';

interface Props {
  currentUser: User;
  partner: User;
  onClose: () => void;
}

export const ChatModal: React.FC<Props> = ({ currentUser, partner, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isMountedRef = useRef(true);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadMessages = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.getChatMessages(currentUser.id, partner.id);
      if (isMountedRef.current && res?.messages) {
        setMessages(res.messages);
      }
    } catch (e) {
      if (!silent) console.error('Failed to load chat messages:', e);
    } finally {
      if (isMountedRef.current && !silent) setLoading(false);
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    loadMessages();
    // Poll for new messages every 3.5 seconds
    const interval = setInterval(() => {
      loadMessages(true);
    }, 3500);

    return () => {
      isMountedRef.current = false;
      clearInterval(interval);
    };
  }, [currentUser.id, partner.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const textToSend = inputText.trim();
    if (!textToSend || sending) return;

    try {
      setSending(true);
      setError(null);
      setInputText('');

      const res = await api.sendChatMessage(currentUser.id, partner.id, textToSend);
      if (res?.message) {
        setMessages(prev => [...prev, res.message]);
        scrollToBottom();
      }
    } catch (err: any) {
      console.error('Failed to send message:', err);
      setError(err?.response?.data?.error || 'Ошибка отправки сообщения');
      setInputText(textToSend); // restore on error
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const cleanPartnerUsername = (partner.username || '').replace(/^@/, '');
  const partnerTgLink = cleanPartnerUsername ? `https://t.me/${cleanPartnerUsername}` : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-4 animate-fade-in">
      <div 
        className="w-full max-w-md bg-[#121418] border-2 border-[#D4AF37]/50 rounded-3xl shadow-2xl flex flex-col h-[85vh] max-h-[700px] overflow-hidden relative"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-3.5 bg-[#181B20] border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {partner.avatar_url && !partner.avatar_url.includes('unsplash') ? (
              <img
                src={partner.avatar_url}
                alt={partner.full_name}
                className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/50 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#14161A] via-[#1F232B] to-[#2A2E39] border border-[#D4AF37]/50 flex items-center justify-center font-black text-sm text-[#F3E5AB] shrink-0">
                {partner.full_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-white truncate">
                  {partner.full_name}
                </span>
                {partner.role === 'admin' && (
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-[#D4AF37] text-black">
                    ADMIN
                  </span>
                )}
                {partner.role === 'moderator' && (
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-sky-500 text-white">
                    МОДЕР
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#D4AF37] truncate font-medium">
                {partner.niche || 'Резидент клуба'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            {partnerTgLink && (
              <a
                href={partnerTgLink}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/20 transition-colors"
                title="Перейти в Telegram диалог"
              >
                <Send className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Notice: Messages duplicated via Telegram Bot */}
        <div className="bg-[#14161A] px-3 py-1.5 border-b border-white/5 flex items-center justify-between text-[10px] text-neutral-400">
          <span className="flex items-center gap-1">
            <span>🤖</span>
            <span>Уведомления о новых сообщениях дублируются в Telegram</span>
          </span>
          <span className="text-[#D4AF37] font-semibold">Пикники Сочи</span>
        </div>

        {/* Messages Body */}
        <div className="flex-1 p-3.5 overflow-y-auto space-y-2.5 bg-black/30">
          {loading && messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-neutral-400 text-xs gap-2">
              <span className="w-6 h-6 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
              <span>Загрузка диалога...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-4 space-y-2">
              <div className="w-12 h-12 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-xl">
                🤝
              </div>
              <h4 className="text-white font-bold text-xs">
                Вы взаимно познакомились!
              </h4>
              <p className="text-neutral-400 text-[11px] max-w-xs leading-relaxed">
                Напишите первое сообщение <b>{partner.full_name}</b>, обсудите сотрудничество или договоритесь о встрече на субботнем пикнике.
              </p>
            </div>
          ) : (
            messages.map(msg => {
              const isMine = msg.sender_id === currentUser.id;
              const timeStr = msg.created_at
                ? new Date(msg.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
                : '';

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs break-words shadow-md ${
                      isMine
                        ? 'bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-medium rounded-br-xs'
                        : 'bg-[#1E222A] text-white border border-white/10 rounded-bl-xs'
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    <div
                      className={`text-[9px] text-right mt-1 font-mono ${
                        isMine ? 'text-black/60' : 'text-neutral-400'
                      }`}
                    >
                      {timeStr}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {error && (
          <div className="p-2 bg-red-950/70 border-t border-red-500/30 text-red-300 text-[11px] px-3 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Input Footer */}
        <form onSubmit={handleSendMessage} className="p-2.5 bg-[#181B20] border-t border-white/10 flex items-center gap-2 shrink-0">
          <textarea
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Напишите сообщение..."
            rows={1}
            className="flex-1 bg-black/60 text-white text-xs px-3 py-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none resize-none max-h-24"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || sending}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all shrink-0 cursor-pointer ${
              inputText.trim() && !sending
                ? 'bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/20 active:scale-95'
                : 'bg-white/5 text-neutral-500 cursor-not-allowed opacity-50'
            }`}
          >
            {sending ? (
              <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
