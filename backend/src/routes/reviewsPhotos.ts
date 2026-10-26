import { Router } from 'express';
import { db } from '../db/database.js';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

export const reviewsPhotosRouter = Router();

/**
 * 1. Get All Reviews with Author Info
 */
reviewsPhotosRouter.get('/reviews', (_req, res) => {
  const reviews = db.prepare(`
    SELECT r.id, r.user_id, r.text, r.photo_url, r.created_at,
           u.full_name as author_name, u.avatar_url as author_avatar, u.niche as author_niche, u.username as author_username
    FROM reviews r
    JOIN users u ON r.user_id = u.id
    ORDER BY r.created_at DESC
  `).all();

  return res.json({ reviews });
});

/**
 * 2. Add New Review
 */
reviewsPhotosRouter.post('/reviews', (req, res) => {
  const { userId, text, photoUrl, photoBase64 } = req.body;

  if (!userId || !text || typeof text !== 'string' || text.trim().length < 3) {
    return res.status(400).json({ error: 'Текст отзыва должен содержать минимум 3 символа' });
  }

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  let finalPhotoUrl = photoUrl || null;

  // If base64 photo is sent with review
  if (photoBase64 && typeof photoBase64 === 'string') {
    try {
      const uploadsDir = path.resolve(process.cwd(), 'uploads/reviews');
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

      const matches = photoBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      let buffer: Buffer;
      let ext = 'jpg';
      if (matches && matches.length === 3) {
        const mime = matches[1];
        if (mime.includes('png')) ext = 'png';
        else if (mime.includes('webp')) ext = 'webp';
        buffer = Buffer.from(matches[2], 'base64');
      } else {
        buffer = Buffer.from(photoBase64, 'base64');
      }
      const filename = `review_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(uploadsDir, filename), buffer);
      finalPhotoUrl = `/uploads/reviews/${filename}`;
    } catch (e) {
      console.error('Error saving review photo:', e);
    }
  }

  const ins = db.prepare(`
    INSERT INTO reviews (user_id, text, photo_url)
    VALUES (?, ?, ?)
  `).run(userId, text.trim(), finalPhotoUrl);

  const newReview = db.prepare(`
    SELECT r.id, r.user_id, r.text, r.photo_url, r.created_at,
           u.full_name as author_name, u.avatar_url as author_avatar, u.niche as author_niche, u.username as author_username
    FROM reviews r
    JOIN users u ON r.user_id = u.id
    WHERE r.id = ?
  `).get(ins.lastInsertRowid);

  return res.json({ success: true, review: newReview });
});

/**
 * 3. Delete Review (Admin or Owner)
 */
reviewsPhotosRouter.delete('/reviews/:id', (req, res) => {
  const reviewId = Number(req.params.id);
  const userId = req.headers['x-user-id'] ? Number(req.headers['x-user-id']) : req.body.userId;

  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId) as any;
  if (!review) return res.status(404).json({ error: 'Отзыв не найден' });

  const user = userId ? db.prepare('SELECT role FROM users WHERE id = ?').get(userId) as any : null;
  const isAdmin = user?.role === 'admin';
  const isOwner = userId && review.user_id === Number(userId);

  if (!isAdmin && !isOwner) {
    return res.status(403).json({ error: 'Нет прав на удаление этого отзыва' });
  }

  db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
  return res.json({ success: true, message: 'Отзыв удален' });
});

/**
 * 4. Get Public Photo Album
 */
reviewsPhotosRouter.get('/photos', (_req, res) => {
  const photos = db.prepare(`
    SELECT p.id, p.user_id, p.photo_url, p.caption, p.is_public, p.created_at,
           u.full_name as author_name, u.avatar_url as author_avatar, u.niche as author_niche, u.username as author_username
    FROM photos p
    JOIN users u ON p.user_id = u.id
    WHERE p.is_public = 1
    ORDER BY p.created_at DESC
  `).all();

  return res.json({ photos });
});

/**
 * 5. Get My Photos (Profile Album)
 */
reviewsPhotosRouter.get('/photos/my', (req, res) => {
  const userId = Number(req.query.userId);
  if (!userId) return res.status(400).json({ error: 'Не указан ID пользователя' });

  const photos = db.prepare(`
    SELECT p.id, p.user_id, p.photo_url, p.caption, p.is_public, p.created_at
    FROM photos p
    WHERE p.user_id = ?
    ORDER BY p.created_at DESC
  `).all(userId);

  return res.json({ photos });
});

/**
 * 6. Upload Photo (Base64)
 */
reviewsPhotosRouter.post('/photos/upload', (req, res) => {
  const { userId, imageBase64, caption, is_public } = req.body;

  if (!userId || !imageBase64 || typeof imageBase64 !== 'string') {
    return res.status(400).json({ error: 'Изображение и ID пользователя обязательны' });
  }

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  try {
    const uploadsDir = path.resolve(process.cwd(), 'uploads/photos');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const matches = imageBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    let buffer: Buffer;
    let ext = 'jpg';
    if (matches && matches.length === 3) {
      const mime = matches[1];
      if (mime.includes('png')) ext = 'png';
      else if (mime.includes('webp')) ext = 'webp';
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(imageBase64, 'base64');
    }

    const filename = `photo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const filePath = path.join(uploadsDir, filename);
    fs.writeFileSync(filePath, buffer);

    const photoUrl = `/uploads/photos/${filename}`;
    const isPublicInt = is_public === false || is_public === 0 ? 0 : 1;

    const ins = db.prepare(`
      INSERT INTO photos (user_id, photo_url, caption, is_public)
      VALUES (?, ?, ?, ?)
    `).run(userId, photoUrl, (caption || '').trim(), isPublicInt);

    const newPhoto = db.prepare(`
      SELECT p.id, p.user_id, p.photo_url, p.caption, p.is_public, p.created_at,
             u.full_name as author_name, u.avatar_url as author_avatar
      FROM photos p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `).get(ins.lastInsertRowid);

    return res.json({ success: true, photo: newPhoto });
  } catch (err) {
    console.error('Error saving photo:', err);
    return res.status(500).json({ error: 'Ошибка сохранения фото' });
  }
});

/**
 * 7. Toggle Photo Visibility (is_public)
 */
reviewsPhotosRouter.put('/photos/:id/visibility', (req, res) => {
  const photoId = Number(req.params.id);
  const { userId, is_public } = req.body;

  const photo = db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId) as any;
  if (!photo) return res.status(404).json({ error: 'Фотография не найдена' });

  if (photo.user_id !== Number(userId)) {
    return res.status(403).json({ error: 'Нет прав на изменение' });
  }

  const isPublicInt = is_public === true || is_public === 1 ? 1 : 0;
  db.prepare('UPDATE photos SET is_public = ? WHERE id = ?').run(isPublicInt, photoId);

  return res.json({ success: true, is_public: isPublicInt });
});

/**
 * 8. Delete Photo (Admin or Owner)
 */
reviewsPhotosRouter.delete('/photos/:id', (req, res) => {
  const photoId = Number(req.params.id);
  const userId = req.headers['x-user-id'] ? Number(req.headers['x-user-id']) : req.body.userId;

  const photo = db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId) as any;
  if (!photo) return res.status(404).json({ error: 'Фотография не найдена' });

  const user = userId ? db.prepare('SELECT role FROM users WHERE id = ?').get(userId) as any : null;
  const isAdmin = user?.role === 'admin';
  const isOwner = userId && photo.user_id === Number(userId);

  if (!isAdmin && !isOwner) {
    return res.status(403).json({ error: 'Нет прав на удаление' });
  }

  // Delete physical file if exists
  if (photo.photo_url) {
    try {
      const fullPath = path.resolve(process.cwd(), photo.photo_url.replace(/^\//, ''));
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    } catch {}
  }

  db.prepare('DELETE FROM photos WHERE id = ?').run(photoId);
  return res.json({ success: true, message: 'Фотография удалена' });
});
