import React, { useState, useEffect } from 'react';
import { User, ReferralItem, BonusTransaction } from '../types';
import { api } from '../services/api';
import {
  Trophy, Flame, Award, Gift, Copy, Check, Share2, Users,
  Edit3, ShieldCheck, Calendar, ArrowRight, Sparkles
} from 'lucide-react';

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
}

export const ProfileView: React.FC<Props> = ({ user, onUserUpdated }) => {
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);
  const [transactions, setTransactions] = useState<BonusTransaction[]>([]);
  const [tgLink, setTgLink] = useState('');
  const [webLink, setWebLink] = useState('');
  const [copiedTg, setCopiedTg] = useState(false);
  const [copiedWeb, setCopiedWeb] = useState(false);

  // Edit questionnaire modal
  const [showEdit, setShowEdit] = useState(false);
  const [editFirst, setEditFirst] = useState(user.first_name || '');
  const [editLast, setEditLast] = useState(user.last_name || '');
  const [editNiche, setEditNiche] = useState(user.niche || '');
  const [editRequests, setEditRequests] = useState(user.requests || '');
  const [editOffers, setEditOffers] = useState(user.offers || '');
  const [editContact, setEditContact] = useState(user.contact || '');
  const [saving, setSaving] = useState(false);

  const loadProfile = async () => {
    try {
      const res = await api.getProfile(user.id);
      if (res.user) {
        onUserUpdated(res.user);
      }
      setReferrals(res.referrals || []);
      setTransactions(res.transactions || []);
      setTgLink(res.referralLinks?.telegram || '');
      setWebLink(res.referralLinks?.web || '');
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [user.id]);

  const copyToClipboard = (text: string, isTg: boolean) => {
    navigator.clipboard.writeText(text);
    if (isTg) {
      setCopiedTg(true);
      setTimeout(() => setCopiedTg(false), 2000);
    } else {
      setCopiedWeb(true);
      setTimeout(() => setCopiedWeb(false), 2000);
    }
  };

  const handleShareTelegram = () => {
    const text = encodeURIComponent(
      `🌲 Привет! Приглашаю тебя в клуб «Пикники Сочи» — камерное сообщество предпринимателей и банные выезды в Красной Поляне!\n\nПрисоединяйся по моей ссылке:`
    );
    const url = `https://t.me/share/url?url=${encodeURIComponent(tgLink)}&text=${text}`;
    if ((window as any).Telegram?.WebApp?.openTelegramLink) {
      (window as any).Telegram.WebApp.openTelegramLink(url);
    } else {
      window.open(url, '_blank');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await api.updateProfile({
        userId: user.id,
        first_name: editFirst,
        last_name: editLast,
        niche: editNiche,
        requests: editRequests,
        offers: editOffers,
        contact: editContact
      });
      if (res.user) {
        onUserUpdated(res.user);
        setShowEdit(false);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  // Status Progress calculations
  const bathsCount = user.total_attended_baths || 0;
  const streakCount = user.attendance_streak || 0;
  const bonusCount = user.bonus_balance || 0;

  return (
    <div className="p-4 space-y-5 pb-24 animate-fade-in">
      {/* 1. Luxury Resident Gold Card */}
      <div className="relative rounded-3xl p-6 bg-gradient-to-tr from-[#1B1E24] via-[#14161A] to-[#252A33] border-2 border-[#D4AF37]/50 shadow-2xl overflow-hidden">
        {/* Background Ambient Glow */}
        <div className="absolute top-0 right-0 w-44 h-44 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-start justify-between relative z-10">
          <div>
            <div className="text-[10px] font-bold text-[#D4AF37] tracking-widest uppercase flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Клубная Карта Резидента
            </div>
            <h2 className="text-xl font-extrabold text-white tracking-wide">
              {user.full_name}
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {user.niche || 'Резидент клуба'}
            </p>
          </div>

          <img
            src={user.avatar_url || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'}
            alt={user.full_name}
            className="w-14 h-14 rounded-2xl object-cover border-2 border-[#D4AF37] shadow-lg shrink-0"
          />
        </div>

        {/* Bonus Balance Highlight */}
        <div className="mt-5 p-3.5 rounded-2xl bg-black/60 border border-[#D4AF37]/30 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-neutral-400 uppercase tracking-wider block">
              Бонусный баланс
            </span>
            <div className="text-2xl font-black text-[#F3E5AB]">
              {bonusCount} <span className="text-sm font-bold text-[#D4AF37]">бонусов</span>
            </div>
          </div>
          <div className="text-right text-[11px] text-neutral-300">
            <span className="text-emerald-400 font-semibold block">1 000 бонусов =</span>
            <span>1 бесплатный пикник</span>
          </div>
        </div>

        {/* 6.2 Club Status Badges & Progress */}
        <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
          <div className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider flex items-center justify-between">
            <span>Клубные Статусы:</span>
            <button
              onClick={() => {
                setEditFirst(user.first_name || '');
                setEditLast(user.last_name || '');
                setEditNiche(user.niche || '');
                setEditRequests(user.requests || '');
                setEditOffers(user.offers || '');
                setEditContact(user.contact || '');
                setShowEdit(true);
              }}
              className="text-[11px] text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Редактировать анкету</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {/* СТАТУС-1 */}
            <div
              className={`p-2.5 rounded-xl border text-center transition-all ${
                user.status_1
                  ? 'bg-emerald-950/50 border-emerald-500 text-white shadow-md'
                  : 'bg-black/40 border-white/5 text-neutral-500 opacity-60'
              }`}
            >
              <Award className={`w-5 h-5 mx-auto mb-1 ${user.status_1 ? 'text-emerald-400 fill-emerald-400/20' : 'text-neutral-600'}`} />
              <div className="text-[10px] font-extrabold uppercase">СТАТУС-1</div>
              <div className="text-[9px] mt-0.5 leading-tight">
                {user.status_1 ? 'Получен! (10 реф.)' : `${bonusCount}/1000 бонусов`}
              </div>
            </div>

            {/* СТАТУС-2 */}
            <div
              className={`p-2.5 rounded-xl border text-center transition-all ${
                user.status_2
                  ? 'bg-amber-950/50 border-amber-500 text-white shadow-md'
                  : 'bg-black/40 border-white/5 text-neutral-500 opacity-60'
              }`}
            >
              <Flame className={`w-5 h-5 mx-auto mb-1 ${user.status_2 ? 'text-amber-400 fill-amber-400/20' : 'text-neutral-600'}`} />
              <div className="text-[10px] font-extrabold uppercase">СТАТУС-2</div>
              <div className="text-[9px] mt-0.5 leading-tight">
                {user.status_2 ? '3 бани подряд!' : `Стрик: ${streakCount}/3`}
              </div>
            </div>

            {/* СТАТУС-3 */}
            <div
              className={`p-2.5 rounded-xl border text-center transition-all ${
                user.status_3
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white shadow-md'
                  : 'bg-black/40 border-white/5 text-neutral-500 opacity-60'
              }`}
            >
              <Trophy className={`w-5 h-5 mx-auto mb-1 ${user.status_3 ? 'text-[#D4AF37] fill-[#D4AF37]/20' : 'text-neutral-600'}`} />
              <div className="text-[10px] font-extrabold uppercase">СТАТУС-3</div>
              <div className="text-[9px] mt-0.5 leading-tight">
                {user.status_3 ? '10+ бань!' : `${bathsCount}/10 бань`}
              </div>
            </div>
          </div>

          {/* Progress bar to STATUS-3 */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
              <span>Прогресс до СТАТУС-3 (10 посещений):</span>
              <span className="font-bold text-white">{Math.min(10, bathsCount)} / 10</span>
            </div>
            <div className="w-full h-2 rounded-full bg-black/60 overflow-hidden border border-white/5">
              <div
                className="h-full bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] transition-all duration-500"
                style={{ width: `${Math.min(100, (bathsCount / 10) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Referral Program Section (Пункт 2) */}
      <div className="p-5 rounded-3xl bg-[#181B20] border border-white/10 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Реферальная система (+100 бонусов)
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/30">
            {referrals.length} приглашено
          </span>
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          Приглашайте близких по духу предпринимателей. За каждого зарегистрированного резидента вы получаете <b>+100 бонусов</b>. Наберите 10 человек (1 000 бонусов) — и получите <b>бесплатное посещение бани</b> и <b>СТАТУС-1</b>!
        </p>

        {/* Telegram Referral Link */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-semibold text-neutral-400">
            Ваша ссылка для Telegram:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={tgLink}
              className="w-full bg-black/60 text-xs text-sky-400 px-3 py-2.5 rounded-xl border border-white/10 select-all font-mono"
            />
            <button
              onClick={() => copyToClipboard(tgLink, true)}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] shrink-0 transition-colors cursor-pointer"
              title="Скопировать"
            >
              {copiedTg ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
            <button
              onClick={handleShareTelegram}
              className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#2AABEE] to-[#229ED9] text-white text-xs font-bold flex items-center gap-1 shrink-0 shadow-md hover:opacity-95 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Поделиться</span>
            </button>
          </div>
        </div>

        {/* Web Referral Link */}
        <div className="space-y-1.5 pt-1">
          <label className="block text-[11px] font-semibold text-neutral-400">
            Ваша ссылка для браузера:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={webLink}
              className="w-full bg-black/60 text-xs text-neutral-300 px-3 py-2.5 rounded-xl border border-white/10 select-all font-mono"
            />
            <button
              onClick={() => copyToClipboard(webLink, false)}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] shrink-0 transition-colors cursor-pointer"
              title="Скопировать"
            >
              {copiedWeb ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 6.1 List of My Referrals */}
        <div className="pt-2">
          <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
            Приглашенные вами резиденты ({referrals.length})
          </h4>

          {referrals.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {referrals.map(ref => (
                <div
                  key={ref.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/5"
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src={ref.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'}
                      alt={ref.full_name}
                      className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/30"
                    />
                    <div>
                      <div className="text-xs font-bold text-white">
                        {ref.full_name}
                      </div>
                      <div className="text-[10px] text-neutral-400">
                        {ref.niche || 'Резидент клуба'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-bold">
                    +100 бонусов
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-black/30 border border-dashed border-white/10 text-center text-xs text-neutral-400">
              Вы еще никого не пригласили. Отправьте ссылку друзьям и заработайте бесплатную баню!
            </div>
          )}
        </div>
      </div>

      {/* 3. Edit Questionnaire Modal */}
      {showEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in">
            <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-[#D4AF37]" />
              Редактирование анкеты
            </h3>

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1">Имя</label>
                  <input
                    type="text"
                    value={editFirst}
                    onChange={e => setEditFirst(e.target.value)}
                    className="w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border border-white/10"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1">Фамилия</label>
                  <input
                    type="text"
                    value={editLast}
                    onChange={e => setEditLast(e.target.value)}
                    className="w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border border-white/10"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">Сфера / Ниша</label>
                <input
                  type="text"
                  value={editNiche}
                  onChange={e => setEditNiche(e.target.value)}
                  className="w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border border-white/10"
                />
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">Мой запрос</label>
                <textarea
                  rows={2}
                  value={editRequests}
                  onChange={e => setEditRequests(e.target.value)}
                  className="w-full bg-[#181B20] text-xs text-white p-2 rounded-xl border border-white/10 resize-none"
                />
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">Чем полезен</label>
                <textarea
                  rows={2}
                  value={editOffers}
                  onChange={e => setEditOffers(e.target.value)}
                  className="w-full bg-[#181B20] text-xs text-white p-2 rounded-xl border border-white/10 resize-none"
                />
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">Контакт</label>
                <input
                  type="text"
                  value={editContact}
                  onChange={e => setEditContact(e.target.value)}
                  className="w-full bg-[#181B20] text-xs text-white p-2.5 rounded-xl border border-white/10"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-neutral-300"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#D4AF37] text-black hover:opacity-95"
                >
                  {saving ? 'Сохраняем...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
