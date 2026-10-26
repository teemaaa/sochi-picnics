import React, { useState } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { Sparkles, AlertCircle, CheckCircle, UserCheck } from 'lucide-react';

interface Props {
  user: User;
  onCompleted: (updatedUser: User) => void;
}

export const OnboardingModal: React.FC<Props> = ({ user, onCompleted }) => {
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

  const NICHE_CHIPS = ['IT', 'Маркетинг', 'Инвестиции', 'Недвижимость', 'Селлер / E-com', 'Строительство', 'Услуги / Эксперт'];

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Strict validation helper (min 2 chars for niche: IT, AI, PR, etc.)
  const isFirstNameValid = firstName.trim().length >= 2;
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

    try {
      setLoading(true);
      setError(null);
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
        ready_for_podcast: readyForPodcast
      });

      if (res.success && res.user) {
        onCompleted(res.user);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.response?.data?.error || 'Ошибка сохранения анкеты. Попробуйте еще раз.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl p-6 shadow-2xl relative my-auto animate-fade-in">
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

        {error && (
          <div className="mb-4 p-3 bg-red-950/60 border border-red-500/50 rounded-xl flex items-center gap-2 text-red-200 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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
                placeholder="Олег"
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
                placeholder="Кабаков"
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
