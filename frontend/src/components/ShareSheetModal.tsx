import React, { useState } from 'react';
import { Send, MessageCircle, Globe, Copy, Check, X, Share2, Smartphone } from 'lucide-react';
import { isTelegramLink, openTelegramUrl } from '../utils/telegramLinks';

interface Props {
  title?: string;
  text: string;
  /** Ссылка, которая приклеится к сообщению (для Telegram — url=) */
  url: string;
  onClose: () => void;
}

/**
 * Выбор канала для шеринга: Telegram, MAX, WhatsApp, VK, Системное меню (если доступно), копирование.
 * Ссылки ведут на отдельный домен pikniki-sochi.ru (реферальные).
 */
export const ShareSheetModal: React.FC<Props> = ({ title, text, url, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [maxHint, setMaxHint] = useState(false);

  const canNativeShare = typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function';

  const openLink = (href: string) => {
    // t.me: внутри Telegram — клиентом, в браузере — через tg:// (t.me в РФ недоступен)
    if (isTelegramLink(href)) {
      openTelegramUrl(href);
      return;
    }
    window.open(href, '_blank', 'noopener');
  };

  const shareTelegram = () => {
    openLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`);
  };

  const shareMax = async () => {
    // Копируем текст + ссылку, чтобы сразу можно было вставить в чат MAX,
    // и открываем системный share или web.max.ru
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setMaxHint(true);
      setTimeout(() => setMaxHint(false), 3000);
    } catch {}
    if (canNativeShare) {
      try {
        await (navigator as any).share({ title: title || 'Пикники Сочи', text, url });
        return;
      } catch {}
    }
    openLink('https://web.max.ru/');
  };

  const shareWhatsApp = () => {
    openLink(`https://api.whatsapp.com/send?text=${encodeURIComponent(`${text}\n${url}`)}`);
  };

  const shareVk = () => {
    openLink(`https://vk.com/share.php?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text.slice(0, 90))}&noparse=true`);
  };

  const shareNative = async () => {
    try {
      await (navigator as any).share({ title: title || 'Пикники Сочи', text, url });
    } catch {}
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const btn = 'w-full py-3 rounded-2xl flex items-center justify-center gap-2.5 text-xs font-black uppercase tracking-wider cursor-pointer active:scale-[0.99] transition-all';

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/90 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121418] border border-[#D4AF37]/50 shadow-2xl p-5 pb-[max(20px,env(safe-area-inset-bottom))] space-y-2.5 animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white uppercase tracking-wider">
            {title || 'Поделиться'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/5 border border-white/10 text-neutral-400 hover:text-white cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[11px] text-neutral-400 leading-relaxed line-clamp-3">{text}</p>

        <button type="button" onClick={shareTelegram} className={`${btn} bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white`}>
          <Send className="w-4 h-4 fill-white" />
          <span>Telegram</span>
        </button>

        <button type="button" onClick={shareMax} className={`${btn} bg-gradient-to-r from-[#6A3DF0] to-[#3B82F6] text-white`}>
          <Smartphone className="w-4 h-4" />
          <span>{maxHint ? 'Текст скопирован — вставьте в MAX!' : 'MAX'}</span>
        </button>

        <button type="button" onClick={shareWhatsApp} className={`${btn} bg-gradient-to-r from-[#25D366] to-[#128C7E] text-white`}>
          <MessageCircle className="w-4 h-4" />
          <span>WhatsApp</span>
        </button>

        <button type="button" onClick={shareVk} className={`${btn} bg-gradient-to-r from-[#0077FF] to-[#0047A8] text-white`}>
          <Globe className="w-4 h-4" />
          <span>ВКонтакте</span>
        </button>

        {canNativeShare && (
          <button type="button" onClick={shareNative} className={`${btn} bg-white/10 border border-white/15 text-white hover:bg-white/15`}>
            <Share2 className="w-4 h-4 text-[#D4AF37]" />
            <span>Другие приложения</span>
          </button>
        )}

        <button
          type="button"
          onClick={copyLink}
          className={`${btn} bg-[#181B20] border border-[#D4AF37]/40 text-[#F3E5AB]`}
        >
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Скопировано!' : 'Скопировать текст и ссылку'}</span>
        </button>
      </div>
    </div>
  );
};

export default ShareSheetModal;
