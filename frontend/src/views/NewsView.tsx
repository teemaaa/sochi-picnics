import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Sparkles, RefreshCw, ExternalLink, CalendarDays } from 'lucide-react';

interface NewsPost {
  id: number;
  title?: string;
  content: string;
  photo_url?: string;
  event_date?: string;
  telegram_link?: string;
  created_at: string;
}

export const NewsView: React.FC = () => {
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await api.getAfishaPosts('news');
      setPosts(res && res.posts ? res.posts : []);
    } catch (err) {
      console.error('Failed to load news:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="p-4 space-y-5 pb-28 animate-fade-in">
      {/* Hero Header */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/40 shadow-2xl bg-gradient-to-br from-[#181B20] via-[#14161A] to-[#0D0F12] p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-lg shadow-[#D4AF37]/25 shrink-0">
            <Sparkles className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div className="flex-1">
            <h1 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
              Новости клуба
            </h1>
            <p className="text-xs text-[#D4AF37] font-semibold">
              Анонсы, розыгрыши и жизни Пикников Сочи
            </p>
          </div>
          <button
            type="button"
            onClick={() => load(true)}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-neutral-400 hover:text-white cursor-pointer shrink-0"
            title="Обновить"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#D4AF37]' : ''}`} />
          </button>
        </div>
      </div>

      {loading && (
        <div className="py-10 text-center text-xs text-neutral-500">Загрузка новостей…</div>
      )}

      {!loading && posts.length === 0 && (
        <div className="p-6 text-center rounded-2xl bg-[#181B20]/40 border border-dashed border-white/10 text-neutral-400 text-xs">
          Новостей пока нет. Администратор может добавить их в разделе «Пикники» → «Афиша и новости».
        </div>
      )}

      {!loading && posts.length > 0 && (
        <div className="space-y-3">
          {posts.map(post => (
            <div
              key={post.id}
              className="p-4 rounded-2xl bg-[#181B20] border border-[#D4AF37]/25 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-bold text-white leading-snug">
                  {post.title || 'Новость'}
                </h3>
                <span className="text-[10px] text-neutral-500 shrink-0 pt-0.5 flex items-center gap-1">
                  <CalendarDays className="w-3 h-3" />
                  {post.created_at ? new Date(post.created_at).toLocaleDateString('ru-RU') : ''}
                </span>
              </div>

              {post.photo_url ? (
                <img
                  src={post.photo_url}
                  alt={post.title || ''}
                  className="w-full max-h-72 object-cover rounded-xl border border-white/10"
                />
              ) : null}

              {post.content ? (
                <p className="text-[11px] text-neutral-300 leading-relaxed whitespace-pre-wrap">{post.content}</p>
              ) : null}

              {post.telegram_link ? (
                <a
                  href={post.telegram_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D4AF37] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Читать в Telegram</span>
                </a>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
