import React, { useState, useEffect } from 'react';
import { User, Review, PhotoItem } from '../types';
import { api } from '../services/api';
import ShareSheetModal from '../components/ShareSheetModal';
import {
  MessageSquare, Image as ImageIcon, Plus, Trash2,
  X, Check, Share2, Upload, Sparkles, AlertCircle, Play, Video as VideoIcon
} from 'lucide-react';

interface Props {
  user: User;
}

export const ReviewsPhotosView: React.FC<Props> = ({ user }) => {
  const [activeSubTab, setActiveSubTab] = useState<'reviews' | 'photos'>('photos');
  const [shareData, setShareData] = useState<{ title: string; text: string; url: string } | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Review Modal State
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewPhotoBase64, setReviewPhotoBase64] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Photo Upload Modal State
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoItems, setPhotoItems] = useState<Array<{ src: string; kind: 'photo' | 'video' }>>([]);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoIsPublic, setPhotoIsPublic] = useState(true);
  const [photoSubmitting, setPhotoSubmitting] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!photoNotice) return;
    const t = setTimeout(() => setPhotoNotice(null), 14000);
    return () => clearTimeout(t);
  }, [photoNotice]);

  // Fullscreen Viewer
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);
  const [fullscreenCaption, setFullscreenCaption] = useState<string | null>(null);
  const [fullscreenIsVideo, setFullscreenIsVideo] = useState(false);

  const isAdmin = user.role === 'admin';

  const loadData = async () => {
    try {
      setLoading(true);
      const [revRes, photRes] = await Promise.all([
        api.getReviews().catch(() => ({ reviews: [] })),
        api.getPhotos().catch(() => ({ photos: [] }))
      ]);
      setReviews(revRes.reviews || []);
      setPhotos(photRes.photos || []);
    } catch (err) {
      console.error('Failed to load reviews/photos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Compress & downscale image via canvas
  const compressImageFile = (file: File, maxWidth = 1600, maxHeight = 1600, quality = 0.82): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Не удалось обработать изображение'));
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth || height > maxHeight) {
            if (width / height > maxWidth / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(e.target?.result as string);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  // Handle Review Photo Select
  const handleReviewPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setReviewError(null);
      const compressed = await compressImageFile(file);
      setReviewPhotoBase64(compressed);
    } catch (err) {
      console.error(err);
      setReviewError('Не удалось обработать фото');
    }
  };

  // Submit Review
  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim() || reviewText.trim().length < 3) {
      setReviewError('Напишите отзыв (минимум 3 символа)');
      return;
    }
    try {
      setReviewSubmitting(true);
      setReviewError(null);
      await api.addReview({
        userId: user.id,
        text: reviewText.trim(),
        photoBase64: reviewPhotoBase64 || undefined
      });
      setReviewText('');
      setReviewPhotoBase64(null);
      setShowReviewModal(false);
      loadData();
    } catch (err: any) {
      setReviewError(err?.response?.data?.error || 'Ошибка отправки отзыва');
    } finally {
      setReviewSubmitting(false);
    }
  };

  // Delete Review
  const handleDeleteReview = async (id: number) => {
    if (!window.confirm('Удалить этот отзыв?')) return;
    try {
      await api.deleteReview(id, user.id);
      setReviews(prev => prev.filter(r => r.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Album Upload Select (фото + видео)
  const MAX_VIDEO_MB = 30;

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      setPhotoError(null);
      const list: Array<{ src: string; kind: 'photo' | 'video' }> = [];
      const skipped: string[] = [];
      for (const file of files) {
        const isVideo = file.type.startsWith('video/');
        try {
          if (isVideo) {
            if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
              skipped.push(`${file.name} — больше ${MAX_VIDEO_MB} МБ`);
              continue;
            }
            list.push({ src: await readFileAsDataUrl(file), kind: 'video' });
          } else {
            list.push({ src: await compressImageFile(file), kind: 'photo' });
          }
        } catch {
          skipped.push(file.name);
        }
      }
      if (list.length === 0) {
        setPhotoError(skipped.length ? `Не подошло: ${skipped.join(', ')}` : 'Не удалось обработать файлы');
        return;
      }
      setPhotoItems(list);
      if (skipped.length > 0) {
        setPhotoError(`Пропущено: ${skipped.join(', ')}`);
      }
    } catch (err) {
      console.error(err);
      setPhotoError('Не удалось обработать файлы');
    }
  };

  // Upload to Album (можно сразу несколько фото и видео)
  const handleUploadPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (photoItems.length === 0) {
      setPhotoError('Выберите хотя бы одно фото или видео');
      return;
    }
    try {
      setPhotoSubmitting(true);
      setPhotoError(null);
      let uploaded = 0;
      let videos = 0;
      const errors: string[] = [];
      for (const item of photoItems) {
        try {
          await api.uploadPhoto({
            userId: user.id,
            imageBase64: item.src,
            caption: photoCaption.trim() || undefined,
            is_public: photoIsPublic
          });
          uploaded += 1;
          if (item.kind === 'video') videos += 1;
        } catch (err: any) {
          errors.push(err?.response?.data?.error || 'ошибка');
        }
      }
      setPhotoItems([]);
      setPhotoCaption('');
      setShowPhotoModal(false);
      loadData();
      if (errors.length > 0) {
        setPhotoError(`Загружено ${uploaded}, с ошибкой ${errors.length}: ${errors[0]}`);
      }
      if (videos > 0) {
        setPhotoNotice('Видео загружено и обрабатывается — через несколько секунд появится с превью');
        // clip conversion runs on the server in the background
        setTimeout(() => loadData(), 8000);
        setTimeout(() => loadData(), 20000);
      }
    } catch (err: any) {
      setPhotoError(err?.response?.data?.error || 'Ошибка загрузки');
    } finally {
      setPhotoSubmitting(false);
    }
  };

  // Delete Photo
  const handleDeletePhoto = async (id: number) => {
    if (!window.confirm('Удалить эту фотографию?')) return;
    try {
      await api.deletePhoto(id, user.id);
      setPhotos(prev => prev.filter(p => p.id !== id));
      if (fullscreenPhoto) setFullscreenPhoto(null);
    } catch (err) {
      console.error(err);
    }
  };

  // Share Photo with Referral Text
  const handleSharePhoto = (photo: PhotoItem) => {
    const webLink = `https://pikniki-sochi.ru/?ref=${user.id}`;
    const text =
      `${photo.media_type === 'video' ? '🎬 Видео' : '📸 Фото'} с Банного Пикника в Сочи!\n\n` +
      (photo.caption ? `«${photo.caption}»\n\n` : '') +
      `🌲 Присоединяйтесь к сообществу предпринимателей Сочи каждую субботу!`;

    setShareData({
      title: 'Поделиться моментом с пикника',
      text,
      url: webLink
    });
  };

  return (
    <div className="p-4 space-y-4 pb-24 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-wide flex items-center gap-2">
            <span>📸 Фото и Отзывы</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Атмосфера, впечатления и живые моменты с банных пикников. Хочешь — оставь свой отзыв и прикрепи фото!
          </p>
        </div>

        {activeSubTab === 'reviews' ? (
          <button
            onClick={() => setShowReviewModal(true)}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black shadow-md hover:opacity-95 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Оставить отзыв</span>
          </button>
        ) : (
          <button
            onClick={() => setShowPhotoModal(true)}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-black text-xs font-black shadow-md hover:opacity-95 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Добавить фото</span>
          </button>
        )}
      </div>

      {/* Subtabs Toggle */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#14161A] border border-white/10">
        <button
          onClick={() => setActiveSubTab('reviews')}
          className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeSubTab === 'reviews'
              ? 'bg-[#D4AF37] text-black shadow-md font-black'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>💬 Отзывы участников ({reviews.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('photos')}
          className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeSubTab === 'photos'
              ? 'bg-[#D4AF37] text-black shadow-md font-black'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>🖼 Фотоальбом ({photos.length})</span>
        </button>
      </div>

      {/* TAB 1: REVIEWS */}
      {activeSubTab === 'reviews' && (
        <div className="space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-7 h-7 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : reviews.length > 0 ? (
            reviews.map(rev => {
              const canDelete = isAdmin || rev.user_id === user.id;
              return (
                <div
                  key={rev.id}
                  className="p-4 rounded-2xl bg-[#181B20] border border-white/10 space-y-3 shadow-lg relative"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {rev.author_avatar && !rev.author_avatar.includes('unsplash') ? (
                        <img
                          src={rev.author_avatar}
                          alt={rev.author_name}
                          className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/30"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#14161A] to-[#222630] border border-[#D4AF37]/40 flex items-center justify-center font-bold text-sm text-[#F3E5AB]">
                          {rev.author_name?.trim()?.charAt(0)?.toUpperCase() || 'Р'}
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{rev.author_name}</span>
                          {rev.author_username && (
                            <span className="text-[10px] text-neutral-400">@{rev.author_username}</span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#D4AF37]">
                          {rev.author_niche || 'Резидент клуба'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-neutral-400">
                        {rev.created_at ? new Date(rev.created_at).toLocaleDateString('ru-RU') : ''}
                      </span>
                      {canDelete && (
                        <button
                          onClick={() => handleDeleteReview(rev.id)}
                          className="p-1 rounded-lg text-neutral-400 hover:text-red-400 transition-colors"
                          title="Удалить отзыв"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-neutral-200 leading-relaxed whitespace-pre-line">
                    {rev.text}
                  </p>

                  {rev.photo_url && (
                    <div className="pt-1">
                      <img
                        src={rev.photo_url}
                        alt="Фото к отзыву"
                        onClick={() => {
                          setFullscreenPhoto(rev.photo_url);
                          setFullscreenIsVideo(false);
                          setFullscreenCaption(rev.text);
                        }}
                        className="w-full max-h-56 object-cover rounded-xl border border-white/10 cursor-pointer hover:opacity-95 transition-opacity"
                      />
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center rounded-2xl bg-[#181B20]/50 border border-dashed border-white/10 space-y-2">
              <MessageSquare className="w-8 h-8 text-[#D4AF37] mx-auto opacity-70" />
              <div className="text-xs font-bold text-white">Пока нет отзывов</div>
              <p className="text-[11px] text-neutral-400">
                Поделитесь первыми впечатлениями о банном пикнике и атмосфере клуба!
              </p>
              <button
                onClick={() => setShowReviewModal(true)}
                className="mt-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-bold"
              >
                Написать отзыв
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PHOTOS */}
      {activeSubTab === 'photos' && (
        <div className="space-y-3">
          {photoNotice && (
            <div className="p-2.5 rounded-xl bg-sky-950/60 border border-sky-500/40 text-sky-200 text-xs flex items-start gap-2">
              <VideoIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{photoNotice}</span>
            </div>
          )}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-7 h-7 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : photos.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {photos.map(photo => {
                const canDelete = isAdmin || photo.user_id === user.id;
                const isVideo = photo.media_type === 'video';
                const processing = isVideo && photo.status === 'processing';
                return (
                  <div
                    key={photo.id}
                    className="relative rounded-2xl overflow-hidden bg-[#181B20] border border-white/10 group shadow-lg flex flex-col justify-between"
                  >
                    <div
                      className="relative aspect-square cursor-pointer overflow-hidden bg-black"
                      onClick={() => {
                        if (processing) {
                          setPhotoNotice('Это видео ещё обрабатывается на сервере — попробуйте через несколько секунд');
                          return;
                        }
                        setFullscreenPhoto(photo.photo_url);
                        setFullscreenCaption(photo.caption || null);
                        setFullscreenIsVideo(isVideo);
                      }}
                    >
                      {isVideo ? (
                        processing ? (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#181B20] px-3 text-center">
                            <div className="w-6 h-6 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
                            <span className="text-[10px] text-neutral-400 leading-tight">Обрабатываем видео…</span>
                          </div>
                        ) : (
                          <>
                            <video
                              src={photo.photo_url}
                              poster={photo.poster_url || undefined}
                              preload="metadata"
                              playsInline
                              muted
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="w-11 h-11 rounded-full bg-black/60 border border-[#D4AF37]/60 flex items-center justify-center">
                                <Play className="w-5 h-5 text-[#F3E5AB] fill-[#F3E5AB] translate-x-[1px]" />
                              </div>
                            </div>
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/70 text-[#F3E5AB] border border-[#D4AF37]/40">
                              🎬 Видео
                            </span>
                          </>
                        )
                      ) : (
                        <img
                          src={photo.photo_url}
                          alt={photo.caption || 'Фото пикника'}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2 pointer-events-none">
                        <span className="text-[10px] text-white font-semibold truncate">
                          {photo.caption || (isVideo ? 'Нажмите, чтобы смотреть' : 'Нажмите для просмотра')}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 space-y-1 bg-[#14161A]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-neutral-200 truncate">
                          {photo.author_name || 'Участник'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSharePhoto(photo);
                            }}
                            className="p-1 rounded bg-white/10 hover:bg-[#D4AF37]/20 text-[#D4AF37] transition-colors"
                            title="Поделиться"
                          >
                            <Share2 className="w-3 h-3" />
                          </button>
                          {canDelete && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeletePhoto(photo.id);
                              }}
                              className="p-1 rounded bg-white/10 hover:bg-red-500/20 text-neutral-400 hover:text-red-400 transition-colors"
                              title="Удалить"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      {photo.caption && (
                        <div className="text-[10px] text-neutral-400 line-clamp-1 italic">
                          {photo.caption}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center rounded-2xl bg-[#181B20]/50 border border-dashed border-white/10 space-y-2">
              <ImageIcon className="w-8 h-8 text-[#D4AF37] mx-auto opacity-70" />
              <div className="text-xs font-bold text-white">Фотоальбом пуст</div>
              <p className="text-[11px] text-neutral-400">
                Загрузите фото и видео с бани, шашлыков и общения в общий клубный альбом!
              </p>
              <button
                onClick={() => setShowPhotoModal(true)}
                className="mt-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-bold"
              >
                Загрузить фото
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODAL: WRITE REVIEW */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
                Ваш отзыв о банном пикнике
              </h3>
              <button onClick={() => setShowReviewModal(false)} className="text-neutral-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {reviewError && (
              <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{reviewError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitReview} className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-300 font-semibold mb-1">
                  Текст отзыва:
                </label>
                <textarea
                  value={reviewText}
                  onChange={e => setReviewText(e.target.value)}
                  placeholder="Как прошла баня? Что больше всего понравилось? Какие инсайты и знакомства получили?"
                  rows={4}
                  className="w-full bg-black/50 text-xs text-white p-3 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] text-neutral-300 font-semibold mb-1">
                  Прикрепить фото (по желанию):
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReviewPhotoChange}
                  className="w-full text-xs text-neutral-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#D4AF37]/20 file:text-[#F3E5AB] hover:file:bg-[#D4AF37]/30"
                />
                {reviewPhotoBase64 && (
                  <div className="mt-2 relative">
                    <img src={reviewPhotoBase64} alt="Preview" className="h-28 rounded-xl object-cover border border-white/10" />
                    <button
                      type="button"
                      onClick={() => setReviewPhotoBase64(null)}
                      className="absolute top-1 left-1 p-1 bg-black/70 rounded-full text-white hover:text-red-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-neutral-300"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-black shadow-md hover:opacity-95"
                >
                  {reviewSubmitting ? 'Отправка...' : 'Опубликовать'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: UPLOAD PHOTO */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#121418] border border-[#D4AF37]/40 rounded-2xl p-5 shadow-2xl relative my-auto animate-fade-in space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#D4AF37]" />
                Добавить в альбом
              </h3>
              <button onClick={() => setShowPhotoModal(false)} className="text-neutral-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {photoError && (
              <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{photoError}</span>
              </div>
            )}

            <form onSubmit={handleUploadPhoto} className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-300 font-semibold mb-1">
                  Фото и видео (можно несколько):
                </label>
                <input
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={handlePhotoSelect}
                  className="w-full text-xs text-neutral-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#D4AF37]/20 file:text-[#F3E5AB] hover:file:bg-[#D4AF37]/30"
                  required
                />
                {photoItems.length > 0 && (
                  <div className="mt-2">
                    <div className="text-[10px] text-neutral-400 mb-1.5">
                      Выбрано: <b className="text-[#F3E5AB]">{photoItems.filter(i => i.kind === 'photo').length}</b> фото ·{' '}
                      <b className="text-[#F3E5AB]">{photoItems.filter(i => i.kind === 'video').length}</b> видео
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {photoItems.map((item, i) => (
                        <div key={i} className="relative">
                          {item.kind === 'video' ? (
                            <>
                              <video src={item.src} playsInline muted preload="metadata" className="h-24 w-full rounded-lg object-cover border border-[#D4AF37]/40 bg-black" />
                              <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded text-[8px] font-bold bg-black/75 text-[#F3E5AB] border border-[#D4AF37]/40">
                                🎬 видео
                              </span>
                            </>
                          ) : (
                            <img src={item.src} alt={`превью ${i + 1}`} className="h-24 w-full rounded-lg object-cover border border-white/10" />
                          )}
                        </div>
                      ))}
                    </div>
                    {photoItems.some(i => i.kind === 'video') && (
                      <div className="mt-1.5 text-[10px] text-neutral-500 leading-snug">
                        Видео до {MAX_VIDEO_MB} МБ. Сервер сам сожмёт его и сделает превью — ролик должен быть короче ~2 минут.
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setPhotoItems([])}
                      className="mt-2 text-[10px] text-neutral-400 hover:text-white underline cursor-pointer"
                    >
                      Очистить выбор
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-neutral-300 font-semibold mb-1">
                  Подпись / Комментарий:
                </label>
                <input
                  type="text"
                  value={photoCaption}
                  onChange={e => setPhotoCaption(e.target.value)}
                  placeholder="Например: Парная и душевные разговоры, 31 Октября"
                  className="w-full bg-black/50 text-xs text-white p-2.5 rounded-xl border border-white/10 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {/* Point 99 (Part 3): Checkbox Показывать всем */}
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-black/40 border border-white/5">
                <input
                  type="checkbox"
                  id="photo_public_chk"
                  checked={photoIsPublic}
                  onChange={e => setPhotoIsPublic(e.target.checked)}
                  className="w-4 h-4 rounded text-[#D4AF37] focus:ring-0 cursor-pointer"
                />
                <label htmlFor="photo_public_chk" className="text-xs text-neutral-200 cursor-pointer select-none">
                  🌐 <b>Показывать всем</b> (в общем альбоме «Отзывы и Фото»)
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPhotoModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-neutral-300"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={photoSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] text-black text-xs font-black shadow-md hover:opacity-95"
                >
                  {photoSubmitting ? 'Загрузка...' : 'Загрузить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: FULLSCREEN PHOTO VIEWER */}
      {fullscreenPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 animate-fade-in"
          onClick={() => setFullscreenPhoto(null)}
        >
          <button
            onClick={() => setFullscreenPhoto(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 z-10"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-full max-h-full flex flex-col items-center" onClick={e => e.stopPropagation()}>
            {fullscreenIsVideo ? (
              <video
                src={fullscreenPhoto}
                controls
                autoPlay
                playsInline
                className="max-h-[85vh] max-w-[95vw] rounded-xl shadow-2xl bg-black"
              />
            ) : (
              <img
                src={fullscreenPhoto}
                alt="Fullscreen"
                className="max-h-[85vh] max-w-[95vw] object-contain rounded-xl shadow-2xl"
              />
            )}
            {fullscreenCaption && (
              <div className="mt-3 text-center text-xs text-neutral-300 max-w-md px-4">
                {fullscreenCaption}
              </div>
            )}
          </div>
        </div>
      )}

      {shareData && (
        <ShareSheetModal
          title={shareData.title}
          text={shareData.text}
          url={shareData.url}
          onClose={() => setShareData(null)}
        />
      )}
    </div>
  );
};
