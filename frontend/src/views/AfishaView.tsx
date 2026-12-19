import React, { useState, useEffect } from 'react';
import { User, PicnicEvent } from '../types';
import { api } from '../services/api';
import { NewsView } from './NewsView';
import ShareSheetModal from '../components/ShareSheetModal';
import {
  Calendar, MapPin, Clock, Users, Flame, Share2,
  ChevronRight, Ticket, Newspaper
} from 'lucide-react';

interface Props {
  user: User;
  onSelectEvent: (eventId: number, dateStr: string) => void;
}

interface AfishaPost {
  id: number;
  telegram_message_id?: number;
  chat_id?: string;
  thread_id?: number;
  title?: string;
  content: string;
  photo_url?: string;
  event_date?: string;
  price?: string;
  location?: string;
  author_name?: string;
  telegram_link?: string;
  created_at: string;
}

export const AfishaView: React.FC<Props> = ({ user, onSelectEvent }) => {
  const [events, setEvents] = useState<PicnicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedDate, setCopiedDate] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'picnics' | 'news'>('picnics');
  const [shareData, setShareData] = useState<{ title: string; text: string; url: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    api.getUpcomingEvents(user.id)
      .then(res => {
        if (isMounted && res.events) {
          // Upcoming first (nearest date on top), past events below (most recent first)
          const today = new Date().toLocaleDateString('sv-SE');
          const sorted = [...res.events].sort((a: any, b: any) => {
            const pa = a.date < today ? 1 : 0;
            const pb = b.date < today ? 1 : 0;
            if (pa !== pb) return pa - pb;
            return pa === 0
              ? String(a.date).localeCompare(String(b.date))
              : String(b.date).localeCompare(String(a.date));
          });
          setEvents(sorted);
        }
      })
      .catch(err => console.error('Failed to load afisha events:', err))
      .finally(() => {
        if (isMounted) setLoading(false);
      });


    return () => {
      isMounted = false;
    };
  }, [user.id]);

  const formatDateDetails = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const months = [
        'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
        'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
      ];
      const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
      return {
        dayNum: d.getDate(),
        month: months[d.getMonth()],
        dayOfWeek: days[d.getDay()],
        full: `${d.getDate()} ${months[d.getMonth()]}, ${days[d.getDay()]}`
      };
    } catch {
      return { dayNum: '', month: '', dayOfWeek: '', full: dateStr };
    }
  };

  const handleShareAfisha = (ev: PicnicEvent) => {
    api.recordShare(user.id);
    const dt = formatDateDetails(ev.date);
    const refUrl = `https://pikniki-sochi.ru/?ref=${user.id}`;
    const text = `🔥 Афиша Пикников Сочи: ${ev.title}\n📅 Дата: ${dt.full}\n⏰ Время: 12:00 - 17:00\n📍 Локация: Хоста\n💰 Стоимость: 990 ₽\n\nПрисоединяйтесь:`;
    setShareData({
      title: `Поделиться датой ${dt.dayNum} ${dt.month}`,
      text,
      url: refUrl
    });
  };

  // Local date (YYYY-MM-DD), not UTC — same rule as the picnic page
  const todayStr = new Date().toLocaleDateString('sv-SE');

  return (
    <div className="p-4 space-y-5 pb-28 animate-fade-in">
      {/* Sub-tabs: Пикники | Новости */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('picnics')}
          className={`flex-1 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'picnics'
              ? 'bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/25'
              : 'bg-[#181B20] border border-white/10 text-neutral-400'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Пикники</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('news')}
          className={`flex-1 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'news'
              ? 'bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/25'
              : 'bg-[#181B20] border border-white/10 text-neutral-400'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span>Новости</span>
        </button>
      </div>

      {activeTab === 'news' && <NewsView />}

      {activeTab === 'picnics' && (
      <>
      {/* Hero Header */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/40 shadow-2xl bg-gradient-to-br from-[#181B20] via-[#14161A] to-[#0D0F12] p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-lg shadow-[#D4AF37]/25 shrink-0">
            <Calendar className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
              Афиша Сочи
            </h1>
            <p className="text-xs text-[#D4AF37] font-semibold">
              Календарь пикников клуба
            </p>
          </div>
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          Все ближайшие пикники в одном календаре — выбирай субботу и забирай место. Новости клуба смотри в отдельном разделе.
        </p>

      </div>

      {/* Tab 1: Picnic Events */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#D4AF37]" />
              <span>Ближайшие даты пикников ({events.length})</span>
            </h2>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : events.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[#14161A] border border-white/5 text-xs text-neutral-400">
              Список событий обновляется...
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((ev) => {
                const dt = formatDateDetails(ev.date);
                const isPast = ev.date < todayStr;

                return (
                  <div
                    key={ev.id}
                    className={`rounded-2xl border p-4 transition-all relative overflow-hidden ${
                      isPast
                        ? 'bg-[#14161A]/60 border-white/5 opacity-60'
                        : 'bg-gradient-to-br from-[#181B20] to-[#131519] border-white/10 hover:border-[#D4AF37]/40 shadow-lg'
                    }`}
                  >
                    {/* Top Badges */}
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/35 text-[9px] font-bold uppercase tracking-wider">
                          Субботний выезд
                        </span>

                        {isPast && (
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-neutral-400 text-[9px] font-bold uppercase">
                            Мероприятие завершено
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] font-black text-[#D4AF37]">
                        {ev.price_rub || 990} ₽ <span className="text-[9px] text-neutral-400 font-normal">или 1 000 бонусов</span>
                      </div>
                    </div>

                    {/* Date Title */}
                    <div className="space-y-0.5 mb-2.5">
                      <div className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                        <span className="text-[#F3E5AB]">
                          {dt.dayNum} {dt.month}
                        </span>
                        <span className="text-xs font-bold text-neutral-400">
                          ({dt.dayOfWeek})
                        </span>
                      </div>
                      <div className="text-xs font-bold text-neutral-200">
                        {ev.title}
                      </div>
                    </div>

                    {/* Location & Time */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-neutral-300 mb-3 bg-black/30 p-2.5 rounded-xl border border-white/5">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                        <span>{ev.time || '12:00 - 17:00'} (5 часов)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                        <span className="truncate">{ev.location || 'Хоста, СНТ Рассвет, д. 8А'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:col-span-2">
                        <Users className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                        <span>Участники: <b>{ev.confirmed_count || 0}</b> подтверждено из <b>{ev.capacity || 40}</b> мест</span>
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-neutral-400 leading-relaxed mb-3">
                      {ev.description}
                    </p>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 pt-1 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev.id, ev.date)}
                        className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md active:scale-[0.98] ${
                          isPast
                            ? 'bg-white/10 text-neutral-400 hover:bg-white/15'
                            : 'bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black shadow-[#D4AF37]/20 hover:brightness-105'
                        }`}
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>{isPast ? 'Посмотреть участников' : 'Забронировать место'}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShareAfisha(ev)}
                        className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-[#F3E5AB] text-xs font-bold flex items-center justify-center gap-1 border border-white/10 transition-all cursor-pointer shrink-0 active:scale-95"
                        title="Поделиться этой датой"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span className="hidden xs:inline">
                          {copiedDate === ev.date ? 'Отправлено!' : 'Поделиться'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </>
      )}

      {shareData && (
        <ShareSheetModal
          title={shareData.title}
          text={shareData.text}
          url={shareData.url}
          onClose={() => setShareData(null)}
        />
      )}
    </div>
  );
};
