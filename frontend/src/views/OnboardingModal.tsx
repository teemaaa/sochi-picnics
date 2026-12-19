import React, { useState, useRef, useEffect } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { Sparkles, AlertCircle, CheckCircle, UserCheck, Camera, User as UserIcon, Gift, X } from 'lucide-react';

interface Props {
  user: User;
  onCompleted: (updatedUser: User) => void;
  onDismiss?: () => void;
}

export const OnboardingModal: React.FC<Props> = ({ user, onCompleted, onDismiss }) => {
  const isNew = !user.onboarding_completed || !user.requests?.trim() || !user.offers?.trim();
  const cleanNiche = (user.niche && user.niche !== 'Резидент клуба' && user.niche !== 'Резидент' && user.niche !== 'Гость Клуба') ? user.niche : '';
  const [firstName, setFirstName] = useState(user.first_name || user.full_name?.split(' ')[0] || '');
  const [lastName, setLastName] = useState(user.last_name || user.full_name?.split(' ').slice(1).join(' ') || '');
  const [niche, setNiche] = useState(isNew ? '' : cleanNiche);
  const [requests, setRequests] = useState(isNew ? '' : (user.requests || ''));
  const [offers, setOffers] = useState(isNew ? '' : (user.offers || ''));
  const [contact, setContact] = useState(user.contact || (user.username ? `@${user.username}` : ''));
  const [carStatus, setCarStatus] = useState<'driver' | 'passenger' | 'none'>(
    user.car_status || (user.has_car ? 'driver' : 'none')
  );
  const [carDetails, setCarDetails] = useState(user.car_details || '');
  const [readyForPodcast, setReadyForPodcast] = useState<boolean>(Boolean(user.ready_for_podcast));
  const [readyToGrill, setReadyToGrill] = useState<boolean>(Boolean(user.ready_to_grill));
  const [readyToHost, setReadyToHost] = useState<boolean>(Boolean(user.ready_to_host));
  const [canOrganize, setCanOrganize] = useState<boolean>(Boolean(user.can_organize));
  const [ambassador, setAmbassador] = useState<boolean>(Boolean(user.ready_to_ambassador));
  const [openToNetworking, setOpenToNetworking] = useState<boolean>(user.open_to_networking !== false && user.open_to_networking !== 0);
  const [isBlogger, setIsBlogger] = useState<boolean>(Boolean(user.is_blogger));
  // Аватарка: обязательна, если у пользователя её нет (актуально для регистрации по номеру)
  const [avatarBase64, setAvatarBase64] = useState<string | null>(null);
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const hasAvatar = Boolean(user.avatar_url && user.avatar_url.trim() !== '' && !user.avatar_url.includes('placeholder'));
  const avatarRequired = !hasAvatar;

  // Сертификат от партнёра (пришли по QR-ссылке ?partner=...)
  const [partnerToken] = useState<string | null>(() => {
    try { return sessionStorage.getItem('picnics_partner_token') || localStorage.getItem('picnics_partner_token'); } catch { return null; }
  });
  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [partnerResult, setPartnerResult] = useState<{ ok: boolean; partnerName?: string; eventLabel?: string } | null>(null);
  useEffect(() => {
    if (!partnerToken) return;
    api.lookupPartner(partnerToken).then(r => setPartnerName(r.partner.name)).catch(() => {});
  }, [partnerToken]);

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Аватарка: выберите файл изображения (JPG, PNG)');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('Аватарка: размер фото не должен превышать 15 МБ');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAvatarBase64(String(reader.result || ''));
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const NICHE_CHIPS = ['IT', 'Маркетинг', 'Инвестиции', 'Недвижимость', 'Селлер / E-com', 'Строительство', 'Услуги / Эксперт'];

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Strict validation helper (min 2 chars for niche: IT, AI, PR, etc.)
  const firstNameLetters = (firstName.trim().match(/[А-Яа-яA-Za-zЁё]/g) || []).length;
  const firstNameDigits = (firstName.trim().match(/[0-9]/g) || []).length;
  const isFirstNameValid = firstName.trim().length >= 2 && firstNameLetters >= 2 && firstNameDigits <= firstNameLetters;
  const isLastNameValid = lastName.trim().length >= 2;
  const isNicheValid = niche.trim().length >= 2;
  const isRequestsValid = requests.trim().length >= 5;
  const isOffersValid = offers.trim().length >= 5;
  const isContactValid = contact.trim().length >= 3;

  const isFormValid =
    isFirstNameValid &&
    isLastNameValid &&
    isNicheValid &&
    isRequestsValid &&
    isOffersValid &&
    isContactValid;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!niche.trim()) {
      setError('Укажите сферу деятельности (например: IT, Маркетинг)');
      return;
    }
    if (!isFormValid) {
      setError('Пожалуйста, заполните все обязательные поля анкеты (Ниша от 2 симв.)');
      return;
    }

    if (isFormValid && avatarRequired && !avatarBase64) {
      setError('Пожалуйста, загрузите фото профиля — в клубе нетворкинга пустые профили не допускаются');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      // Сначала грузим аватарку (обязательна для зарегистрированных по номеру)
      if (avatarBase64) {
        await api.uploadAvatar(user.id, avatarBase64);
      }
      const res = await api.completeOnboarding({
        userId: user.id,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        niche: niche.trim(),
        requests: requests.trim(),
        offers: offers.trim(),
        contact: contact.trim(),
        has_car: carStatus === 'driver',
        car_status: carStatus,
        car_details: carDetails.trim(),
        ready_for_podcast: readyForPodcast,
        ready_to_grill: readyToGrill,
        ready_to_host: readyToHost,
        can_organize: canOrganize,
        ready_to_ambassador: ambassador,
        open_to_networking: openToNetworking,
        is_blogger: isBlogger,
        partnerToken: partnerToken || undefined
      });

      if (res.success && res.user) {
        if (res.partner?.ok) {
          setPartnerResult({ ok: true, partnerName: res.partner.partnerName, eventLabel: res.partner.eventLabel });
          try { sessionStorage.removeItem('picnics_partner_token'); localStorage.removeItem('picnics_partner_token'); } catch {}
        } else if (res.partner && !res.partner.ok) {
          try { sessionStorage.removeItem('picnics_partner_token'); localStorage.removeItem('picnics_partner_token'); } catch {}
        }
        onCompleted(res.user);
      }    } catch (err: any) {
      console.error(err);
      setError(err?.response?.data?.error || 'Ошибка сохранения анкеты. Попробуйте еще раз.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl p-6 shadow-2xl relative my-auto animate-fade-in">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Закрыть анкету"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-neutral-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black shadow-lg shadow-[#D4AF37]/20">
            <UserCheck className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white tracking-wide">
            Анкета резидента клуба
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            «Пикники Сочи» — закрытое сообщество. Заполните все поля, чтобы получить доступ к событиям и базе участников.
          </p>
        </div>

        {partnerToken && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2">
            <Gift className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>
              Вы пришли по приглашению партнёра{partnerName ? ` «${partnerName}»` : ''}. После заполнения анкеты вам автоматически начислят <b>бесплатное посещение</b> ближайшего пикника.
            </span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-950/60 border border-red-500/50 rounded-xl flex items-center gap-2 text-red-200 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 0. Аватарка — обязательна, если её нет (например, регистрация по номеру) */}
          {(avatarRequired || avatarBase64) && (
            <div className="p-3.5 rounded-xl bg-[#181B20] border border-[#D4AF37]/40 space-y-2.5">
              <label className="block text-[11px] font-semibold text-neutral-200">
                Фото профиля <span className="text-[#D4AF37]">*</span>
              </label>
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-full border-2 border-dashed border-[#D4AF37]/60 p-0.5 flex items-center justify-center bg-black/40 overflow-hidden shrink-0">
                  {avatarBase64 ? (
                    <img src={avatarBase64} alt="avatar" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <UserIcon className="w-7 h-7 text-neutral-500" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="flex-1 py-2.5 rounded-xl border border-dashed border-[#D4AF37]/60 hover:border-[#D4AF37] bg-[#D4AF37]/10 text-xs text-[#F3E5AB] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{avatarBase64 ? 'Выбрать другое фото' : 'Загрузить фото'}</span>
                </button>
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarFileChange}
                />
              </div>
              <p className="text-[10px] text-neutral-500 leading-snug">
                В клубе нетворкинга пустые профили не допускаются — другие резиденты должны видеть ваше лицо.
              </p>
            </div>
          )}

          {/* 1 & 2. Имя и Фамилия */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Имя <span className="text-[#D4AF37]">*</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder="Иван"
                className={`w-full bg-[#181B20] text-sm text-white placeholder:text-neutral-500 px-3 py-2.5 rounded-xl border transition-colors focus:outline-none ${
                  firstName && !isFirstNameValid
                    ? 'border-red-500/70 focus:border-red-500'
                    : 'border-white/10 focus:border-[#D4AF37]'
                }`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Фамилия <span className="text-[#D4AF37]">*</span>
              </label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                placeholder="Иванов"
                className={`w-full bg-[#181B20] text-sm text-white placeholder:text-neutral-500 px-3 py-2.5 rounded-xl border transition-colors focus:outline-none ${
                  lastName && !isLastNameValid
                    ? 'border-red-500/70 focus:border-red-500'
                    : 'border-white/10 focus:border-[#D4AF37]'
                }`}
              />
            </div>
          </div>

          {/* 3. Сфера деятельности / Ниша */}
          <div>
            <label className="block text-[11px] font-medium text-neutral-300 mb-1">
              Сфера деятельности / Ниша <span className="text-[#D4AF37]">*</span>
            </label>
            <input
              type="text"
              value={niche}
              onChange={e => setNiche(e.target.value)}
              placeholder="Например: IT, Маркетинг, Недвижимость"
              className={`w-full bg-[#181B20] text-sm text-white placeholder:text-neutral-500 px-3 py-2.5 rounded-xl border transition-colors focus:outline-none ${
                niche && !isNicheValid
                  ? 'border-red-500/70 focus:border-red-500'
                  : 'border-white/10 focus:border-[#D4AF37]'
              }`}
            />
            {/* Quick Niche Chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {NICHE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setNiche(chip)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                    niche === chip
                      ? 'bg-[#D4AF37] text-black font-semibold border-[#D4AF37]'
                      : 'bg-[#181B20] text-neutral-300 border-white/10 hover:border-[#D4AF37]/50 hover:text-white'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Мой запрос */}
          <div>
            <label className="block text-[11px] font-medium text-neutral-300 mb-1">
              Мой запрос (что ищу / цель) <span className="text-[#D4AF37]">*</span>
            </label>
            <textarea
              rows={2}
              value={requests}
              onChange={e => setRequests(e.target.value)}
              placeholder="Например: Ищу соинвесторов в проект, сильных партнеров, обмен опытом"
              className={`w-full bg-[#181B20] text-sm text-white placeholder:text-neutral-500 px-3 py-2 rounded-xl border transition-colors focus:outline-none resize-none ${
                requests && !isRequestsValid
                  ? 'border-red-500/70 focus:border-red-500'
                  : 'border-white/10 focus:border-[#D4AF37]'
              }`}
            />
          </div>

          {/* 5. Мое предложение / Чем полезен */}
          <div>
            <label className="block text-[11px] font-medium text-neutral-300 mb-1">
              Мое предложение (чем могу быть полезен) <span className="text-[#D4AF37]">*</span>
            </label>
            <textarea
              rows={2}
              value={offers}
              onChange={e => setOffers(e.target.value)}
              placeholder="Например: Экспертиза в девелопменте, выходы на инвесторов, аудит бизнеса"
              className={`w-full bg-[#181B20] text-sm text-white placeholder:text-neutral-500 px-3 py-2 rounded-xl border transition-colors focus:outline-none resize-none ${
                offers && !isOffersValid
                  ? 'border-red-500/70 focus:border-red-500'
                  : 'border-white/10 focus:border-[#D4AF37]'
              }`}
            />
          </div>

          {/* 6. Контакт */}
          <div>
            <label className="block text-[11px] font-medium text-neutral-300 mb-1">
              Контакт (Telegram или телефон) <span className="text-[#D4AF37]">*</span>
            </label>
            <input
              type="text"
              value={contact}
              onChange={e => setContact(e.target.value)}
              placeholder="@username или +7 (999) 000-00-00"
              className={`w-full bg-[#181B20] text-sm text-white placeholder:text-neutral-500 px-3 py-2.5 rounded-xl border transition-colors focus:outline-none ${
                contact && !isContactValid
                  ? 'border-red-500/70 focus:border-red-500'
                  : 'border-white/10 focus:border-[#D4AF37]'
              }`}
            />
          </div>

          {/* 7. Наличие авто / Готовность подвезти */}
          <div className="bg-[#181B20]/60 p-3 rounded-xl border border-white/5 space-y-2">
            <label className="block text-[11px] font-medium text-neutral-300">
              🚗 Наличие авто / Готовность подвезти:
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setCarStatus('driver')}
                className={`py-2 px-1 text-[11px] rounded-lg border font-medium text-center transition-all ${
                  carStatus === 'driver'
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/60 font-semibold'
                    : 'bg-[#181B20] text-neutral-400 border-white/10 hover:text-white'
                }`}
              >
                🚗 На авто
              </button>
              <button
                type="button"
                onClick={() => setCarStatus('passenger')}
                className={`py-2 px-1 text-[11px] rounded-lg border font-medium text-center transition-all ${
                  carStatus === 'passenger'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 font-semibold'
                    : 'bg-[#181B20] text-neutral-400 border-white/10 hover:text-white'
                }`}
              >
                🚶 Без авто
              </button>
              <button
                type="button"
                onClick={() => setCarStatus('none')}
                className={`py-2 px-1 text-[11px] rounded-lg border font-medium text-center transition-all ${
                  carStatus === 'none'
                    ? 'bg-white/15 text-white border-white/30 font-semibold'
                    : 'bg-[#181B20] text-neutral-400 border-white/10 hover:text-white'
                }`}
              >
                Не важно
              </button>
            </div>

            {carStatus === 'driver' && (
              <div className="pt-1">
                <input
                  type="text"
                  value={carDetails}
                  onChange={e => setCarDetails(e.target.value)}
                  placeholder="Откуда выезжаете и сколько мест (напр: Центр Сочи, 3 места)"
                  className="w-full bg-[#121418] text-xs text-white px-3 py-2 rounded-lg border border-emerald-500/40 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
            {carStatus === 'passenger' && (
              <div className="pt-1">
                <input
                  type="text"
                  value={carDetails}
                  onChange={e => setCarDetails(e.target.value)}
                  placeholder="Откуда ищете попутку (напр: Адлер, Олимпийский парк)"
                  className="w-full bg-[#121418] text-xs text-white px-3 py-2 rounded-lg border border-white/10 focus:border-amber-500/50 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Point 99 (Part 1): Podcast readiness toggle */}
          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>🎙</span>
                <span>Готовность к Подкасту / Интервью</span>
              </span>
              <div className="flex items-center gap-1 bg-[#121418] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setReadyForPodcast(true)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    readyForPodcast ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ДА
                </button>
                <button
                  type="button"
                  onClick={() => setReadyForPodcast(false)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    !readyForPodcast ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  НЕТ
                </button>
              </div>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Интересно ли вам выступить спикером на подкасте клуба или дать клубное интервью?
            </p>
          </div>

          {/* Grill readiness toggle */}
          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>🍢</span>
                <span>Могу пожарить шашлык</span>
              </span>
              <div className="flex items-center gap-1 bg-[#121418] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setReadyToGrill(true)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    readyToGrill ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ДА
                </button>
                <button
                  type="button"
                  onClick={() => setReadyToGrill(false)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    !readyToGrill ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  НЕТ
                </button>
              </div>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Готов(а) взять на себя мангал на субботней встрече?
            </p>
          </div>

          {/* Hostess readiness toggle */}
          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>🧺</span>
                <span>Могу помочь накрыть стол, Хозяюшка (нарезка, посуда)</span>
              </span>
              <div className="flex items-center gap-1 bg-[#121418] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setReadyToHost(true)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    readyToHost ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ДА
                </button>
                <button
                  type="button"
                  onClick={() => setReadyToHost(false)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    !readyToHost ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  НЕТ
                </button>
              </div>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Помочь с накрыванием стола и посудой на встрече?
            </p>
          </div>

          {/* Organizer readiness toggle */}
          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>📣</span>
                <span>Могу быть Администратором встречи</span>
              </span>
              <div className="flex items-center gap-1 bg-[#121418] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setCanOrganize(true)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    canOrganize ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ДА
                </button>
                <button
                  type="button"
                  onClick={() => setCanOrganize(false)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    !canOrganize ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  НЕТ
                </button>
              </div>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Готов(а) брать на себя организацию субботней встречи?
            </p>
          </div>

          {/* Ambassador readiness toggle */}
          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>🎤</span>
                <span>Готовы стать амбассадором?</span>
              </span>
              <div className="flex items-center gap-1 bg-[#121418] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setAmbassador(true)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    ambassador ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ДА
                </button>
                <button
                  type="button"
                  onClick={() => setAmbassador(false)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    !ambassador ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  НЕТ
                </button>
              </div>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Будете рассказывать о клубе друзьям и получать за это награды?
            </p>
          </div>

          {/* Networking readiness toggle */}
          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>🤝</span>
                <span>Открыты к знакомствам и общению?</span>
              </span>
              <div className="flex items-center gap-1 bg-[#121418] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setOpenToNetworking(true)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    openToNetworking ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ДА
                </button>
                <button
                  type="button"
                  onClick={() => setOpenToNetworking(false)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    !openToNetworking ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  НЕТ
                </button>
              </div>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Разрешить другим резидентам клуба отправлять вам запросы на знакомство и переписку.
            </p>
          </div>

          {/* Blogger / Influencer toggle */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-[#D4AF37]/15 via-black/40 to-black/40 border border-[#D4AF37]/35 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>🌟</span>
                <span>Вы блогер / инфлюенсер?</span>
              </span>
              <div className="flex items-center gap-1 bg-[#121418] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setIsBlogger(true)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    isBlogger ? 'bg-[#D4AF37] text-black shadow-sm font-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ДА
                </button>
                <button
                  type="button"
                  onClick={() => setIsBlogger(false)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                    !isBlogger ? 'bg-white/10 text-white font-bold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  НЕТ
                </button>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!isFormValid || loading}
            className={`w-full py-3.5 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg mt-2 ${
              isFormValid && !loading
                ? 'bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black shadow-[#D4AF37]/25 hover:opacity-95 active:scale-[0.99] cursor-pointer'
                : 'bg-neutral-800 text-neutral-500 border border-white/5 cursor-not-allowed opacity-70'
            }`}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                Сохраняем анкету...
              </span>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-black" />
                <span>Сохранить анкету и войти</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
