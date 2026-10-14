import React, { useState } from 'react';
import { User } from '../types.js';
import { api } from '../services/api.js';
import confetti from 'canvas-confetti';
import { Sparkles, Car, Check, ChevronRight, Award, Compass, Utensils, Flame } from 'lucide-react';

interface OnboardingWizardProps {
  currentUser: User;
  onComplete: (updatedUser: User) => void;
}

const NICHES = [
  'IT-стартапы',
  'Маркетинг/PR',
  'Финансы/Инвестиции',
  'Недвижимость',
  'Селлер/Бизнес',
  'AI & Инновации',
  'Другое'
];

const LIFE_VIEWS = [
  'Предпринимательская свобода и созидание',
  'Экологичность, гармония и здоровье',
  'Технооптимизм и децентрализация',
  'Традиционные ценности и надежность'
];

const FOOD_OPTIONS = [
  'Ем всё без ограничений',
  'Не ем свинину',
  'Халяль',
  'Вегетарианец / Веган',
  'Без лактозы / глютена',
  'Шашлык из баранины',
  'Рыба и морепродукты на углях'
];

const BATH_OPTIONS = [
  'Люблю жесткий пар с пихтой',
  'Мягкое парение с ароматравами',
  'Только чан и душевное общение'
];

const DISTRICTS = [
  'Центр Сочи (Морпорт)',
  'Адлер (Ж/Д, Олимпийский парк)',
  'Сириус',
  'Красная Поляна / Эстосадок'
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ currentUser, onComplete }) => {
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 state
  const [fullName, setFullName] = useState(currentUser.full_name || '');
  const [city, setCity] = useState(currentUser.city || 'Сочи');
  const [niche, setNiche] = useState(currentUser.niche || 'IT-стартапы');
  const [requests, setRequests] = useState(currentUser.requests || 'Ищу инвестиции, обмен опытом, сильных партнеров');
  const [offers, setOffers] = useState(currentUser.offers || 'Технический аудит, упаковка MVP, маркетинг');
  const [politicalViews, setPoliticalViews] = useState(currentUser.political_views || LIFE_VIEWS[0]);

  // Step 2 state (Optional +100 PNC)
  const [selectedFood, setSelectedFood] = useState<string[]>(['Ем всё без ограничений']);
  const [bathPref, setBathPref] = useState(currentUser.bath_preferences || BATH_OPTIONS[0]);
  const [hasCar, setHasCar] = useState(true);
  const [carDistrict, setCarDistrict] = useState(DISTRICTS[0]);
  const [carCapacity, setCarCapacity] = useState(3);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleFood = (item: string) => {
    if (item === 'Ем всё без ограничений') {
      setSelectedFood(['Ем всё без ограничений']);
      return;
    }
    const filtered = selectedFood.filter(f => f !== 'Ем всё без ограничений');
    if (filtered.includes(item)) {
      setSelectedFood(filtered.filter(f => f !== item));
    } else {
      setSelectedFood([...filtered, item]);
    }
  };

  const handleFinish = async (skipOptional: boolean = false) => {
    setLoading(true);
    setError(null);
    try {
      const payload = {
        userId: currentUser.id,
        fullName,
        city,
        niche,
        requests,
        offers,
        politicalViews,
        foodPreferences: skipOptional ? ['Ем всё'] : selectedFood,
        bathPreferences: skipOptional ? 'Мягкий пар' : bathPref,
        hasCar: skipOptional ? false : hasCar,
        carDistrict: skipOptional ? null : carDistrict,
        carCapacity: skipOptional ? 0 : carCapacity,
        filledOptionalPart: !skipOptional
      };

      const res = await api.completeOnboarding(payload);

      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#D4AF37', '#2ECC71', '#FFFFFF']
      });

      onComplete(res.user);
    } catch (err: any) {
      setError(err.message || 'Ошибка сохранения профиля');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0F12] text-white px-4 py-6 max-w-md mx-auto pb-20">
      {/* Wizard Header */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold/10 border border-gold/40 text-gold text-xs font-semibold uppercase tracking-wider mb-2">
          <Sparkles size={14} />
          <span>Анкета Резидента Клуба</span>
        </div>
        <h1 className="text-xl font-extrabold uppercase tracking-wide text-white font-serif">
          {step === 1 ? 'Шаг 1: Деловой профиль' : 'Шаг 2: Комфорт и Логистика'}
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          {step === 1
            ? 'Заполните профиль, чтобы алгоритм подобрал для вас идеальный нетворкинг'
            : 'Получите +100 PNC за ответы о комфорте на выездах'}
        </p>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mt-4">
          <div className={`h-1.5 w-16 rounded-full transition-all ${step === 1 ? 'bg-gold shadow-sm shadow-gold/50' : 'bg-emerald-500'}`} />
          <div className={`h-1.5 w-16 rounded-full transition-all ${step === 2 ? 'bg-gold shadow-sm shadow-gold/50' : 'bg-zinc-800'}`} />
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-950/50 border border-red-500/50 rounded-xl text-xs text-red-200">
          {error}
        </div>
      )}

      {/* STEP 1: Required Part */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="luxury-card p-4 space-y-3.5">
            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide">Ваше Имя и Фамилия</label>
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Например: Алексей Поляков"
                className="w-full mt-1.5 bg-[#121417] border border-gold/30 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide">Город / Локация</label>
              <input
                type="text"
                value={city}
                onChange={e => setCity(e.target.value)}
                className="w-full mt-1.5 bg-[#121417] border border-gold/30 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide">Сфера занятости / Ниша</label>
              <div className="flex flex-wrap gap-2 mt-2">
                {NICHES.map(item => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setNiche(item)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      niche === item
                        ? 'bg-gold/20 border-gold text-gold font-bold shadow-sm shadow-gold/30'
                        : 'bg-zinc-900/80 border-zinc-700/60 text-zinc-400 hover:border-zinc-500'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide">
                Мои текущие запросы
              </label>
              <textarea
                rows={2}
                value={requests}
                onChange={e => setRequests(e.target.value)}
                placeholder="Что вы ищете? (Инвестиции, партнеры, обмен опытом...)"
                className="w-full mt-1.5 bg-[#121417] border border-gold/30 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-gold resize-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide">
                Чем могу быть полезен / Моя сила
              </label>
              <textarea
                rows={2}
                value={offers}
                onChange={e => setOffers(e.target.value)}
                placeholder="Ваши компетенции, ресурсы, экспертиза..."
                className="w-full mt-1.5 bg-[#121417] border border-gold/30 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-gold resize-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide flex items-center gap-1.5">
                <Compass size={13} className="text-gold" />
                <span>Жизненные ценности и атмосфера</span>
              </label>
              <div className="space-y-1.5 mt-2">
                {LIFE_VIEWS.map(view => (
                  <label
                    key={view}
                    onClick={() => setPoliticalViews(view)}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                      politicalViews === view
                        ? 'border-gold/70 bg-gold/10 text-white font-medium'
                        : 'border-zinc-800 bg-[#121417] text-zinc-400'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${politicalViews === view ? 'border-gold bg-gold text-black' : 'border-zinc-600'}`}>
                      {politicalViews === view && <Check size={10} />}
                    </div>
                    <span>{view}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              if (!fullName || !niche || !requests || !offers) {
                setError('Пожалуйста, заполните все обязательные поля');
                return;
              }
              setError(null);
              setStep(2);
            }}
            className="w-full gold-btn py-3.5 rounded-xl flex items-center justify-center gap-2 uppercase text-xs"
          >
            <span>Продолжить к шагу 2</span>
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* STEP 2: Optional Part */}
      {step === 2 && (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
          <div className="bg-gradient-to-r from-emerald-950/40 via-emerald-900/20 to-transparent border border-emerald-500/40 rounded-xl p-3 flex items-center gap-3">
            <div className="p-2 rounded-full bg-emerald-500/20 text-emerald-400">
              <Award size={20} />
            </div>
            <div>
              <div className="text-xs font-bold text-emerald-300 uppercase tracking-wide">
                Бонус +100 PNC за ответы
              </div>
              <div className="text-[11px] text-zinc-400">
                Поможет организаторам подготовить идеальный стол и логистику для вас
              </div>
            </div>
          </div>

          <div className="luxury-card p-4 space-y-4">
            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide flex items-center gap-1.5 mb-2">
                <Utensils size={14} className="text-gold" />
                <span>Предпочтения в еде и ограничения</span>
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {FOOD_OPTIONS.map(item => {
                  const isSelected = selectedFood.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleFood(item)}
                      className={`px-3 py-2 rounded-xl text-left text-xs border flex items-center justify-between transition-all ${
                        isSelected
                          ? 'border-emerald-500/70 bg-emerald-950/20 text-emerald-200 font-medium'
                          : 'border-zinc-800 bg-[#121417] text-zinc-400'
                      }`}
                    >
                      <span>{item}</span>
                      {isSelected && <Check size={14} className="text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide flex items-center gap-1.5 mb-2">
                <Flame size={14} className="text-amber-500" />
                <span>Банные предпочтения</span>
              </label>
              <div className="space-y-1.5">
                {BATH_OPTIONS.map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setBathPref(opt)}
                    className={`w-full px-3 py-2 rounded-xl text-left text-xs border flex items-center justify-between transition-all ${
                      bathPref === opt
                        ? 'border-gold/70 bg-gold/10 text-white font-medium'
                        : 'border-zinc-800 bg-[#121417] text-zinc-400'
                    }`}
                  >
                    <span>{opt}</span>
                    {bathPref === opt && <Check size={14} className="text-gold" />}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wide flex items-center gap-1.5 mb-2">
                <Car size={14} className="text-blue-400" />
                <span>Логистика и трансфер (Карпулинг)</span>
              </label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => setHasCar(true)}
                  className={`p-2.5 rounded-xl text-xs border text-center transition-all ${
                    hasCar
                      ? 'border-gold bg-gold/15 text-gold font-bold shadow-sm shadow-gold/20'
                      : 'border-zinc-800 bg-[#121417] text-zinc-400'
                  }`}
                >
                  🚗 Я на своем авто
                </button>
                <button
                  type="button"
                  onClick={() => setHasCar(false)}
                  className={`p-2.5 rounded-xl text-xs border text-center transition-all ${
                    !hasCar
                      ? 'border-gold bg-gold/15 text-gold font-bold shadow-sm shadow-gold/20'
                      : 'border-zinc-800 bg-[#121417] text-zinc-400'
                  }`}
                >
                  🙋‍♂️ Без авто (попутчик)
                </button>
              </div>

              {hasCar && (
                <div className="space-y-2.5 p-3 rounded-xl bg-zinc-900/60 border border-zinc-800">
                  <div>
                    <span className="text-[11px] text-zinc-400">Мой район выезда:</span>
                    <select
                      value={carDistrict}
                      onChange={e => setCarDistrict(e.target.value)}
                      className="w-full mt-1 bg-[#121417] border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-gold"
                    >
                      {DISTRICTS.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-400">Сколько человек могу подвезти:</span>
                    <div className="flex gap-2 mt-1">
                      {[1, 2, 3, 4].map(num => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setCarCapacity(num)}
                          className={`w-9 h-8 rounded-lg text-xs font-bold border ${
                            carCapacity === num
                              ? 'bg-gold border-gold text-black'
                              : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <button
              disabled={loading}
              onClick={() => handleFinish(false)}
              className="w-full gold-btn py-3.5 rounded-xl flex items-center justify-center gap-2 uppercase text-xs font-bold"
            >
              <Sparkles size={16} />
              <span>Завершить и забрать +100 PNC</span>
            </button>

            <button
              disabled={loading}
              onClick={() => handleFinish(true)}
              className="w-full py-2.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Пропустить этот шаг
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
