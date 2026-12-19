"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.profileRouter = void 0;
const express_1 = require("express");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const database_js_1 = require("../db/database.js");
const botService_js_1 = require("../services/botService.js");
const decodeDataUrl_js_1 = require("../utils/decodeDataUrl.js");
exports.profileRouter = (0, express_1.Router)();
exports.profileRouter.post('/avatar', async (req, res) => {
    const { userId, avatarBase64 } = req.body;
    if (!userId || !avatarBase64) {
        return res.status(400).json({ error: 'Параметры userId и avatarBase64 обязательны' });
    }
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user)
        return res.status(404).json({ error: 'Пользователь не найден' });
    try {
        const fs = await import('fs');
        const path = await import('path');
        const uploadsDir = path.resolve(process.cwd(), 'uploads/avatars');
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }
        const { buffer, mime } = (0, decodeDataUrl_js_1.decodeDataUrl)(avatarBase64);
        const ext = mime.includes('png') ? 'png' : 'jpg';
        const filename = `avatar_${user.id}_${Date.now()}.${ext}`;
        const filePath = path.join(uploadsDir, filename);
        fs.writeFileSync(filePath, buffer);
        const avatarUrl = `/uploads/avatars/${filename}`;
        database_js_1.db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, user.id);
        const updatedUser = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
        return res.json({ success: true, user: updatedUser });
    }
    catch (err) {
        console.error('Error saving avatar:', err);
        return res.status(500).json({ error: 'Ошибка сохранения фото' });
    }
});
exports.profileRouter.get('/me', (req, res) => {
    const userId = req.query.userId ? Number(req.query.userId) : null;
    if (!userId) {
        return res.status(400).json({ error: 'Не указан ID пользователя' });
    }
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
    }
    // Get list of referrals invited by this user (strictly only residents who completed questionnaire)
    const referrals = database_js_1.db.prepare(`
    SELECT id, first_name, last_name, full_name, niche, avatar_url, contact, username, created_at
    FROM users 
    WHERE referred_by_id = ? 
      AND onboarding_completed = 1 
      AND TRIM(COALESCE(requests, '')) != '' 
      AND TRIM(COALESCE(offers, '')) != ''
    ORDER BY created_at DESC
  `).all(userId);
    // Get bonus transactions history
    const transactions = database_js_1.db.prepare(`
    SELECT id, amount, reason, type, created_at 
    FROM bonus_transactions 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT 20
  `).all(userId);
    const botUsername = (0, botService_js_1.getBotUsername)();
    const tgReferralLink = `https://t.me/${botUsername}?start=ref_${user.id}`;
    const publicBaseUrl = (process.env.APP_URL || process.env.WEBAPP_URL || 'https://pikniki-sochi.ru').replace(/\/$/, '');
    const webReferralLink = `${publicBaseUrl}/?ref=${user.id}`;
    // Отдельный подсчёт по 3 офферам
    const refCountRow = database_js_1.db.prepare(`
    SELECT count(*) as c FROM users
    WHERE referred_by_id = ? AND onboarding_completed = 1 AND (referral_source IS NULL OR referral_source = 'ref')
  `).get(userId);
    const certCountRow = database_js_1.db.prepare(`
    SELECT count(*) as c FROM users
    WHERE referred_by_id = ? AND onboarding_completed = 1 AND referral_source = 'cert'
  `).get(userId);
    const certBoughtRow = database_js_1.db.prepare(`
    SELECT count(DISTINCT p.user_id) as c
    FROM pack_purchases p
    JOIN users u ON u.id = p.user_id
    WHERE u.referred_by_id = ? AND p.status = 'confirmed'
  `).get(userId);
    const raffleRefRow = database_js_1.db.prepare(`
    SELECT count(*) as c FROM users
    WHERE referred_by_id = ? AND onboarding_completed = 1 AND referral_source = 'raffle'
  `).get(userId);
    const raffleTicketsRow = database_js_1.db.prepare(`
    SELECT count(*) as c FROM raffle_vip_tickets
    WHERE user_id = ? AND type = 'referral'
  `).get(userId);
    return res.json({
        user: {
            ...user,
            in_discipline_game: Boolean(user.in_discipline_game),
            has_car: Boolean(user.has_car),
            ready_for_podcast: Boolean(user.ready_for_podcast),
            ready_to_grill: Boolean(user.ready_to_grill),
            ready_to_host: Boolean(user.ready_to_host),
            can_organize: Boolean(user.can_organize),
            ready_to_ambassador: Boolean(user.ready_to_ambassador),
            open_to_networking: user.open_to_networking !== 0,
            is_blogger: Boolean(user.is_blogger),
            notifications_enabled: user.notifications_enabled !== 0,
            status_1: Boolean(user.status_1),
            status_2: Boolean(user.status_2),
            status_3: Boolean(user.status_3)
        },
        referrals,
        transactions,
        referralLinks: {
            telegram: tgReferralLink,
            web: webReferralLink,
            ref: {
                telegram: tgReferralLink,
                web: webReferralLink
            },
            cert: {
                telegram: `https://t.me/${botUsername}?start=cert_${user.id}`,
                web: `${publicBaseUrl}/?ref=cert_${user.id}`
            },
            raffle: {
                telegram: `https://t.me/${botUsername}?start=raffle_${user.id}`,
                web: `${publicBaseUrl}/?ref=raffle_${user.id}`
            }
        },
        offerStats: {
            ref: refCountRow?.c || 0,
            cert: certCountRow?.c || 0,
            certBought: certBoughtRow?.c || 0,
            raffle: raffleRefRow?.c || 0,
            raffleTickets: raffleTicketsRow?.c || 0,
            totalReferrals: referrals.length
        }
    });
});
exports.profileRouter.put('/update', (req, res) => {
    const { userId, first_name, last_name, niche, requests, offers, contact, has_car, car_status, car_details, ready_for_podcast, ready_to_grill, ready_to_host, can_organize, ready_to_ambassador, open_to_networking, notifications_enabled, is_blogger } = req.body;
    if (!userId) {
        return res.status(400).json({ error: 'Не указан ID пользователя' });
    }
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
    }
    // Validate fields if provided
    const errors = {};
    if (first_name !== undefined && (!first_name || typeof first_name !== 'string' || first_name.trim().length < 2)) {
        errors.first_name = 'Поле «Имя» должно содержать минимум 2 символа';
    }
    if (last_name !== undefined && (!last_name || typeof last_name !== 'string' || last_name.trim().length < 2)) {
        errors.last_name = 'Поле «Фамилия» должно содержать минимум 2 символа';
    }
    if (niche !== undefined && (!niche || typeof niche !== 'string' || niche.trim().length < 2)) {
        errors.niche = 'Поле «Сфера деятельности / Ниша» должно содержать минимум 2 символа (например: IT, AI, PR)';
    }
    if (requests !== undefined && (!requests || typeof requests !== 'string' || requests.trim().length < 5)) {
        errors.requests = 'Поле «Мой запрос» должно содержать минимум 5 символов';
    }
    if (offers !== undefined && (!offers || typeof offers !== 'string' || offers.trim().length < 5)) {
        errors.offers = 'Поле «Мое предложение / Чем полезен» должно содержать минимум 5 символов';
    }
    if (contact !== undefined && (!contact || typeof contact !== 'string' || contact.trim().length < 3)) {
        errors.contact = 'Поле «Контакт» должно содержать минимум 3 символа';
    }
    if (Object.keys(errors).length > 0) {
        return res.status(400).json({
            error: 'Проверьте правильность заполнения полей',
            details: errors
        });
    }
    const cleanFirst = (first_name || '').trim();
    const cleanLast = (last_name || '').trim();
    const cleanFullName = `${cleanFirst} ${cleanLast}`.trim();
    let carStatusVal = car_status;
    let hasCarInt = undefined;
    if (car_status !== undefined) {
        hasCarInt = car_status === 'driver' ? 1 : 0;
    }
    else if (has_car !== undefined) {
        hasCarInt = has_car === true || has_car === 1 ? 1 : 0;
        carStatusVal = hasCarInt ? 'driver' : 'none';
    }
    const podcastInt = ready_for_podcast !== undefined ? (ready_for_podcast === true || ready_for_podcast === 1 ? 1 : 0) : null;
    const grillInt = ready_to_grill !== undefined ? (ready_to_grill === true || ready_to_grill === 1 ? 1 : 0) : null;
    const hostInt = ready_to_host !== undefined ? (ready_to_host === true || ready_to_host === 1 ? 1 : 0) : null;
    const organizeInt = can_organize !== undefined ? (can_organize === true || can_organize === 1 ? 1 : 0) : null;
    const ambassadorInt = ready_to_ambassador !== undefined ? (ready_to_ambassador === true || ready_to_ambassador === 1 ? 1 : 0) : null;
    const openNetworkingInt = open_to_networking !== undefined ? (open_to_networking === true || open_to_networking === 1 ? 1 : 0) : null;
    const notifInt = notifications_enabled !== undefined ? (notifications_enabled === true || notifications_enabled === 1 ? 1 : 0) : null;
    const bloggerInt = is_blogger !== undefined ? (is_blogger === true || is_blogger === 1 || is_blogger === '1' ? 1 : 0) : null;
    database_js_1.db.prepare(`
    UPDATE users 
    SET first_name = COALESCE(NULLIF(?, ''), first_name),
        last_name = COALESCE(NULLIF(?, ''), last_name),
        full_name = COALESCE(NULLIF(?, ''), full_name),
        niche = COALESCE(NULLIF(?, ''), niche),
        requests = COALESCE(NULLIF(?, ''), requests),
        offers = COALESCE(NULLIF(?, ''), offers),
        contact = COALESCE(NULLIF(?, ''), contact),
        has_car = COALESCE(?, has_car),
        car_status = COALESCE(?, car_status),
        car_details = COALESCE(?, car_details),
        ready_for_podcast = COALESCE(?, ready_for_podcast),
        ready_to_grill = COALESCE(?, ready_to_grill),
        ready_to_host = COALESCE(?, ready_to_host),
        can_organize = COALESCE(?, can_organize),
        ready_to_ambassador = COALESCE(?, ready_to_ambassador),
        open_to_networking = COALESCE(?, open_to_networking),
        notifications_enabled = COALESCE(?, notifications_enabled),
        is_blogger = COALESCE(?, is_blogger)
    WHERE id = ?
  `).run(cleanFirst, cleanLast, cleanFullName, (niche || '').trim(), (requests || '').trim(), (offers || '').trim(), (contact || '').trim(), hasCarInt, carStatusVal, car_details !== undefined ? car_details.trim() : null, podcastInt, grillInt, hostInt, organizeInt, ambassadorInt, openNetworkingInt, notifInt, bloggerInt, userId);
    let updated = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    // User switched to blogger (without automatic 1000 bonus)
    if (bloggerInt === 1 && !user.blogger_bonus_awarded) {
        database_js_1.db.prepare(`
      UPDATE users 
      SET blogger_bonus_awarded = 1
      WHERE id = ?
    `).run(userId);
        updated = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        (0, botService_js_1.notifyAdminsNewBlogger)(updated).catch(err => console.warn('Admin notify blogger error:', err));
    }
    return res.json({ success: true, user: updated });
});
/**
 * 3. Send Promo Video with User Referral Links to User's PM in Bot
 */
