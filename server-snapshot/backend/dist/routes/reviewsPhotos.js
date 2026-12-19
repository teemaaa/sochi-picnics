"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.reviewsPhotosRouter = void 0;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const decodeDataUrl_js_1 = require("../utils/decodeDataUrl.js");
const ffmpegService_js_1 = require("../services/ffmpegService.js");
exports.reviewsPhotosRouter = (0, express_1.Router)();
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
/** Map a video mime type to a safe file extension. */
function videoExt(mime) {
    if (mime.includes('webm'))
        return 'webm';
    if (mime.includes('quicktime') || mime.includes('mov'))
        return 'mov';
    if (mime.includes('x-m4v') || mime.includes('m4v'))
        return 'm4v';
    if (mime.includes('3gpp'))
        return '3gp';
    return 'mp4';
}
/**
 * Re-encoding a phone video takes seconds, and doing it inside the HTTP request would risk a
 * gateway timeout. So uploads are stored as-is and converted by a small background queue.
 */
const videoQueue = [];
let videoWorkers = 0;
const MAX_VIDEO_WORKERS = 2;
function enqueueVideo(job) {
    videoQueue.push(job);
    runVideoQueue();
}
function runVideoQueue() {
    if (videoWorkers >= MAX_VIDEO_WORKERS)
        return;
    const job = videoQueue.shift();
    if (!job)
        return;
    videoWorkers += 1;
    Promise.resolve()
        .then(job)
        .catch((err) => console.error('[video-queue] job failed:', err?.message || err))
        .finally(() => {
        videoWorkers -= 1;
        runVideoQueue();
    });
}
/** Convert an uploaded clip to H.264 + faststart and build a poster frame. */
async function processAlbumVideo(photoId, inputPath) {
    const base = inputPath.replace(/\.[^.]+$/, '');
    // never write onto the input file — ffmpeg refuses to edit in place (a plain .mp4 upload hits this)
    const outPath = `${base}_h264.mp4`;
    const posterPath = `${base}_poster.jpg`;
    const posterUrl = (p) => `/uploads/photos/${path_1.default.basename(p)}`;
    let finalUrl = `/uploads/photos/${path_1.default.basename(inputPath)}`;
    let poster = null;
    const compressed = await (0, ffmpegService_js_1.compressVideoFile)(inputPath, outPath);
    if (compressed) {
        finalUrl = posterUrl(outPath);
        poster = (await (0, ffmpegService_js_1.extractVideoPoster)(outPath, posterPath)) ? posterUrl(posterPath) : null;
        try {
            if (fs_1.default.existsSync(inputPath))
                fs_1.default.unlinkSync(inputPath);
        }
        catch { }
    }
    else {
        // keep the original file rather than losing the upload
        poster = (await (0, ffmpegService_js_1.extractVideoPoster)(inputPath, posterPath)) ? posterUrl(posterPath) : null;
    }
    database_js_1.db.prepare('UPDATE photos SET photo_url = ?, poster_url = ?, status = ? WHERE id = ?')
        .run(finalUrl, poster, 'ready', photoId);
    console.log(`[video-queue] photo ${photoId} ready: ${finalUrl}${poster ? ' + poster' : ''}`);
}
/**
 * 1. Get All Reviews with Author Info
 */
