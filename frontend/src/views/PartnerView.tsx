import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { api } from '../services/api';
import { User } from '../types';
import { Handshake, Gift, CheckCircle2, Loader2 } from 'lucide-react';

interface Props { user: User; }

export const PartnerView: React.FC<Props> = ({ user }) => {
  const [partners, setPartners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [form, setForm] = useState({ name: '', direction: '', contact: user.username ? `@${user.username}` : '' });
  const [qr, setQr] = useState<Record<number, string>>({});

  const load = () => {
    api.getMyPartners(user.id)
      .then(r => setPartners(r.partners || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [user.id]);

  useEffect(() => {
    for (const p of partners) {
      if (p.qr_token && !qr[p.id]) {
        QRCode.toDataURL(`https://pikniki-sochi.ru/?partner=${p.qr_token}`, { width: 512, margin: 2, errorCorrectionLevel: 'M' })
          .then(u => setQr(prev => ({ ...prev, [p.id]: u })))
          .catch(() => {});
      }
    }
  }, [partners]);

  const submit = async () => {
    if (form.name.trim().length < 2) { setMsg({ text: 'Укажите название компании/мастерской', ok: false }); return; }
    setSubmitting(true); setMsg(null);
    try {
      const res = await api.applyPartner({ userId: user.id, name: form.name.trim(), direction: form.direction.trim(), contact: form.contact.trim() });
      setMsg({ text: res.message || 'Заявка отправлена', ok: true });
      setForm(f => ({ ...f, name: '', direction: '' }));
      load();
    } catch (err: any) {
      setMsg({ text: err?.response?.data?.error || 'Не удалось отправить заявку', ok: false });
    } finally { setSubmitting(false); }
  };

  const approved = partners.filter(p => p.status === 'active');
  const pending = partners.filter(p => p.status === 'pending');

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#D4AF37] to-[#AA7C11] flex items-center justify-center text-black">
          <Handshake className="w-5 h-5" />
        </div>
        <div>
          <div className="text-base font-black text-white tracking-wide">ПАРТНЁРЫ</div>
          <div className="text-[10px] text-neutral-400">Оставьте заявку на сотрудничество</div>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-[#181B20] border border-white/10 space-y-2.5">
        <p className="text-[11px] text-neutral-300 leading-relaxed">
          Хотите дарить клиентам бесплатные посещения «Пикников Сочи»? Оставьте заявку — администратор подтвердит её и выдаст вам персональный QR-код и пул сертификатов на месяц.
        </p>
        <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Название компании / мастерской *" className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-neutral-500" />
        <input value={form.direction} onChange={e => setForm(f => ({ ...f, direction: e.target.value }))} placeholder="Направление (напр. красота, спорт)" className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-neutral-500" />
        <input value={form.contact} onChange={e => setForm(f => ({ ...f, contact: e.target.value }))} placeholder="Контакт для связи (@username)" className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-neutral-500" />
        <button onClick={submit} disabled={submitting} className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black font-black text-sm active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2">
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Отправить заявку
        </button>
        {msg && <div className={`text-[11px] ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.text}</div>}
      </div>

      {loading && <div className="text-center text-neutral-500 text-xs py-4">Загрузка…</div>}

      {pending.length > 0 && (
        <div className="p-3 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-[11px] text-amber-200">
          ⏳ Ваша заявка на рассмотрении у администратора. Как только одобрят — здесь появится QR-код.
        </div>
      )}

      {approved.map(p => (
        <div key={p.id} className="p-4 rounded-2xl bg-[#181B20] border border-[#D4AF37]/30 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold text-white">{p.name}</div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">активен</span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="text-neutral-400">Осталось в этом месяце: <b className="text-[#D4AF37]">{p.remaining}</b> из {p.monthly_quota}</span>
          </div>
          {qr[p.id] ? (
            <div className="flex flex-col items-center gap-2">
              <img src={qr[p.id]} alt="QR" className="w-52 h-52 rounded-xl bg-white p-2" />
              <a href={qr[p.id]} download={`partner-${p.name}.png`} className="text-[11px] text-[#D4AF37] font-bold underline">Скачать QR (PNG)</a>
              <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                <Gift className="w-3.5 h-3.5" /> Клиент сканирует → регистрируется → получает бесплатное посещение
              </div>
            </div>
          ) : <div className="text-[11px] text-neutral-500">Генерируем QR…</div>}
        </div>
      ))}
    </div>
  );
};