exports.profileRouter.post('/send-promo-video', async (req, res) => {
    const { userId } = req.body;
    if (!userId)
        return res.status(400).json({ error: 'Не указан ID пользователя' });
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user || !user.telegram_id) {
        return res.status(400).json({ error: 'Telegram аккаунт не привязан к профилю' });
    }
    const { sendPromoVideoToUser } = await import('../services/botService.js');
    const ok = await sendPromoVideoToUser(user.telegram_id, user.id, user.full_name);
    if (ok) {
        return res.json({ success: true, message: 'Промо-видео с вашей ссылкой отправлено в бот!' });
    }
    else {
        return res.status(500).json({ error: 'Не удалось отправить видео в бот' });
    }
});
/**
 * 4. Broadcast message to all my invited referrals
 */
exports.profileRouter.post('/referral-broadcast', async (req, res) => {
    const { userId, text } = req.body;
    if (!userId || !text || typeof text !== 'string' || text.trim().length < 3) {
        return res.status(400).json({ error: 'Текст сообщения должен содержать от 3 символов' });
    }
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user)
        return res.status(404).json({ error: 'Пользователь не найден' });
    const referrals = database_js_1.db.prepare(`
    SELECT telegram_id FROM users 
    WHERE referred_by_id = ? AND telegram_id IS NOT NULL
  `).all(userId);
    if (referrals.length === 0) {
        return res.status(400).json({ error: 'У вас пока нет приглашенных резидентов с активным Telegram' });
    }
    const { broadcastToRecipients } = await import('../services/botService.js');
    const tgIds = referrals.map(r => r.telegram_id);
    const formattedText = `📢 <b>Сообщение от резидента ${user.full_name}:</b>\n\n${text.trim()}`;
    const report = await broadcastToRecipients(tgIds, formattedText);
    return res.json({ success: true, report });
});
/**
 * 5. Record Share Event for Analytics (Task 173)
 */
