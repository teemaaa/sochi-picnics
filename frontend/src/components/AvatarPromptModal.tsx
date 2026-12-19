import React, { useState, useRef } from 'react';
import { Camera, Upload, AlertCircle, CheckCircle2, User as UserIcon } from 'lucide-react';
import { User } from '../types';
import { api } from '../services/api';

interface AvatarPromptModalProps {
  user: User;
  onAvatarUpdated: (updatedUser: User) => void;
}

export const AvatarPromptModal: React.FC<AvatarPromptModalProps> = ({
  user,
  onAvatarUpdated
}) => {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Show only if avatar is empty or placeholder
  const isMissing = !user.avatar_url || user.avatar_url.trim() === '' || user.avatar_url.includes('placeholder');
  if (!isMissing) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Пожалуйста, выберите файл изображения (JPG, PNG)');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError('Размер фото не должен превышать 15 МБ');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPreview(reader.result as string);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    if (!preview) {
      fileInputRef.current?.click();
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await api.uploadAvatar(user.id, preview);
      if (res.user) {
        onAvatarUpdated(res.user);
      }
    } catch (err: any) {
      console.error('Failed to upload avatar:', err);
      setError(err?.message || 'Не удалось загрузить аватарку. Попробуйте еще раз.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-sm bg-gradient-to-b from-[#1C1F26] to-[#121418] border border-[#D4AF37]/50 rounded-3xl p-6 text-center shadow-2xl space-y-4">
        {/* Glow */}
        <div className="absolute -top-12 -left-12 w-28 h-28 bg-[#D4AF37]/20 rounded-full blur-2xl pointer-events-none" />

        {/* Header Icon */}
        <div className="relative flex justify-center">
          <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#D4AF37] p-1 flex items-center justify-center bg-black/40 overflow-hidden shadow-lg shadow-[#D4AF37]/20">
            {preview ? (
              <img src={preview} alt="Avatar preview" className="w-full h-full rounded-full object-cover" />
            ) : (
              <UserIcon className="w-10 h-10 text-neutral-400" />
            )}
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute bottom-0 right-1/2 translate-x-7 bg-[#D4AF37] text-black p-2 rounded-full shadow-md hover:scale-110 active:scale-95 transition-all cursor-pointer"
            title="Выбрать фото"
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>

        {/* Text */}
        <div className="space-y-1">
          <h3 className="text-lg font-black text-white uppercase tracking-wide">
            Фото профиля обязательно
          </h3>
          <p className="text-xs text-neutral-300 leading-relaxed">
            В клубе нетворкинга пустые профили не допускаются. Пожалуйста, прикрепите ваше реальное фото, чтобы другие резиденты видели ваше лицо при общении.
          </p>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-[11px] text-red-300 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Hidden File Input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/*"
          className="hidden"
        />

        {/* Actions */}
        <div className="space-y-2 pt-2">
          {!preview ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] text-black shadow-lg shadow-[#D4AF37]/25 hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Выбрать фото из галереи</span>
            </button>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleUpload}
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/30 hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Сохранить фото</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="w-full py-2 text-xs text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                Выбрать другое фото
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
