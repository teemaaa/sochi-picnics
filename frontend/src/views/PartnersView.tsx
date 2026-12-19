import React, { useState, useRef, useEffect } from 'react';
import { openTelegramUrl } from '../utils/telegramLinks';
import { api } from '../services/api';
import type { User } from '../types';
import { QrCodeView } from '../components/QrCodeView';
import {
  Handshake, FileText, Download, ExternalLink, Send,
  Sparkles, Building, Trophy, Users, Flame, Play, Video, Maximize2, X
} from 'lucide-react';

interface PresentationItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  isMain?: boolean;
  size: string;
  fileUrl: string;
  videoUrl?: string;
  videoTitle: string;
  ctaText: string;
  ctaMessage: string;
  icon: any;
}

interface Props {
  user: User;
}

export const PartnersView: React.FC<Props> = ({ user }) => {
  const [fullscreenVideo, setFullscreenVideo] = useState<{ url: string; title: string } | null>(null);

  // Партнёрские сертификаты
  const [myPartners, setMyPartners] = useState<any[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(true);
  const [showApply, setShowApply] = useState(false);
  const [applyName, setApplyName] = useState(user.full_name || '');
  const [applyDirection, setApplyDirection] = useState('');
  const [applyContact, setApplyContact] = useState(user.contact || (user.username ? `@${user.username}` : ''));
  const [applySending, setApplySending] = useState(false);
  const [applyMsg, setApplyMsg] = useState<string | null>(null);
  const [qrPartner, setQrPartner] = useState<any | null>(null);

  const loadMyPartners = () => {
    setPartnersLoading(true);
    api.getMyPartners(user.id)
      .then(r => setMyPartners(r.partners || []))
      .catch(err => console.error('Failed to load my partners:', err))
      .finally(() => setPartnersLoading(false));
  };

  useEffect(() => { loadMyPartners(); }, [user.id]);

  const handleApply = async () => {
    if (applyName.trim().length < 2) { setApplyMsg('Укажите название / имя партнёра'); return; }
    setApplySending(true);
    setApplyMsg(null);
    try {
      const res = await api.applyPartner({
        userId: user.id,
        name: applyName.trim(),
        direction: applyDirection.trim(),
        contact: applyContact.trim()
      });
      setApplyMsg(res.message || 'Заявка отправлена — админ подтвердит её и выдаст QR.');
      setShowApply(false);
      loadMyPartners();
    } catch (err: any) {
      setApplyMsg(err?.message || 'Не удалось отправить заявку');
    } finally {
      setApplySending(false);
    }
  };

  const presentations: PresentationItem[] = [
    {
      id: 'pikniki-rossii',
      title: 'Пикники России',
      subtitle: 'Масштабирование банного нетворкинга и клубных выездов по всей России',
      badge: 'ГЛАВНАЯ',
      isMain: true,
      size: '1.4МБ',
      fileUrl: '/presentations/pikniki-rossii-presentation.pdf',
      videoUrl: '/videos/pikniki-rossii.mp4',
      videoTitle: 'Видео «Пикники России»',
      ctaText: 'СВЯЗАТЬСЯ ПО ПАРТНЁРСТВУ',
      ctaMessage: 'Здравствуйте! Хочу стать партнёром проекта «Пикники России» в своём городе / открыть филиал.',
      icon: Flame
    },
    {
      id: 'bog-distsipliny',
      title: 'Игра «Марафон Бог Дисциплины»',
      subtitle: 'RPG-система дисциплины, привычек и командного роста резидентов',
      badge: 'RPG ИГРА',
      size: '1.2МБ',
      fileUrl: '/presentations/bog-distsipliny-game.pdf',
      videoUrl: '/videos/bog-distsipliny.mp4',
      videoTitle: 'Геймплей и видео игры «Марафон Бог Дисциплины»',
      ctaText: 'СВЯЗАТЬСЯ ПО ПАРТНЁРСТВУ',
      ctaMessage: 'Здравствуйте! Интересует партнерство и участие в игре «Марафон Бог Дисциплины».',
      icon: Sparkles
    },
    {
      id: 'klub-liderov-sochi',
      title: 'Клуб Лидеров общественного мнения Сочи',
      subtitle: 'Региональное сообщество инфлюенсеров, лидеров мнений и медиа-персон Сочи',
      badge: 'СОЧИ МЕДИА',
      size: '1.2МБ',
      fileUrl: '/presentations/klub-liderov-sochi.pdf',
      videoUrl: '/videos/klub-liderov-sochi.mp4',
      videoTitle: 'Видео о Клубе лидеров мнений Сочи',
      ctaText: 'СВЯЗАТЬСЯ ПО ПАРТНЁРСТВУ',
      ctaMessage: 'Здравствуйте! Интересует сотрудничество с Клубом лидеров общественного мнения Сочи.',
      icon: Users
    },
    {
      id: 'top-100-liderov',
      title: 'Клуб ТОП 100 Лидеров России по Дисциплине',
      subtitle: 'Закрытое сообщество лидеров дисциплины, спорта и результативности',
      badge: 'ТОП 100',
      size: '1.0МБ',
      fileUrl: '/presentations/top-100-liderov-distsipliny.pdf',
      videoUrl: '/videos/top-100-liderov.mp4',
      videoTitle: 'Видео о клубе «ТОП 100 Лидеров России по Дисциплине»',
      ctaText: 'СВЯЗАТЬСЯ ПО ПАРТНЁРСТВУ',
      ctaMessage: 'Здравствуйте! Интересует партнерство и участие в Клубе ТОП 100 Лидеров России по Дисциплине.',
      icon: Trophy
    },
    {
      id: 'sodruzhestvo-ekspertov',
      title: 'Бизнес сообщество «Содружество экспертов и предпринимателей»',
      subtitle: 'Объединение ведущих предпринимателей, спикеров и экспертов страны',
      badge: 'ПРЕДПРИНИМАТЕЛИ',
      size: '1.1МБ',
      fileUrl: '/presentations/sodruzhestvo-ekspertov.pdf',
      videoUrl: '/videos/sodruzhestvo-ekspertov.mp4',
      videoTitle: 'Видео «Содружество Экспертов и Предпринимателей»',
      ctaText: 'СВЯЗАТЬСЯ ПО ПАРТНЁРСТВУ',
      ctaMessage: 'Здравствуйте! Интересует сотрудничество в рамках Содружества Экспертов и Предпринимателей России.',
      icon: Building
    }
  ];

  const handleOpenTgPartner = () => {
    const text = encodeURIComponent('Здравствуйте! Интересует сотрудничество и партнерство в проекте «Пикники».');
    const tgUrl = `https://t.me/Olegkabakov?text=${text}`;
    openTelegramUrl(tgUrl);
  };

  const handleJoinProject = (item: PresentationItem) => {
    const text = encodeURIComponent(item.ctaMessage);
    const tgUrl = `https://t.me/Olegkabakov?text=${text}`;
    openTelegramUrl(tgUrl);
  };

  const handleToggleFullscreen = (videoEl: HTMLVideoElement | null, item: PresentationItem) => {
    if (!videoEl) {
      setFullscreenVideo({ url: item.videoUrl!, title: item.videoTitle });
      return;
    }

    try {
      if (videoEl.requestFullscreen) {
        videoEl.requestFullscreen().catch(() => {
          setFullscreenVideo({ url: item.videoUrl!, title: item.videoTitle });
        });
      } else if ((videoEl as any).webkitEnterFullscreen) {
        (videoEl as any).webkitEnterFullscreen();
      } else if ((videoEl as any).webkitRequestFullscreen) {
        (videoEl as any).webkitRequestFullscreen();
      } else {
        setFullscreenVideo({ url: item.videoUrl!, title: item.videoTitle });
      }
    } catch {
      setFullscreenVideo({ url: item.videoUrl!, title: item.videoTitle });
    }
  };

  return (
    <div className="p-4 space-y-5 pb-28 animate-fade-in">
      {/* Hero Welcome Card */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/40 shadow-2xl bg-gradient-to-br from-[#181B20] via-[#14161A] to-[#0D0F12] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-lg shadow-[#D4AF37]/25">
              <Handshake className="w-5 h-5 fill-black" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white uppercase tracking-wider">
                ФРАНШИЗА И ИНВЕСТИЦИИ
              </h1>
              <span className="text-[10px] text-[#D4AF37] font-semibold tracking-wider">
                МАСШТАБИРОВАНИЕ И СОТРУДНИЧЕСТВО
              </span>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
            {presentations.length} ПРОЕКТОВ
          </span>
        </div>

        {/* Message from Founder */}
        <div className="p-4 rounded-2xl bg-black/50 border border-white/5 space-y-2">
          <p className="text-xs text-white font-medium leading-relaxed">
            Здравствуйте!<br />
            Мы рады видеть вас в нашем клубе.
          </p>
          <p className="text-xs text-neutral-300 leading-relaxed">
            Хотите стать нашим <b>франчайзи</b>, <b>партнёром</b> — напишите нам.
          </p>
        </div>

        {/* CTA Buttons */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleOpenTgPartner}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/25 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Send className="w-4 h-4 fill-black" />
            <span>НАПИШИТЕ</span>
          </button>

        </div>

        {/* Видео о франшизе */}
        <div className="overflow-hidden">
          <video
            src="/videos/franshiza.mp4"
            poster="/videos/franshiza-poster.jpg"
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[440px] object-contain"
          />
        </div>
      </div>

      {/* Presentations & Videos Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#D4AF37]" />
            <span>Презентации и проекты клуба</span>
          </h2>
          <span className="text-[10px] text-neutral-500">PDF + Видео</span>
        </div>

        <div className="space-y-4">
          {presentations.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all space-y-3.5 ${
                  item.isMain
                    ? 'bg-gradient-to-br from-[#1C1F26] to-[#14161A] border-[#D4AF37]/60 shadow-xl shadow-[#D4AF37]/10'
                    : 'bg-[#14161A] border-white/10 hover:border-white/20'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                      item.isMain
                        ? 'bg-[#D4AF37] text-black font-black'
                        : 'bg-white/5 text-[#D4AF37] border border-white/10'
                    }`}>
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono text-neutral-400">#{idx + 1}</span>
                        <h3 className="text-xs sm:text-sm font-bold text-white leading-tight">
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-1 leading-snug">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded text-[9px] font-black shrink-0 ${
                    item.isMain
                      ? 'bg-[#D4AF37] text-black'
                      : 'bg-white/10 text-neutral-300'
                  }`}>
                    {item.badge}
                  </span>
                </div>

                {/* PDF Files Controls */}
                <div className="flex items-center justify-between pt-2 border-t border-white/5 gap-2">
                  <span className="text-[10px] text-neutral-500 font-mono">
                    PDF • {item.size}
                  </span>

                  <div className="flex items-center gap-2">
                    <a
                      href={item.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white flex items-center gap-1 transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                      <span>Открыть PDF</span>
                    </a>

                    <a
                      href={item.fileUrl}
                      download
                      className="px-3 py-1.5 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-xs font-bold text-[#F3E5AB] flex items-center gap-1 border border-[#D4AF37]/40 transition-all"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Скачать</span>
                    </a>
                  </div>
                </div>

                {/* Video Area (Task 133‼️) */}
                <div className="space-y-2 pt-1">
                  {item.videoUrl ? (
                    <div className="rounded-xl overflow-hidden border border-[#D4AF37]/35 bg-black aspect-video relative shadow-inner group">
                      <video
                        id={`video-${item.id}`}
                        src={item.videoUrl}
                        poster={item.videoUrl.replace(/\.mp4$/, '-poster.jpg')}
                        controls
                        playsInline
                        webkit-playsinline="true"
                        x-webkit-airplay="allow"
                        controlsList="nodownload"
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const el = document.getElementById(`video-${item.id}`) as HTMLVideoElement;
                          handleToggleFullscreen(el, item);
                        }}
                        className="absolute top-2 right-2 py-1 px-2 rounded-lg bg-black/75 hover:bg-black/95 text-[#F3E5AB] border border-[#D4AF37]/50 backdrop-blur-md transition-all cursor-pointer shadow-lg flex items-center gap-1.5 text-[10px] font-bold z-10 hover:scale-105 active:scale-95"
                        title="Открыть на весь экран"
                      >
                        <Maximize2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>На весь экран</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-black/60 border border-dashed border-[#D4AF37]/35 flex items-center justify-between gap-3 shadow-inner">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                          <Play className="w-4 h-4 fill-[#D4AF37]" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {item.videoTitle}
                          </div>
                          <div className="text-[10px] text-neutral-400 flex items-center gap-1">
                            <Video className="w-3 h-3 text-[#D4AF37]" />
                            <span>Видео-презентация</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-[#F3E5AB] bg-[#D4AF37]/15 px-2 py-0.5 rounded-lg border border-[#D4AF37]/25 shrink-0">
                        Скоро
                      </span>
                    </div>
                  )}

                  {/* Distinct CTA Button Under Video (Task 133‼️) */}
                  <button
                    type="button"
                    onClick={() => handleJoinProject(item)}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 fill-black" />
                    <span>{item.ctaText}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Fallback In-App Fullscreen Modal Player (Task: Fullscreen on Mac & Telegram WebApp) */}
      {fullscreenVideo && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col justify-center items-center p-3 sm:p-6 animate-fade-in">
          <div className="w-full max-w-4xl flex items-center justify-between pb-3 text-white">
            <span className="text-xs sm:text-sm font-bold text-[#F3E5AB] truncate">
              {fullscreenVideo.title}
            </span>
            <button
              type="button"
              onClick={() => setFullscreenVideo(null)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Закрыть</span>
            </button>
          </div>
          <div className="w-full max-w-4xl rounded-2xl overflow-hidden bg-black border border-[#D4AF37]/40 shadow-2xl relative aspect-video max-h-[80vh]">
            <video
              src={fullscreenVideo.url}
              poster={fullscreenVideo.url.replace(/\.mp4$/, '-poster.jpg')}
              controls
              autoPlay
              playsInline
              webkit-playsinline="true"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