exports.profileRouter.post('/record-share', (req, res) => {
    const userId = req.body.userId ? Number(req.body.userId) : null;
    if (userId) {
        try {
            database_js_1.db.prepare('UPDATE users SET share_count = COALESCE(share_count, 0) + 1 WHERE id = ?').run(userId);
        }
        catch { }
    }
    return res.json({ success: true });
});
/**
 * Прокси аватарок Telegram: в webview они грузятся, в обычном браузере/PWA — часто нет.
 * Качаем оригинал на сервере, кэшируем на 7 дней и отдаём как обычный статик.
 */
exports.profileRouter.get('/avatar/:userId', async (req, res) => {
    const userId = Number(req.params.userId);
    if (!userId)
        return res.status(400).json({ error: 'Не указан пользователь' });
    const user = database_js_1.db.prepare('SELECT avatar_url FROM users WHERE id = ?').get(userId);
    const source = String(user?.avatar_url || '');
    if (!source.includes('t.me/i/userpic/')) {
        return res.status(404).json({ error: 'Аватар недоступен' });
    }
    const cacheDir = path_1.default.resolve(process.cwd(), 'media/avatars');
    if (!fs_1.default.existsSync(cacheDir))
        fs_1.default.mkdirSync(cacheDir, { recursive: true });
    const cacheFile = path_1.default.join(cacheDir, `${userId}.jpg`);
    const WEEK_MS = 7 * 24 * 3600 * 1000;
    const cachedFresh = fs_1.default.existsSync(cacheFile) && Date.now() - fs_1.default.statSync(cacheFile).mtimeMs < WEEK_MS;
    if (!cachedFresh) {
        try {
            const r = await fetch(source, { redirect: 'follow' });
            if (!r.ok)
                throw new Error(`upstream ${r.status}`);
            const buf = Buffer.from(await r.arrayBuffer());
            if (buf.length < 200)
                throw new Error('upstream too small');
            const probe = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase();
            if (probe.startsWith('<!doctype html') || probe.startsWith('<html')) {
                throw new Error('upstream returned html');
            }
            fs_1.default.writeFileSync(cacheFile, buf);
        }
        catch (err) {
            if (!fs_1.default.existsSync(cacheFile)) {
                // нет кэша и качать не удалось — пусть браузер сам попробует оригинал
                return res.redirect(source);
            }
        }
    }
    res.setHeader('Cache-Control', 'public, max-age=604800');
    // Telegram отдаёт и JPEG, и SVG-плейсхолдеры (инициалы) — тип определяем по байтам,
    // иначе SVG, отданный как image/jpeg, браузер показывает битой картинкой.
    const bytes = fs_1.default.readFileSync(cacheFile);
    let type = 'image/jpeg';
    const head = bytes.subarray(0, 200).toString('utf8').trimStart();
    if (head.startsWith('<?xml') || head.startsWith('<svg'))
        type = 'image/svg+xml';
    else if (bytes[0] === 0x89 && bytes[1] === 0x50)
        type = 'image/png';
    else if (bytes[0] === 0x47 && bytes[1] === 0x49)
        type = 'image/gif';
    res.type(type);
    return res.send(bytes);
});
/**
 * Передача PNC другому участнику клуба
 */