exports.reviewsPhotosRouter.get('/reviews', (_req, res) => {
    const reviews = database_js_1.db.prepare(`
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
exports.reviewsPhotosRouter.post('/reviews', (req, res) => {
    const { userId, text, photoUrl, photoBase64 } = req.body;
    if (!userId || !text || typeof text !== 'string' || text.trim().length < 3) {
        return res.status(400).json({ error: 'Текст отзыва должен содержать минимум 3 символа' });
    }
    const user = database_js_1.db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
    }
    let finalPhotoUrl = photoUrl || null;
    // If base64 photo is sent with review
    if (photoBase64 && typeof photoBase64 === 'string') {
        try {
            const uploadsDir = path_1.default.resolve(process.cwd(), 'uploads/reviews');
            if (!fs_1.default.existsSync(uploadsDir))
                fs_1.default.mkdirSync(uploadsDir, { recursive: true });
            const { buffer, mime } = (0, decodeDataUrl_js_1.decodeDataUrl)(photoBase64);
            let ext = 'jpg';
            if (mime.includes('png'))
                ext = 'png';
            else if (mime.includes('webp'))
                ext = 'webp';
            const filename = `review_${Date.now()}_${crypto_1.default.randomBytes(4).toString('hex')}.${ext}`;
            fs_1.default.writeFileSync(path_1.default.join(uploadsDir, filename), buffer);
            finalPhotoUrl = `/uploads/reviews/${filename}`;
        }
        catch (e) {
            console.error('Error saving review photo:', e);
        }
    }
    const ins = database_js_1.db.prepare(`
    INSERT INTO reviews (user_id, text, photo_url)
    VALUES (?, ?, ?)
  `).run(userId, text.trim(), finalPhotoUrl);
    const newReview = database_js_1.db.prepare(`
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
exports.reviewsPhotosRouter.delete('/reviews/:id', (req, res) => {
    const reviewId = Number(req.params.id);
    const userId = req.headers['x-user-id'] ? Number(req.headers['x-user-id']) : req.body.userId;
    const review = database_js_1.db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId);
    if (!review)
        return res.status(404).json({ error: 'Отзыв не найден' });
    const user = userId ? database_js_1.db.prepare('SELECT role FROM users WHERE id = ?').get(userId) : null;
    const isAdmin = user?.role === 'admin';
    const isOwner = userId && review.user_id === Number(userId);
    if (!isAdmin && !isOwner) {
        return res.status(403).json({ error: 'Нет прав на удаление этого отзыва' });
    }
    database_js_1.db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
    return res.json({ success: true, message: 'Отзыв удален' });
});
/**
 * 4. Get Public Photo Album
 */
exports.reviewsPhotosRouter.get('/photos', (_req, res) => {
    const photos = database_js_1.db.prepare(`
    SELECT p.id, p.user_id, p.photo_url, p.caption, p.is_public, p.created_at,
           p.media_type, p.poster_url, p.status,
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
exports.reviewsPhotosRouter.get('/photos/my', (req, res) => {
    const userId = Number(req.query.userId);
    if (!userId)
        return res.status(400).json({ error: 'Не указан ID пользователя' });
    const photos = database_js_1.db.prepare(`
    SELECT p.id, p.user_id, p.photo_url, p.caption, p.is_public, p.created_at,
           p.media_type, p.poster_url, p.status
    FROM photos p
    WHERE p.user_id = ?
    ORDER BY p.created_at DESC
  `).all(userId);
    return res.json({ photos });
});
/**
 * 6. Upload Photo or Video (Base64 data URL)
 */
exports.reviewsPhotosRouter.post('/photos/upload', (req, res) => {
    const { userId, caption, is_public } = req.body;
    const dataUrl = req.body.imageBase64 || req.body.fileBase64;
    if (!userId || !dataUrl || typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'Файл и ID пользователя обязательны' });
    }
    const user = database_js_1.db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!user)
        return res.status(404).json({ error: 'Пользователь не найден' });
    try {
        const uploadsDir = path_1.default.resolve(process.cwd(), 'uploads/photos');
        if (!fs_1.default.existsSync(uploadsDir))
            fs_1.default.mkdirSync(uploadsDir, { recursive: true });
        const { buffer, mime } = (0, decodeDataUrl_js_1.decodeDataUrl)(dataUrl);
        const isVideo = mime.startsWith('video/');
        const isImage = mime.startsWith('image/');
        if (!isVideo && !isImage) {
            return res.status(400).json({ error: 'Можно загрузить только фото или видео' });
        }
        const stamp = `${Date.now()}_${crypto_1.default.randomBytes(4).toString('hex')}`;
        const isPublicInt = is_public === false || is_public === 0 ? 0 : 1;
        if (isVideo) {
            if (buffer.length > MAX_VIDEO_BYTES) {
                return res.status(400).json({ error: 'Видео больше 30 МБ — обрежьте ролик или снимите короче' });
            }
            const filename = `video_${stamp}.${videoExt(mime)}`;
            const filePath = path_1.default.join(uploadsDir, filename);
            fs_1.default.writeFileSync(filePath, buffer);
            const ins = database_js_1.db.prepare(`
        INSERT INTO photos (user_id, photo_url, caption, is_public, media_type, status)
        VALUES (?, ?, ?, ?, 'video', 'processing')
      `).run(userId, `/uploads/photos/${filename}`, (caption || '').trim(), isPublicInt);
            const photoId = Number(ins.lastInsertRowid);
            const newPhoto = database_js_1.db.prepare(`
        SELECT p.id, p.user_id, p.photo_url, p.caption, p.is_public, p.created_at,
               p.media_type, p.poster_url, p.status,
               u.full_name as author_name, u.avatar_url as author_avatar
        FROM photos p
        JOIN users u ON p.user_id = u.id
        WHERE p.id = ?
      `).get(photoId);
            // answer first, convert in the background
            res.json({ success: true, photo: newPhoto, processing: true });
            enqueueVideo(() => processAlbumVideo(photoId, filePath));
            return;
        }
        let ext = 'jpg';
        if (mime.includes('png'))
            ext = 'png';
        else if (mime.includes('webp'))
            ext = 'webp';
        else if (mime.includes('gif'))
            ext = 'gif';
        const filename = `photo_${stamp}.${ext}`;
        const filePath = path_1.default.join(uploadsDir, filename);
        fs_1.default.writeFileSync(filePath, buffer);
        const photoUrl = `/uploads/photos/${filename}`;
        const ins = database_js_1.db.prepare(`
      INSERT INTO photos (user_id, photo_url, caption, is_public, media_type, status)
      VALUES (?, ?, ?, ?, 'photo', 'ready')
    `).run(userId, photoUrl, (caption || '').trim(), isPublicInt);
        const newPhoto = database_js_1.db.prepare(`
      SELECT p.id, p.user_id, p.photo_url, p.caption, p.is_public, p.created_at,
             p.media_type, p.poster_url, p.status,
             u.full_name as author_name, u.avatar_url as author_avatar
      FROM photos p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `).get(ins.lastInsertRowid);
        return res.json({ success: true, photo: newPhoto });
    }
    catch (err) {
        console.error('Error saving upload:', err);
        return res.status(500).json({ error: 'Ошибка сохранения файла' });
    }
});
/**
 * 7. Toggle Photo Visibility (is_public)
 */
exports.reviewsPhotosRouter.put('/photos/:id/visibility', (req, res) => {
    const photoId = Number(req.params.id);
    const { userId, is_public } = req.body;
    const photo = database_js_1.db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId);
    if (!photo)
        return res.status(404).json({ error: 'Фотография не найдена' });
    if (photo.user_id !== Number(userId)) {
        return res.status(403).json({ error: 'Нет прав на изменение' });
    }
    const isPublicInt = is_public === true || is_public === 1 ? 1 : 0;
    database_js_1.db.prepare('UPDATE photos SET is_public = ? WHERE id = ?').run(isPublicInt, photoId);
    return res.json({ success: true, is_public: isPublicInt });
});
/**
 * 8. Delete Photo (Admin or Owner)
 */
exports.reviewsPhotosRouter.delete('/photos/:id', (req, res) => {
    const photoId = Number(req.params.id);
    const userId = req.headers['x-user-id'] ? Number(req.headers['x-user-id']) : req.body.userId;
    const photo = database_js_1.db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId);
    if (!photo)
        return res.status(404).json({ error: 'Фотография не найдена' });
    const user = userId ? database_js_1.db.prepare('SELECT role FROM users WHERE id = ?').get(userId) : null;
    const isAdmin = user?.role === 'admin';
    const isOwner = userId && photo.user_id === Number(userId);
    if (!isAdmin && !isOwner) {
        return res.status(403).json({ error: 'Нет прав на удаление' });
    }
    // Delete physical files if they exist (media + poster)
    const removeFile = (url) => {
        if (!url)
            return;
        try {
            const fullPath = path_1.default.resolve(process.cwd(), url.replace(/^\//, ''));
            if (fs_1.default.existsSync(fullPath))
                fs_1.default.unlinkSync(fullPath);
        }
        catch { }
    };
    removeFile(photo.photo_url);
    removeFile(photo.poster_url);
    // a clip that was still being converted may have left the original upload next to it
    if (photo.photo_url && photo.media_type === 'video') {
        const base = path_1.default.resolve(process.cwd(), photo.photo_url.replace(/^\//, '')).replace(/\.[^.]+$/, '');
        for (const ext of ['mov', 'mp4', 'webm', 'm4v', '3gp']) {
            try {
                if (fs_1.default.existsSync(`${base}.${ext}`))
                    fs_1.default.unlinkSync(`${base}.${ext}`);
            }
            catch { }
        }
    }
    database_js_1.db.prepare('DELETE FROM photos WHERE id = ?').run(photoId);
    return res.json({ success: true, message: 'Фотография удалена' });
});
