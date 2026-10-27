import React, { useState } from 'react';
import { Handshake, FileText, Download, ExternalLink, Send, Check, Copy, Sparkles, Building, Trophy, Users, Flame } from 'lucide-react';

interface PresentationItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  isMain?: boolean;
  size: string;
  fileUrl: string;
  icon: any;
}

export const PartnersView: React.FC = () => {
  const [copiedContact, setCopiedContact] = useState(false);

  const presentations: PresentationItem[] = [
    {
      id: 'pikniki-rossii',
      title: 'Пикники России — Презентация проекта',
      subtitle: 'Масштабирование банного нетворкинга и клубных выездов по всей России',
      badge: 'ГЛАВНАЯ',
      isMain: true,
      size: '1.4 МБ',
      fileUrl: '/presentations/pikniki-rossii-presentation.pdf',
      icon: Flame
    },
    {
      id: 'sodruzhestvo-ekspertov',
      title: 'Содружество Экспертов и Предпринимателей России',
      subtitle: 'Объединение ведущих предпринимателей, спикеров и экспертов страны',
      badge: 'ПРЕДПРИНИМАТЕЛИ',
      size: '1.1 МБ',
      fileUrl: '/presentations/sodruzhestvo-ekspertov.pdf',
      icon: Building
    },
    {
      id: 'top-100-liderov',
      title: 'Клуб ТОП 100 Лидеров России по Дисциплине',
      subtitle: 'Закрытое сообщество лидеров дисциплины, спорта и результативности',
      badge: 'ТОП 100',
      size: '1.0 МБ',
      fileUrl: '/presentations/top-100-liderov-distsipliny.pdf',
      icon: Trophy
    },
    {
      id: 'klub-liderov-sochi',
      title: 'Клуб лидеров общественного мнения Сочи',
      subtitle: 'Региональное сообщество инфлюенсеров, лидеров мнений и медиа-персон Сочи',
      badge: 'СОЧИ МЕДИА',
      size: '1.2 МБ',
      fileUrl: '/presentations/klub-liderov-sochi.pdf',
      icon: Users
    },
    {
      id: 'bog-distsipliny',
      title: 'Презентация игры «Бог Дисциплины»',
      subtitle: 'RPG-система дисциплины, привычек и командного роста резидентов',
      badge: 'RPG ИГРА',
      size: '1.2 МБ',
      fileUrl: '/presentations/bog-distsipliny-game.pdf',
      icon: Sparkles
    }
  ];

  const handleCopyContact = () => {
    navigator.clipboard.writeText('@Olegkabakov');
    setCopiedContact(true);
    setTimeout(() => setCopiedContact(false), 2500);
  };

  const handleOpenTgPartner = () => {
    const text = encodeURIComponent('Здравствуйте! Интересует сотрудничество и партнерство в проекте «Пикники».');
    const tgUrl = `https://t.me/Olegkabakov?text=${text}`;
    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(tgUrl);
    } else {
      window.open(tgUrl, '_blank');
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
                ПАРТНЁРАМ И ИНВЕСТОРАМ
              </h1>
              <span className="text-[10px] text-[#D4AF37] font-semibold tracking-wider">
                МАСШТАБИРОВАНИЕ И СОТРУДНИЧЕСТВО
              </span>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
            4 ПРОЕКТА
          </span>
        </div>

        {/* Message from Founder */}
        <div className="p-4 rounded-2xl bg-black/50 border border-white/5 space-y-2">
          <p className="text-xs text-white font-medium leading-relaxed">
            Здравствуйте! Мы рады видеть вас в нашем клубе.
          </p>
          <p className="text-xs text-neutral-300 leading-relaxed">
            Если вам интересно сотрудничество, как <b>партнёр</b>, <b>инвестор</b> или у вас есть другие предложения по масштабированию и совместным проектам — нажмите кнопку ниже, и мы свяжемся с вами!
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
            <span>СВЯЗАТЬСЯ ПО ПАРТНЁРСТВУ</span>
          </button>

          <button
            type="button"
            onClick={handleCopyContact}
            className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-neutral-300 flex items-center justify-center gap-1.5 border border-white/10 transition-colors cursor-pointer"
          >
            {copiedContact ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#D4AF37]" />}
            <span>{copiedContact ? 'Контакт @Olegkabakov скопирован!' : 'Олег Кабаков (@Olegkabakov)'}</span>
          </button>
        </div>
      </div>

      {/* Presentations Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#D4AF37]" />
            <span>Презентации проектов клуба</span>
          </h2>
          <span className="text-[10px] text-neutral-500">PDF документы</span>
        </div>

        <div className="space-y-3">
          {presentations.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all space-y-3 ${
                  item.isMain
                    ? 'bg-gradient-to-br from-[#1C1F26] to-[#14161A] border-[#D4AF37]/60 shadow-xl shadow-[#D4AF37]/10'
                    : 'bg-[#14161A] border-white/10 hover:border-white/20'
                }`}
              >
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
                      <span>Открыть</span>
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
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