exports.profileRouter.post('/transfer-pnc', async (req, res) => {
    const fromUserId = Number(req.body.userId);
    const amount = Math.floor(Number(req.body.amount));
    const handle = String(req.body.toUsername || '').trim().replace(/^@/, '').toLowerCase();
    if (!fromUserId)
        return res.status(400).json({ error: 'Не указан отправитель' });
    if (!handle)
        return res.status(400).json({ error: 'Укажите участника (@username)' });
    if (!amount || amount < 1)
        return res.status(400).json({ error: 'Сумма должна быть больше нуля' });
    if (amount > 100000)
        return res.status(400).json({ error: 'Слишком большая сумма за раз' });
    const sender = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(fromUserId);
    if (!sender)
        return res.status(404).json({ error: 'Пользователь не найден' });
    const available = Math.min(sender.pnc_balance || 0, sender.bonus_balance || 0);
    if (available < amount) {
        return res.status(400).json({ error: `Недостаточно PNC: доступно ${available}` });
    }
    const recipient = database_js_1.db.prepare(`
    SELECT * FROM users
    WHERE LOWER(REPLACE(COALESCE(username, ''), '@', '')) = ? AND id != ?
    LIMIT 1
  `).get(handle, fromUserId);
    if (!recipient)
        return res.status(404).json({ error: 'Участник с таким username не найден' });
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    try {
        database_js_1.db.transaction(() => {
            // В этом приложении PNC и бонусы — одна валюта (любое начисление трогает оба поля),
            // поэтому перевод списываем/начисляем синхронно, чтобы балансы не разъезжались.
            database_js_1.db.prepare('UPDATE users SET pnc_balance = pnc_balance - ?, bonus_balance = bonus_balance - ? WHERE id = ?')
                .run(amount, amount, sender.id);
            database_js_1.db.prepare('UPDATE users SET pnc_balance = pnc_balance + ?, bonus_balance = bonus_balance + ? WHERE id = ?')
                .run(amount, amount, recipient.id);
            database_js_1.db.prepare(`
        INSERT INTO bonus_transactions (user_id, amount, reason, type)
        VALUES (?, ?, ?, 'pnc_transfer_out')
      `).run(sender.id, -amount, `Перевод PNC участнику @${recipient.username || recipient.id}`);
            database_js_1.db.prepare(`
        INSERT INTO bonus_transactions (user_id, amount, reason, type)
        VALUES (?, ?, ?, 'pnc_transfer_in')
      `).run(recipient.id, amount, `Перевод PNC от ${sender.full_name || 'участника'}`);
        })();
    }
    catch (err) {
        console.error('PNC transfer failed:', err);
        return res.status(400).json({ error: 'Не удалось выполнить перевод' });
    }
    const bot = (0, botService_js_1.getBotInstance)();
    if (bot && recipient.telegram_id && !String(recipient.telegram_id).startsWith('web_')) {
        try {
            await bot.api.sendMessage(recipient.telegram_id, `💸 <b>Вам перевели PNC!</b>\n\n` +
                `<b>${sender.full_name || 'Участник клуба'}</b> перевёл вам <b>${amount.toLocaleString('ru-RU')} PNC</b>.\n` +
                `Ваш баланс: <b>${(recipient.pnc_balance || 0) + amount}</b> PNC.`, { parse_mode: 'HTML' });
        }
        catch (e) {
            console.warn('Could not notify recipient about PNC transfer:', e);
        }
    }
    const freshSender = database_js_1.db.prepare('SELECT pnc_balance, bonus_balance FROM users WHERE id = ?').get(fromUserId);
    return res.json({
        success: true,
        sent: amount,
        to: recipient.full_name || `@${recipient.username}`,
        balance: freshSender?.pnc_balance || 0,
        bonus_balance: freshSender?.bonus_balance || 0,
        message: `Переведено ${amount} PNC участнику ${recipient.full_name || '@' + recipient.username}`
    });
});
