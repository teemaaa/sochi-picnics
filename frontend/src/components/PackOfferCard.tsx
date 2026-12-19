import React, { useRef, useState } from 'react';
import { Flame, Check, Copy } from 'lucide-react';
import { api } from '../services/api';
import { User } from '../types';

interface Props {
  user: User;
}

// Карточка «Новогодний сюрприз» — один общий блок для главной («Пикник») и раздела «Подарки»
export const PackOfferCard: React.FC<Props> = ({ user }) => {
  const packFileRef = useRef<HTMLInputElement>(null);
  const [packReceiptBase64, setPackReceiptBase64] = useState<string | null>(null);
  const [packReceiptPreview, setPackReceiptPreview] = useState<string | null>(null);
  const [packSending, setPackSending] = useState(false);
  const [packMessage, setPackMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Реквизиты СБП (те же, что при оплате 1 посещения за 990 ₽)
  const [copiedPhone, setCopiedPhone] = useState(false);
  const handleCopyPhone = () => {
    navigator.clipboard.writeText('89064381399');
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handlePackFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setPackReceiptBase64(result);
      setPackReceiptPreview(file.type.startsWith('image/') ? result : null);
      setPackMessage(null);
    };
    reader.readAsDataURL(file);
  };

  const handlePackBuy = async () => {
    if (!packReceiptBase64 || packSending) return;
    setPackSending(true);
    setPackMessage(null);
    try {
      const upload = await api.uploadReceipt(packReceiptBase64, 'pack_receipt.jpg');
      const res = await api.buyPassPack(user.id, upload.receipt_url);
      setPackMessage({ text: res.message || 'Чек отправлен на проверку' });
      setPackReceiptBase64(null);
      setPackReceiptPreview(null);
      if (packFileRef.current) packFileRef.current.value = '';
    } catch (err: any) {
      setPackMessage({
        text: err?.response?.data?.error || 'Не удалось отправить чек',
        isError: true
      });
    } finally {
      setPackSending(false);
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-gradient-to-br from-[#2A2410] to-[#1A1E24] border border-[#D4AF37]/50 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black text-[#F3E5AB] flex items-center gap-1.5 uppercase tracking-wide">
          <Flame className="w-4 h-4 text-[#D4AF37]" />
          Новогодний сюрприз
        </span>
        <span className="px-2 py-0.5 rounded-lg bg-[#D4AF37] text-black text-[10px] font-black">-70%</span>
      </div>
      <p className="text-sm text-white font-black leading-snug flex items-baseline gap-2 flex-wrap">
        <span>🎄 11 посещений за 3 000 ₽</span>
        <span className="text-xs font-bold text-neutral-500 line-through">10 980 ₽</span>
      </p>
      <p className="text-[11px] text-neutral-300 leading-relaxed">
        Подарок себе и другу: пикник, шашлык, баня и бассейн в окружении 40–50 человек.
        Стоимость отдыха — всего <b className="text-[#F3E5AB]">273 ₽</b> за пикник.
        Действительно в 2026–2027 гг.
      </p>
      <p className="text-[10px] font-bold text-red-400 flex items-center gap-1">
        <span>⚡</span>
        <span>Количество ограничено</span>
      </p>

      {/* Реквизиты для перевода 3 000 ₽ — как при оплате 1 посещения */}
      <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-1.5 text-xs">
        <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wide">Реквизиты для перевода</div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">Номер телефона:</span>
          <div className="flex items-center gap-1.5 font-bold text-white">
            <span>89064381399</span>
            <button
              onClick={handleCopyPhone}
              className="p-1 rounded bg-white/10 hover:bg-white/20 text-[#D4AF37] transition-colors"
              title="Скопировать номер"
            >
              {copiedPhone ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">Банк:</span>
          <span className="text-neutral-200">Т-Банк</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">Получатель:</span>
          <span className="text-neutral-200">Любовь К.</span>
        </div>
      </div>

      {packReceiptPreview ? (
        <div className="space-y-2">
          <img src={packReceiptPreview} alt="чек" className="w-full max-h-36 object-cover rounded-lg border border-[#D4AF37]/30" />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handlePackBuy}
              disabled={packSending}
              className="flex-1 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
            >
              {packSending ? 'Отправляем…' : '✅ Отправить чек'}
            </button>
            <button
              type="button"
              onClick={() => { setPackReceiptBase64(null); setPackReceiptPreview(null); }}
              className="py-2 px-3 rounded-lg bg-white/10 text-xs text-neutral-300 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => packFileRef.current?.click()}
          disabled={packSending}
          className="w-full py-2.5 rounded-xl border border-dashed border-[#D4AF37]/60 hover:border-[#D4AF37] bg-[#D4AF37]/10 text-xs text-[#F3E5AB] font-bold transition-all cursor-pointer disabled:opacity-50"
        >
          💳 Прикрепить чек за 3 000 ₽
        </button>
      )}
      {packMessage && (
        <p className={`text-[10px] ${packMessage.isError ? 'text-red-400' : 'text-emerald-400'}`}>{packMessage.text}</p>
      )}
      <input
        ref={packFileRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={handlePackFileChange}
      />
    </div>
  );
};

export default PackOfferCard;
