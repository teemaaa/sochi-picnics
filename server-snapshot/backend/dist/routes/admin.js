"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRouter = void 0;
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const database_js_1 = require("../db/database.js");
const botService_js_1 = require("../services/botService.js");
const bonusService_js_1 = require("../services/bonusService.js");
const decodeDataUrl_js_1 = require("../utils/decodeDataUrl.js");
const broadcastScheduler_js_1 = require("../services/broadcastScheduler.js");
const adminEvents_js_1 = require("../services/adminEvents.js");
exports.adminRouter = (0, express_1.Router)();
// Middleware: Verify Admin Access
function requireAdmin(req, res, next) {
    const adminUsernames = (process.env.ADMIN_USERNAMES || '')
        .split(',')
        .map(u => u.trim().replace(/^@/, '').toLowerCase())
        .filter(Boolean);
    const userId = req.headers['x-user-id'] || req.query.adminId || req.body.adminId;
    const username = req.headers['x-username'] || req.query.adminUsername || req.body.adminUsername;
    if (username && adminUsernames.includes(String(username).toLowerCase().replace(/^@/, ''))) {
        return next();
    }
    if (userId) {
        const user = database_js_1.db.prepare('SELECT role, username FROM users WHERE id = ?').get(userId);
        if (user && (user.role === 'admin' || (user.username && adminUsernames.includes(user.username.toLowerCase())))) {
            return next();
        }
    }
    // Allow for demo / first admin access if header is set
    if (req.headers['x-admin-pass'] === 'admin_secret') {
        return next();
    }
    return res.status(403).json({ error: 'Доступ разрешен только администраторам клуба' });
}
exports.adminRouter.use(requireAdmin);
// Human-readable audience titles for broadcast archive/schedules
const AUDIENCE_TITLES = {
    all: 'Все участники с анкетой',
    all_raw: 'Все в боте',
    no_onboarding: 'Только без анкеты',
    attended: 'Посетившие пикники',
    not_attended: 'Еще не посещали',
    date: 'Участники даты',
    folder: 'Участники CRM папки',
    drivers: 'Водители на авто',
    podcast: 'Готовые к подкасту',
    ambassadors: 'Амбассадоры',
    ingame: 'Участники игры «Марафон»',
    partner_attended: 'Клиенты от партнёров (были на мероприятии)',
    partner_not_attended: 'Клиенты от партнёров (ещё не были на мероприятии)'
};
function resolveAudienceTitle(audience, opts = {}) {
    let base = AUDIENCE_TITLES[audience] || 'Выбранная аудитория';
    if (audience === 'folder' && opts.folderId) {
        const f = database_js_1.db.prepare('SELECT name FROM folders WHERE id = ?').get(Number(opts.folderId));
        if (f?.name)
            base = `CRM-папка «${f.name}»`;
    }
    // Ignore raw audience keys sent by clients (e.g. "folder") — they are not human titles
    const given = opts.audienceTitle && opts.audienceTitle !== audience ? opts.audienceTitle : null;
    return given || base;
}
/**
 * 1. Get All Bookings for Review (Pending & Confirmed)
 */
exports.adminRouter.get('/bookings', (_req, res) => {
    const bookings = database_js_1.db.prepare(`
    SELECT b.id, b.event_id, b.user_id, b.payment_method, b.receipt_url, b.status, b.created_at,
           b.ticket_count, b.amount_rub, b.second_guest_name, b.second_guest_user_id, b.rejection_reason,
           COALESCE(u.full_name, 'Пользователь #' || b.user_id) as user_name,
           COALESCE(u.contact, '@' || COALESCE(u.username, 'user')) as user_contact,
           u.username as user_username, u.avatar_url,
           COALESCE(e.title, 'Банный Нетворкинг') as event_title,
           COALESCE(e.date, '—') as event_date,
           COALESCE(e.price_rub, 990) as event_price
    FROM bookings b
    LEFT JOIN users u ON b.user_id = u.id
    LEFT JOIN events e ON b.event_id = e.id
    ORDER BY CASE WHEN b.status IN ('pending_verification', 'pending') THEN 0 ELSE 1 END, b.created_at DESC
  `).all();
    return res.json({ bookings });
});
/**
 * 2. Approve Booking with Partner Multi-Level Bonuses
 */
exports.adminRouter.post('/bookings/:id/approve', async (req, res) => {
    const bookingId = Number(req.params.id);
    const secondGuestUserId = Number(req.body?.secondGuestUserId);
    try {
        // Admin can say who the second ticket is for while approving the payment
        if (secondGuestUserId) {
            const current = database_js_1.db.prepare('SELECT second_guest_user_id FROM bookings WHERE id = ?').get(bookingId);
            if (current && !current.second_guest_user_id) {
                const attached = await (0, bonusService_js_1.setSecondGuest)(bookingId, secondGuestUserId);
                if (attached?.error) {
                    return res.status(400).json({ error: attached.error });
                }
            }
        }
        await (0, bonusService_js_1.approveBookingAndProcessBonuses)(bookingId);
        return res.json({ success: true, message: 'Оплата успешно подтверждена' });
    }
    catch (err) {
        console.error('Approve error in admin:', err);
        return res.status(400).json({ error: err?.message || 'Ошибка подтверждения оплаты' });
    }
});
/**
 * 2b. Исправить количество билетов в брони (оплату не закрываем).
 * Сумма пересчитывается по цене события; для бонусной/розыгрышной брони остаётся 0.
 */
exports.adminRouter.post('/bookings/:id/tickets', (req, res) => {
    const bookingId = Number(req.params.id);
    const ticketCount = Number(req.body?.ticketCount);
    if (!Number.isInteger(ticketCount) || ticketCount < 1) {
        return res.status(400).json({ error: 'Количество билетов должно быть не меньше 1' });
    }
    const booking = database_js_1.db.prepare(`
    SELECT b.*, COALESCE(e.price_rub, 990) as price_rub
    FROM bookings b
    LEFT JOIN events e ON e.id = b.event_id
    WHERE b.id = ?
  `).get(bookingId);
    if (!booking)
        return res.status(404).json({ error: 'Бронь не найдена' });
    const oldAmount = Number(booking.amount_rub) || 0;
    const amountRub = oldAmount > 0 ? ticketCount * (Number(booking.price_rub) || 990) : 0;
    database_js_1.db.prepare('UPDATE bookings SET ticket_count = ?, amount_rub = ? WHERE id = ?')
        .run(ticketCount, amountRub, bookingId);
    return res.json({ success: true, ticket_count: ticketCount, amount_rub: amountRub });
});
/**
 * 3. Reject Booking with Custom Reason
 */
exports.adminRouter.post('/bookings/:id/reject', async (req, res) => {
    const bookingId = Number(req.params.id);
    const { reason } = req.body;
    const cleanReason = (reason || '').trim() || 'Квитанция не прошла проверку';
    const booking = database_js_1.db.prepare(`
    SELECT b.*, u.telegram_id, e.title as event_title, e.date as event_date
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    JOIN events e ON b.event_id = e.id
    WHERE b.id = ?
  `).get(bookingId);
    if (booking) {
        database_js_1.db.prepare("UPDATE bookings SET status = 'rejected', rejection_reason = ? WHERE id = ?").run(cleanReason, bookingId);
        const bot = (0, botService_js_1.getBotInstance)();
        if (bot && booking.telegram_id) {
            try {
                await bot.api.sendMessage(booking.telegram_id, `❌ <b>Ваша квитанция на ${booking.event_title} (${booking.event_date}) отклонена.</b>\n\n` +
                    `<b>Причина:</b> ${cleanReason}\n\n` +
                    `Пожалуйста, проверьте перевод или свяжитесь с организатором @Olegkabakov для уточнения.`, { parse_mode: 'HTML' });
            }
            catch { }
        }
    }
    return res.json({ success: true, message: 'Заявка отклонена' });
});
/**
 * 3b. Special offer packs — «10 проходок за 2 990 ₽» (при подтверждении: 11 000 бонусов)
 */
exports.adminRouter.get('/packs', (_req, res) => {
    const packs = database_js_1.db.prepare(`
    SELECT p.*,
           COALESCE(u.full_name, 'Пользователь #' || p.user_id) as user_name,
           COALESCE(u.contact, '@' || COALESCE(u.username, 'user')) as user_contact,
           u.telegram_id, u.avatar_url, u.username, u.niche,
           COALESCE(u.pnc_balance, 0) as user_pnc_balance,
           COALESCE(u.bonus_balance, 0) as user_bonus_balance
    FROM pack_purchases p
    LEFT JOIN users u ON u.id = p.user_id
    ORDER BY CASE WHEN p.status IN ('pending_verification', 'pending') THEN 0 ELSE 1 END,
             datetime(p.created_at) DESC
    LIMIT 100
  `).all();
    return res.json({ packs });
});
exports.adminRouter.post('/packs/:id/approve', async (req, res) => {
    const packId = Number(req.params.id);
    const pack = database_js_1.db.prepare('SELECT * FROM pack_purchases WHERE id = ?').get(packId);
    if (!pack) {
        return res.status(404).json({ error: 'Заявка по пакету не найдена' });
    }
    if (pack.status === 'confirmed') {
        return res.json({ success: true, message: 'Пакет уже подтверждён ранее', already: true });
    }
    const bonuses = Number(pack.bonuses_awarded) || 11000;
    database_js_1.db.prepare(`
    UPDATE users 
    SET bonus_balance = bonus_balance + ?, pnc_balance = pnc_balance + ?
    WHERE id = ?
  `).run(bonuses, bonuses, pack.user_id);
    database_js_1.db.prepare(`
    INSERT INTO bonus_transactions (user_id, amount, reason, type)
    VALUES (?, ?, ?, 'pack_purchase')
  `).run(pack.user_id, bonuses, `Спецпредложение: пакет ${pack.passes_count} проходок за ${pack.amount_rub} ₽ (+1 проходка в подарок)`);
    database_js_1.db.prepare(`
    UPDATE pack_purchases 
    SET status = 'confirmed', confirmed_at = CURRENT_TIMESTAMP, rejection_reason = NULL
    WHERE id = ?
  `).run(packId);
    const bot = (0, botService_js_1.getBotInstance)();
    const buyer = database_js_1.db.prepare('SELECT id, telegram_id, full_name, referred_by_id FROM users WHERE id = ?').get(pack.user_id);
    if (bot && buyer?.telegram_id && !String(buyer.telegram_id).startsWith('web_')) {
        try {
            await bot.api.sendMessage(buyer.telegram_id, `🔥 <b>Спецпредложение подтверждено!</b>\n\n` +
                `Пакет «${pack.passes_count} проходок за ${Number(pack.amount_rub).toLocaleString('ru-RU')} ₽» активирован.\n` +
                `🎁 Начислено <b>${bonuses.toLocaleString('ru-RU')} бонусов</b> — этого хватает на ${Math.floor(bonuses / 1000)} посещений.\n\n` +
                `Бонусами можно оплатить и проходку другому участнику: при записи выберите «${pack.passes_count > 1 ? 'количество билетов' : 'второго участника'}».\n` +
                `До встречи на пикниках!`, { parse_mode: 'HTML' });
        }
        catch (err) {
            console.warn('Could not notify buyer about pack approval:', err);
        }
    }
    // Начисление +1 000 бонусов пригласившему за покупку сертификата другом
    // (в сумме со 100 бонусами за регистрацию получается 1 100 бонусов)
    if (buyer?.referred_by_id && buyer.referred_by_id !== buyer.id) {
        try {
            const existingPackBonus = database_js_1.db.prepare(`
        SELECT id FROM bonus_transactions
        WHERE user_id = ? AND type = 'referral_pack' AND reason LIKE ?
      `).get(buyer.referred_by_id, `%ID: ${buyer.id}%`);
            if (!existingPackBonus) {
                database_js_1.db.prepare(`
          UPDATE users
          SET bonus_balance = bonus_balance + 1000, pnc_balance = pnc_balance + 1000
          WHERE id = ?
        `).run(buyer.referred_by_id);
                database_js_1.db.prepare(`
          INSERT INTO bonus_transactions (user_id, amount, reason, type)
          VALUES (?, 1000, ?, 'referral_pack')
        `).run(buyer.referred_by_id, `Бонус +1 000 PNC за покупку сертификата другом ${buyer.full_name || 'Резидент'} (ID: ${buyer.id})`);
                const inviter = database_js_1.db.prepare('SELECT telegram_id, bonus_balance FROM users WHERE id = ?').get(buyer.referred_by_id);
                if (bot && inviter?.telegram_id && !String(inviter.telegram_id).startsWith('web_')) {
                    await bot.api.sendMessage(inviter.telegram_id, `🎁 <b>Ваш приглашённый друг купил сертификат!</b>\n\n` +
                        `👤 <b>${buyer.full_name || 'Резидент'}</b> приобрёл пакет «11 посещений за 2 990 ₽».\n` +
                        `💰 Вам начислено <b>+1 000 бонусов</b> (итого 1 100 за друга вместе с регистрацией).\n` +
                        `💎 Ваш баланс: <b>${inviter.bonus_balance} PNC</b>`, { parse_mode: 'HTML' }).catch(() => { });
                }
            }
        }
        catch (err) {
            console.warn('Could not award referral pack bonus:', err);
        }
    }
    return res.json({ success: true, message: `Пакет подтверждён, начислено ${bonuses.toLocaleString('ru-RU')} бонусов` });
});
exports.adminRouter.post('/packs/:id/reject', async (req, res) => {
    const packId = Number(req.params.id);
    const cleanReason = String(req.body?.reason || '').trim() || 'Чек по пакету не прошёл проверку';
    const pack = database_js_1.db.prepare('SELECT * FROM pack_purchases WHERE id = ?').get(packId);
    if (pack) {
        database_js_1.db.prepare("UPDATE pack_purchases SET status = 'rejected', rejection_reason = ? WHERE id = ?")
            .run(cleanReason, packId);
        const bot = (0, botService_js_1.getBotInstance)();
        const buyer = database_js_1.db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(pack.user_id);
        if (bot && buyer?.telegram_id && !String(buyer.telegram_id).startsWith('web_')) {
            try {
                await bot.api.sendMessage(buyer.telegram_id, `❌ <b>Чек по спецпредложению отклонён.</b>\n\n<b>Причина:</b> ${cleanReason}\n\n` +
                    `Прикрепите чек ещё раз или свяжитесь с организатором @Olegkabakov.`, { parse_mode: 'HTML' });
            }
            catch { }
        }
    }
    return res.json({ success: true, message: 'Заявка по пакету отклонена' });
});
/**
 * 4. Events CRUD
 */
exports.adminRouter.get('/events', (_req, res) => {
    const events = database_js_1.db.prepare('SELECT * FROM events ORDER BY date ASC').all();
    return res.json({ events });
});
exports.adminRouter.post('/events', (req, res) => {
    const { title, date, time, location, description, capacity, price_rub, sbp_phone, sbp_bank, sbp_recipient } = req.body;
    if (!date) {
        return res.status(400).json({ error: 'Укажите дату пикника' });
    }
    const ins = database_js_1.db.prepare(`
    INSERT INTO events (
      title, date, time, location, description, capacity, price_rub,
      sbp_phone, sbp_bank, sbp_recipient, is_archived
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(title || 'Банный Пикник в Красной Поляне', date, time || '18:00 - 23:00', location || 'Красная Поляна, банный комплекс', description || 'Камерный банный выезд для предпринимателей и экспертов', Number(capacity) || 15, Number(price_rub) || 5000, sbp_phone || '+7 (928) 445-88-22', sbp_bank || 'Т-Банк / Сбербанк', sbp_recipient || 'Олег К.');
    const created = database_js_1.db.prepare('SELECT * FROM events WHERE id = ?').get(ins.lastInsertRowid);
    return res.json({ success: true, event: created });
});
exports.adminRouter.put('/events/:id', (req, res) => {
    const eventId = Number(req.params.id);
    const { title, date, time, location, description, capacity, price_rub, sbp_phone, sbp_bank, sbp_recipient, is_archived } = req.body;
    database_js_1.db.prepare(`
    UPDATE events 
    SET title = COALESCE(?, title),
        date = COALESCE(?, date),
        time = COALESCE(?, time),
        location = COALESCE(?, location),
        description = COALESCE(?, description),
        capacity = COALESCE(?, capacity),
        price_rub = COALESCE(?, price_rub),
        sbp_phone = COALESCE(?, sbp_phone),
        sbp_bank = COALESCE(?, sbp_bank),
        sbp_recipient = COALESCE(?, sbp_recipient),
        is_archived = COALESCE(?, is_archived)
    WHERE id = ?
  `).run(title, date, time, location, description, capacity, price_rub, sbp_phone, sbp_bank, sbp_recipient, is_archived, eventId);
    const updated = database_js_1.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    return res.json({ success: true, event: updated });
});
exports.adminRouter.delete('/events/:eventId/participants/:userId', (req, res) => {
    const eventId = Number(req.params.eventId);
    const userId = Number(req.params.userId);
    if (!eventId || !userId) {
        return res.status(400).json({ error: "Укажите eventId и userId" });
    }
    const bookingsForEvent = database_js_1.db.prepare("SELECT id, user_id, second_guest_user_id FROM bookings WHERE event_id = ?").all(eventId);
    for (const b of bookingsForEvent) {
        if (b.user_id === userId) {
            database_js_1.db.prepare("DELETE FROM partner_redemptions WHERE booking_id = ?").run(b.id);
            database_js_1.db.prepare("DELETE FROM booking_guests WHERE booking_id = ?").run(b.id);
            database_js_1.db.prepare("DELETE FROM bookings WHERE id = ?").run(b.id);
        } else {
            database_js_1.db.prepare("DELETE FROM booking_guests WHERE booking_id = ? AND user_id = ?").run(b.id, userId);
            if (b.second_guest_user_id === userId) {
                database_js_1.db.prepare("UPDATE bookings SET second_guest_user_id = NULL, second_guest_name = NULL WHERE id = ?").run(b.id);
            }
        }
    }
    return res.json({ success: true, message: "Участник удалён из списка мероприятия" });
});
exports.adminRouter.delete('/events/:id', (req, res) => {
    const eventId = Number(req.params.id);
    database_js_1.db.prepare('UPDATE events SET is_archived = 1 WHERE id = ?').run(eventId);
    return res.json({ success: true, message: 'Пикник архивирован' });
});
/**
 * 4b. Afisha & News — ручное управление разделами афиши из админки
 */
exports.adminRouter.get('/afisha-posts', (req, res) => {
    const kind = req.query.kind ? String(req.query.kind) : null;
    const posts = kind
        ? database_js_1.db.prepare(`
        SELECT * FROM afisha_posts WHERE COALESCE(kind,'event') = ?
        ORDER BY datetime(created_at) DESC LIMIT 100
      `).all(kind)
        : database_js_1.db.prepare(`
        SELECT * FROM afisha_posts ORDER BY datetime(created_at) DESC LIMIT 100
      `).all();
    return res.json({ posts });
});
exports.adminRouter.post('/afisha-posts', (req, res) => {
    const { title, content, event_date, price, location, photo_url, telegram_link, kind = 'event' } = req.body;
    const cleanTitle = String(title || '').trim();
    const cleanContent = String(content || '').trim();
    if (!cleanTitle && !cleanContent) {
        return res.status(400).json({ error: 'Нужно заполнить заголовок или текст' });
    }
    if (!['event', 'news'].includes(String(kind))) {
        return res.status(400).json({ error: 'Неизвестный раздел' });
    }
    const ins = database_js_1.db.prepare(`
    INSERT INTO afisha_posts (title, content, event_date, price, location, photo_url, telegram_link, kind, author_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Клуб Пикники Сочи')
  `).run(cleanTitle, cleanContent, String(event_date || '').trim() || null, String(price || '').trim() || null, String(location || '').trim() || null, String(photo_url || '').trim() || null, String(telegram_link || '').trim() || null, String(kind));
    return res.json({ success: true, id: Number(ins.lastInsertRowid), message: 'Опубликовано' });
});
exports.adminRouter.put('/afisha-posts/:id', (req, res) => {
    const postId = Number(req.params.id);
    const { title, content, event_date, price, location, photo_url, telegram_link, kind } = req.body;
    database_js_1.db.prepare(`
    UPDATE afisha_posts
    SET title = COALESCE(?, title),
        content = COALESCE(?, content),
        event_date = COALESCE(?, event_date),
        price = COALESCE(?, price),
        location = COALESCE(?, location),
        photo_url = COALESCE(?, photo_url),
        telegram_link = COALESCE(?, telegram_link),
        kind = COALESCE(?, kind)
    WHERE id = ?
  `).run(title !== undefined ? String(title).trim() : null, content !== undefined ? String(content).trim() : null, event_date !== undefined ? String(event_date).trim() || null : null, price !== undefined ? String(price).trim() || null : null, location !== undefined ? String(location).trim() || null : null, photo_url !== undefined ? String(photo_url).trim() || null : null, telegram_link !== undefined ? String(telegram_link).trim() || null : null, kind !== undefined ? String(kind) : null, postId);
    return res.json({ success: true, message: 'Изменения сохранены' });
});
exports.adminRouter.delete('/afisha-posts/:id', (req, res) => {
    const postId = Number(req.params.id);
    database_js_1.db.prepare('DELETE FROM afisha_posts WHERE id = ?').run(postId);
    return res.json({ success: true, message: 'Запись удалена' });
});
/**
 * 5. Run Raffle (Рандомайзер победителя бесплатной проходки)
 */
exports.adminRouter.post('/events/:id/raffle', async (req, res) => {
    const eventId = Number(req.params.id);
    const currentEvent = database_js_1.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    if (!currentEvent) {
        return res.status(404).json({ error: 'Событие не найдено' });
    }
    // Get all confirmed attendees for this event
    const attendees = database_js_1.db.prepare(`
    SELECT u.id, u.telegram_id, u.full_name, u.first_name, u.last_name, u.avatar_url, u.niche
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    WHERE b.event_id = ? AND b.status = 'confirmed'
  `).all(eventId);
    if (!attendees || attendees.length < 2) {
        return res.status(400).json({ error: 'Для проведения розыгрыша нужно минимум 2 подтвержденных участника' });
    }
    // Find the NEXT upcoming picnic event
    const nextEvent = database_js_1.db.prepare(`
    SELECT * FROM events 
    WHERE date > ? AND is_archived = 0 
    ORDER BY date ASC 
    LIMIT 1
  `).get(currentEvent.date);
    // Support clean re-raffle: if this event already had a raffle winner,
    // remove the previously awarded free ticket for the next event
    const previousWinnerId = currentEvent.raffle_winner_id;
    if (previousWinnerId && nextEvent) {
        database_js_1.db.prepare(`
      DELETE FROM bookings 
      WHERE event_id = ? AND user_id = ? AND payment_method = 'raffle_winner'
    `).run(nextEvent.id, previousWinnerId);
    }
    // Crypto-secure random index among current attendees
    const winnerIndex = crypto_1.default.randomInt(0, attendees.length);
    const winner = attendees[winnerIndex];
    // Save winner on current event
    database_js_1.db.prepare('UPDATE events SET raffle_winner_id = ? WHERE id = ?').run(winner.id, eventId);
    // If next event exists, automatically book winner for the next event!
    if (nextEvent) {
        const existingBooking = database_js_1.db.prepare(`
      SELECT * FROM bookings WHERE event_id = ? AND user_id = ?
    `).get(nextEvent.id, winner.id);
        if (!existingBooking) {
            database_js_1.db.prepare(`
        INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status)
        VALUES (?, ?, 'raffle_winner', NULL, 'confirmed')
      `).run(nextEvent.id, winner.id);
        }
        else {
            database_js_1.db.prepare("UPDATE bookings SET status = 'confirmed', payment_method = 'raffle_winner' WHERE id = ?").run(existingBooking.id);
        }
        // Send push notification to winner
        if (winner.telegram_id) {
            (0, botService_js_1.sendRaffleWinnerNotification)(winner.telegram_id, currentEvent.date, nextEvent.date)
                .catch(e => console.error('Failed to send raffle push:', e));
        }
    }
    return res.json({
        success: true,
        winner,
        nextEvent: nextEvent || null,
        message: `Победитель выбран: ${winner.full_name}! Проходка на следующий пикник начислена.`
    });
});
/**
 * 6. Users Management
 */
exports.adminRouter.get('/users', (_req, res) => {
    const users = database_js_1.db.prepare(`
    SELECT id, telegram_id, username, first_name, last_name, full_name, niche, contact,
           has_car, car_status, car_details, in_discipline_game, ready_for_podcast, ready_to_grill, ready_to_host, can_organize, ready_to_ambassador, is_blogger,
           bonus_balance, pnc_balance, status_1, status_2, status_3, status_network_master,
           attendance_streak, total_attended_baths, has_paid_visit, role,
           onboarding_completed, requests, offers, created_at,
           (
             SELECT COUNT(DISTINCT b.event_id) FROM bookings b
             WHERE b.status = 'confirmed'
               AND (b.user_id = users.id OR b.second_guest_user_id = users.id OR EXISTS (SELECT 1 FROM booking_guests bg WHERE bg.booking_id = b.id AND bg.user_id = users.id))
           ) as confirmed_events_count
    FROM users 
    ORDER BY CASE WHEN role = 'admin' THEN 1 WHEN role = 'moderator' THEN 2 ELSE 3 END, id ASC
  `).all();
    return res.json({
        users: users.map(u => ({
            ...u,
            is_blogger: Boolean(u.is_blogger),
            in_discipline_game: Boolean(u.in_discipline_game),
            has_car: Boolean(u.has_car),
            ready_for_podcast: Boolean(u.ready_for_podcast),
            ready_to_grill: Boolean(u.ready_to_grill),
            ready_to_host: Boolean(u.ready_to_host),
            can_organize: Boolean(u.can_organize),
            ready_to_ambassador: Boolean(u.ready_to_ambassador),
            status_1: Boolean(u.status_1),
            status_2: Boolean(u.status_2),
            status_3: Boolean(u.status_3),
            status_network_master: Boolean(u.status_network_master),
            visits_count: Math.max(Number(u.total_attended_baths || 0), Number(u.confirmed_events_count || 0))
        }))
    });
});
exports.adminRouter.post('/users/:id/role', (req, res) => {
    const userId = Number(req.params.id);
    const { role } = req.body;
    if (!['user', 'moderator', 'admin'].includes(role)) {
        return res.status(400).json({ error: 'Недопустимая роль. Доступны: user, moderator, admin' });
    }
    const target = database_js_1.db.prepare('SELECT id, role, full_name FROM users WHERE id = ?').get(userId);
    if (!target)
        return res.status(404).json({ error: 'Участник не найден' });
    database_js_1.db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, userId);
    return res.json({ success: true, role, message: `Роль участника ${target.full_name} изменена на ${role}` });
});
exports.adminRouter.post('/users/:id/adjust-bonus', (req, res) => {
    const userId = Number(req.params.id);
    const { amount, exactAmount, reason } = req.body;
    const current = database_js_1.db.prepare('SELECT id, bonus_balance, pnc_balance FROM users WHERE id = ?').get(userId);
    if (!current)
        return res.status(404).json({ error: 'Участник не найден' });
    let delta = 0;
    let newBalance = current.bonus_balance || 0;
    if (exactAmount !== undefined && exactAmount !== null) {
        newBalance = Math.max(0, Number(exactAmount));
        delta = newBalance - (current.bonus_balance || 0);
    }
    else {
        delta = Number(amount || 0);
        newBalance = Math.max(0, (current.bonus_balance || 0) + delta);
    }
    database_js_1.db.prepare(`
    UPDATE users SET bonus_balance = ?, pnc_balance = ? WHERE id = ?
  `).run(newBalance, newBalance, userId);
    database_js_1.db.prepare(`
    INSERT INTO bonus_transactions (user_id, amount, reason, type)
    VALUES (?, ?, ?, 'admin_adjustment')
  `).run(userId, delta, reason || 'Корректировка администратором');
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    return res.json({ success: true, user });
});
exports.adminRouter.post('/users/:id/toggle-discipline-game', (req, res) => {
    const userId = Number(req.params.id);
    const user = database_js_1.db.prepare('SELECT in_discipline_game FROM users WHERE id = ?').get(userId);
    if (!user)
        return res.status(404).json({ error: 'Пользователь не найден' });
    const newVal = user.in_discipline_game ? 0 : 1;
    database_js_1.db.prepare('UPDATE users SET in_discipline_game = ? WHERE id = ?').run(newVal, userId);
    return res.json({ success: true, in_discipline_game: newVal });
});
exports.adminRouter.delete('/users/:id', (req, res) => {
    const userId = Number(req.params.id);
    const target = database_js_1.db.prepare('SELECT id, full_name, role FROM users WHERE id = ?').get(userId);
    if (!target)
        return res.status(404).json({ error: 'Пользователь не найден' });
    if (target.role === 'admin') {
        return res.status(400).json({ error: 'Нельзя удалить учетную запись администратора' });
    }
    database_js_1.db.prepare('DELETE FROM bookings WHERE user_id = ?').run(userId);
    database_js_1.db.prepare('DELETE FROM reviews WHERE user_id = ?').run(userId);
    database_js_1.db.prepare('DELETE FROM photos WHERE user_id = ?').run(userId);
    database_js_1.db.prepare('DELETE FROM bonus_transactions WHERE user_id = ?').run(userId);
    database_js_1.db.prepare('DELETE FROM folder_members WHERE user_id = ?').run(userId);
    database_js_1.db.prepare('DELETE FROM user_notes WHERE author_id = ? OR target_user_id = ?').run(userId, userId);
    database_js_1.db.prepare('UPDATE users SET referred_by_id = NULL WHERE referred_by_id = ?').run(userId);
    database_js_1.db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    return res.json({ success: true, message: `Пользователь ${target.full_name} успешно удален` });
});
exports.adminRouter.post('/sync-discipline-game', async (_req, res) => {
    try {
        const { syncAllResidentsDisciplineGameStatus } = await import('../services/disciplineGameService.js');
        await syncAllResidentsDisciplineGameStatus();
        return res.json({ success: true, message: 'Статус участия в игре «Бог Дисциплины» синхронизирован' });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
/**
 * 7. Referral Analytics & Tracking Stats
 */
exports.adminRouter.get('/referrals-stats', (_req, res) => {
    // Only count invited users who actually completed onboarding with requests & offers
    const totalInvites = database_js_1.db.prepare(`
    SELECT count(*) as count 
    FROM users 
    WHERE referred_by_id IS NOT NULL 
      AND onboarding_completed = 1 
      AND TRIM(COALESCE(requests, '')) != '' 
      AND TRIM(COALESCE(offers, '')) != ''
  `).get()?.count || 0;
    const payingReferrals = database_js_1.db.prepare(`
    SELECT count(DISTINCT u.id) as count 
    FROM users u
    JOIN bookings b ON b.user_id = u.id
    WHERE u.referred_by_id IS NOT NULL 
      AND u.onboarding_completed = 1
      AND b.status = 'confirmed' 
      AND b.payment_method != 'raffle_winner'
  `).get()?.count || 0;
    // Inviters list with invite counts (strictly only verified completed invitees)
    const inviters = database_js_1.db.prepare(`
    SELECT u.id, u.full_name, u.username, u.avatar_url, u.bonus_balance, u.contact,
           u.niche, u.requests, u.offers, u.status_1, u.status_2, u.status_3,
           u.in_discipline_game, u.ready_for_podcast, u.has_car, u.car_status, u.car_details,
           COUNT(ref.id) as invitees_count
    FROM users u
    JOIN users ref ON ref.referred_by_id = u.id 
      AND ref.onboarding_completed = 1 
      AND TRIM(COALESCE(ref.requests, '')) != '' 
      AND TRIM(COALESCE(ref.offers, '')) != ''
    GROUP BY u.id
    ORDER BY invitees_count DESC, u.bonus_balance DESC
  `).all();
    // Attach detailed invitees to each inviter (strictly only verified residents)
    for (const inviter of inviters) {
        const invitees = database_js_1.db.prepare(`
      SELECT r.id, r.full_name, r.username, r.avatar_url, r.created_at, r.onboarding_completed, r.has_paid_visit,
             r.niche, r.requests, r.offers, r.contact, r.status_1, r.status_2, r.status_3,
             r.in_discipline_game, r.ready_for_podcast, r.has_car, r.car_status, r.car_details,
             (SELECT count(*) FROM bookings WHERE user_id = r.id AND status = 'confirmed' AND payment_method != 'raffle_winner') as confirmed_bookings_count
      FROM users r
      WHERE r.referred_by_id = ? 
        AND r.onboarding_completed = 1 
        AND TRIM(COALESCE(r.requests, '')) != '' 
        AND TRIM(COALESCE(r.offers, '')) != ''
      ORDER BY r.created_at DESC
    `).all(inviter.id);
        const paidInviteesCount = invitees.filter(i => i.has_paid_visit === 1 || i.confirmed_bookings_count > 0).length;
        inviter.paid_invitees_count = paidInviteesCount;
        inviter.conversion_rate = inviter.invitees_count > 0
            ? Number(((paidInviteesCount / inviter.invitees_count) * 100).toFixed(1))
            : 0;
        inviter.invitees = invitees.map(i => ({
            ...i,
            has_paid: i.has_paid_visit === 1 || i.confirmed_bookings_count > 0
        }));
    }
    const overallConversionRate = totalInvites > 0
        ? Number(((payingReferrals / totalInvites) * 100).toFixed(1))
        : 0;
    return res.json({
        total_invites: totalInvites,
        paying_referrals: payingReferrals,
        conversion_rate: overallConversionRate,
        inviters
    });
});
/**
 * 7b. Daily Revenue Dynamics & Manual Accounting
 */
exports.adminRouter.get('/finances/daily', (req, res) => {
    try {
        const from = req.query.from ? String(req.query.from) : '';
        const to = req.query.to ? String(req.query.to) : '';
        const rangeParams = [];
        if (from)
            rangeParams.push(from);
        if (to)
            rangeParams.push(to);
        const autoRange = `${from ? 'AND DATE(created_at) >= ?' : ''} ${to ? 'AND DATE(created_at) <= ?' : ''}`;
        const manualRange = `${from ? 'AND date >= ?' : ''} ${to ? 'AND date <= ?' : ''}`;
        // 1. Automated confirmed bookings grouped by day
        const autoDaily = database_js_1.db.prepare(`
      SELECT 
        DATE(created_at) as date,
        COUNT(id) as bookings_count,
        SUM(COALESCE(ticket_count, 1)) as tickets_count,
        SUM(COALESCE(amount_rub, COALESCE(ticket_count, 1) * 990)) as amount_rub
      FROM bookings 
      WHERE status = 'confirmed' 
        AND payment_method NOT IN ('bonus_1000', 'raffle_winner')
        ${autoRange}
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `).all(...rangeParams);
        // 2. Manual income & expense entries
        const manualEntries = database_js_1.db.prepare(`
      SELECT id, date, tickets_count, amount_rub, payment_method, description, created_at,
             COALESCE(kind, 'income') as kind, category
      FROM manual_finances
      WHERE 1=1 ${manualRange}
      ORDER BY date DESC, id DESC
    `).all(...rangeParams);
        const blankDay = (date) => ({
            date,
            auto_bookings_count: 0,
            auto_tickets_count: 0,
            auto_amount_rub: 0,
            manual_tickets_count: 0,
            manual_amount_rub: 0,
            expense_amount_rub: 0,
            income_amount_rub: 0,
            total_tickets: 0,
            total_amount_rub: 0,
            profit_rub: 0,
            manual_entries: [],
            expense_entries: []
        });
        const dailyMap = new Map();
        for (const a of autoDaily) {
            if (!a.date)
                continue;
            const day = blankDay(a.date);
            day.auto_bookings_count = Number(a.bookings_count) || 0;
            day.auto_tickets_count = Number(a.tickets_count) || 0;
            day.auto_amount_rub = Number(a.amount_rub) || 0;
            day.income_amount_rub = day.auto_amount_rub;
            day.total_tickets = day.auto_tickets_count;
            dailyMap.set(a.date, day);
        }
        for (const m of manualEntries) {
            const d = m.date;
            if (!dailyMap.has(d))
                dailyMap.set(d, blankDay(d));
            const day = dailyMap.get(d);
            const amount = Number(m.amount_rub) || 0;
            if (m.kind === 'expense') {
                day.expense_amount_rub += amount;
                day.expense_entries.push(m);
            }
            else {
                day.manual_tickets_count += Number(m.tickets_count) || 0;
                day.manual_amount_rub += amount;
                day.income_amount_rub += amount;
                day.total_tickets += Number(m.tickets_count) || 0;
                day.manual_entries.push(m);
            }
        }
        const dailyDynamics = Array.from(dailyMap.values())
            .map(day => ({
            ...day,
            total_amount_rub: day.income_amount_rub,
            profit_rub: day.income_amount_rub - day.expense_amount_rub
        }))
            .sort((a, b) => b.date.localeCompare(a.date));
        let totalRevenue = 0;
        let totalTickets = 0;
        let totalAutoAmount = 0;
        let totalManualAmount = 0;
        let totalAutoTickets = 0;
        let totalManualTickets = 0;
        let totalExpenses = 0;
        for (const day of dailyDynamics) {
            totalRevenue += day.income_amount_rub;
            totalTickets += day.total_tickets;
            totalAutoAmount += day.auto_amount_rub;
            totalManualAmount += day.manual_amount_rub;
            totalAutoTickets += day.auto_tickets_count;
            totalManualTickets += day.manual_tickets_count;
            totalExpenses += day.expense_amount_rub;
        }
        const expenseByCategory = database_js_1.db.prepare(`
      SELECT COALESCE(category, 'Без категории') as category, SUM(amount_rub) as total
      FROM manual_finances
      WHERE kind = 'expense' ${manualRange}
      GROUP BY COALESCE(category, 'Без категории')
      ORDER BY total DESC
    `).all(...rangeParams);
        const categories = database_js_1.db.prepare(`SELECT * FROM finance_categories ORDER BY kind ASC, name ASC`).all();
        return res.json({
            summary: {
                total_revenue: totalRevenue,
                total_tickets: totalTickets,
                total_auto_amount: totalAutoAmount,
                total_manual_amount: totalManualAmount,
                total_auto_tickets: totalAutoTickets,
                total_manual_tickets: totalManualTickets,
                total_expenses: totalExpenses,
                total_profit: totalRevenue - totalExpenses
            },
            categories,
            expense_by_category: expenseByCategory,
            daily: dailyDynamics
        });
    }
    catch (err) {
        console.error('Error fetching daily finances:', err);
        return res.status(500).json({ error: 'Ошибка получения статистики доходов' });
    }
});
exports.adminRouter.get('/finances/categories', (_req, res) => {
    const categories = database_js_1.db.prepare(`SELECT * FROM finance_categories ORDER BY kind ASC, name ASC`).all();
    return res.json({ categories });
});
exports.adminRouter.post('/finances/categories', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const kind = req.body?.kind === 'income' ? 'income' : 'expense';
    if (!name)
        return res.status(400).json({ error: 'Укажите название категории' });
    try {
        const info = database_js_1.db.prepare('INSERT INTO finance_categories (name, kind) VALUES (?, ?)').run(name, kind);
        const category = database_js_1.db.prepare('SELECT * FROM finance_categories WHERE id = ?').get(info.lastInsertRowid);
        return res.json({ success: true, category });
    }
    catch {
        return res.status(400).json({ error: 'Такая категория уже есть' });
    }
});
exports.adminRouter.delete('/finances/categories/:id', (req, res) => {
    database_js_1.db.prepare('DELETE FROM finance_categories WHERE id = ?').run(Number(req.params.id));
    return res.json({ success: true });
});
exports.adminRouter.post('/finances/manual', (req, res) => {
    try {
        const { date, tickets_count, amount_rub, payment_method, description, kind, category } = req.body;
        if (!date) {
            return res.status(400).json({ error: 'Дата обязательна' });
        }
        const entryKind = kind === 'expense' ? 'expense' : 'income';
        const tickets = entryKind === 'expense' ? 0 : (Number(tickets_count) || 1);
        const amount = Number(amount_rub) || 0;
        if (amount <= 0) {
            return res.status(400).json({ error: 'Укажите сумму больше нуля' });
        }
        const method = (payment_method || (entryKind === 'expense' ? 'Расход' : 'Наличные')).trim();
        const note = (description || '').trim();
        const cat = entryKind === 'expense' ? ((category || '').trim() || null) : null;
        const info = database_js_1.db.prepare(`
      INSERT INTO manual_finances (date, tickets_count, amount_rub, payment_method, description, kind, category)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(date, tickets, amount, method, note, entryKind, cat);
        const inserted = database_js_1.db.prepare('SELECT * FROM manual_finances WHERE id = ?').get(info.lastInsertRowid);
        return res.json({ success: true, entry: inserted });
    }
    catch (err) {
        console.error('Error creating manual finance entry:', err);
        return res.status(500).json({ error: 'Ошибка добавления записи о доходе' });
    }
});
exports.adminRouter.delete('/finances/manual/:id', (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!id)
            return res.status(400).json({ error: 'Неверный ID записи' });
        database_js_1.db.prepare('DELETE FROM manual_finances WHERE id = ?').run(id);
        return res.json({ success: true });
    }
    catch (err) {
        console.error('Error deleting manual finance entry:', err);
        return res.status(500).json({ error: 'Ошибка удаления записи' });
    }
});
/**
 * 8. Pending Bookings Count for Header Badge
 */
exports.adminRouter.get('/pending-count', (_req, res) => {
    const result = database_js_1.db.prepare(`
    SELECT
      (SELECT count(*) FROM bookings WHERE status IN ('pending_verification', 'pending')) as bookings,
      (SELECT count(*) FROM pack_purchases WHERE status IN ('pending_verification', 'pending')) as packs,
      (SELECT count(*) FROM partners WHERE status = 'pending') as partners
  `).get();
    const bookings = result?.bookings || 0;
    const packs = result?.packs || 0;
    const partners = result?.partners || 0;
    return res.json({
        count: bookings + packs + partners,
        bookings,
        packs,
        partners
    });
});
exports.adminRouter.get('/notifications/latest', (req, res) => {
    const since = Number(req.query.since) || 0;
    return res.json({ events: (0, adminEvents_js_1.getAdminEventsSince)(since) });
});
exports.adminRouter.get('/notifications/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    const unsub = (0, adminEvents_js_1.subscribeAdminEvents)((evt) => {
        res.write(`data: ${JSON.stringify(evt)}\n\n`);
    });
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => {
        clearInterval(ping);
        unsub();
    });
});
/**
 * 9. Advanced Broadcast Builder (Photo/Video + Formatted Text + Audience Filters)
 */
// Two-step broadcast: upload media once (with progress), get URL; then send a small JSON
exports.adminRouter.post('/broadcast/upload-media', async (req, res) => {
    const { mediaBase64, mediaType } = req.body;
    if (!mediaBase64 || typeof mediaBase64 !== 'string') {
        return res.status(400).json({ error: 'Файл не получен' });
    }
    try {
        const decoded = (0, decodeDataUrl_js_1.decodeDataUrl)(mediaBase64);
        let buffer = decoded.buffer;
        if (!buffer || buffer.length === 0) {
            return res.status(400).json({ error: 'Не удалось прочитать файл' });
        }
        const isVideo = mediaType === 'video' || decoded.mime.startsWith('video/');
        const ext = isVideo ? 'mp4' : decoded.mime.includes('png') ? 'png' : decoded.mime.includes('gif') ? 'gif' : 'jpg';
        if (isVideo) {
            const { compressWithFfmpeg } = await import('../services/ffmpegService.js');
            try {
                buffer = await compressWithFfmpeg(buffer, 'video');
            }
            catch (e) {
                console.error('upload-media compress failed, keeping original:', e);
            }
        }
        const dir = path_1.default.join(process.cwd(), 'uploads', 'broadcast');
        fs_1.default.mkdirSync(dir, { recursive: true });
        const fname = `bc_${Date.now()}_${crypto_1.default.randomBytes(3).toString('hex')}.${ext}`;
        fs_1.default.writeFileSync(path_1.default.join(dir, fname), buffer);
        return res.json({
            success: true,
            media_url: `/uploads/broadcast/${fname}`,
            media_type: isVideo ? 'video' : 'photo',
            size: buffer.length
        });
    }
    catch (e) {
        return res.status(500).json({ error: 'Не удалось обработать файл: ' + (e?.message || String(e)) });
    }
});
exports.adminRouter.post('/broadcast', async (req, res) => {
    const { audience, eventId, folderId, text, mediaBase64, mediaUrl, mediaType, saveAsTemplate, templateName, audienceTitle } = req.body;
    if (!text || typeof text !== 'string' || text.trim().length < 2) {
        return res.status(400).json({ error: 'Текст рассылки обязателен (от 2 символов)' });
    }
    let tgIds = [];
    switch (audience) {
        case 'attended': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND total_attended_baths >= 1
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'not_attended': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND (total_attended_baths = 0 OR total_attended_baths IS NULL)
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'date': {
            const eDate = req.body.eventDate || req.body.event_date;
            let targetEventId = eventId;
            if (!targetEventId && eDate) {
                const found = database_js_1.db.prepare('SELECT id FROM events WHERE date = ?').get(eDate);
                if (found)
                    targetEventId = found.id;
            }
            if (!targetEventId)
                return res.status(400).json({ error: 'Выберите дату пикника для рассылки' });
            const rows = database_js_1.db.prepare(`
        SELECT DISTINCT u.telegram_id 
        FROM bookings b 
        JOIN users u ON b.user_id = u.id 
        WHERE b.event_id = ? AND b.status = 'confirmed' AND u.telegram_id IS NOT NULL
      `).all(targetEventId);
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'folder': {
            if (!folderId)
                return res.status(400).json({ error: 'Выберите папку для рассылки' });
            const inFolder = database_js_1.db.prepare('SELECT COUNT(*) AS c FROM folder_members WHERE folder_id = ?').get(Number(folderId));
            if (!inFolder || inFolder.c === 0) {
                return res.status(400).json({ error: 'В выбранной CRM-папке нет участников — добавьте людей в папку или выберите другую аудиторию' });
            }
            const rows = database_js_1.db.prepare(`
        SELECT DISTINCT u.telegram_id 
        FROM folder_members fm 
        JOIN users u ON fm.user_id = u.id 
        WHERE fm.folder_id = ? AND u.telegram_id IS NOT NULL
      `).all(folderId);
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'drivers': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users 
        WHERE telegram_id IS NOT NULL 
          AND (has_car = 1 OR car_status = 'driver')
          AND onboarding_completed = 1 
          AND TRIM(COALESCE(requests, '')) != '' 
          AND TRIM(COALESCE(offers, '')) != ''
          AND full_name != 'Администратор'
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'podcast': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users 
        WHERE telegram_id IS NOT NULL 
          AND ready_for_podcast = 1
          AND onboarding_completed = 1 
          AND TRIM(COALESCE(requests, '')) != '' 
          AND TRIM(COALESCE(offers, '')) != ''
          AND full_name != 'Администратор'
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'ambassadors': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users
        WHERE telegram_id IS NOT NULL
          AND ready_to_ambassador = 1
          AND onboarding_completed = 1
          AND full_name != 'Администратор'
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'ingame': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users
        WHERE telegram_id IS NOT NULL
          AND in_discipline_game = 1
          AND onboarding_completed = 1
          AND full_name != 'Администратор'
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'no_onboarding': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users 
        WHERE telegram_id IS NOT NULL 
          AND (onboarding_completed = 0 OR TRIM(COALESCE(requests, '')) = '' OR TRIM(COALESCE(offers, '')) = '')
          AND full_name != 'Администратор'
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'partner_attended': {
            tgIds = (0, broadcastScheduler_js_1.resolveAudienceTgIds)('partner_attended');
            break;
        }
        case 'partner_not_attended': {
            tgIds = (0, broadcastScheduler_js_1.resolveAudienceTgIds)('partner_not_attended');
            break;
        }
        case 'all_raw': {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
        case 'all':
        default: {
            const rows = database_js_1.db.prepare(`
        SELECT telegram_id FROM users 
        WHERE telegram_id IS NOT NULL 
          AND onboarding_completed = 1 
          AND TRIM(COALESCE(requests, '')) != '' 
          AND TRIM(COALESCE(offers, '')) != ''
          AND full_name != 'Администратор'
      `).all();
            tgIds = rows.map(r => r.telegram_id);
            break;
        }
    }
    // Deduplicate telegram IDs and keep only valid numeric IDs (exclude web_ visitors)
    tgIds = Array.from(new Set(tgIds.map(id => String(id).trim()).filter(id => id && /^\d+$/.test(id))));
    if (tgIds.length === 0) {
        return res.status(400).json({ error: 'По выбранному фильтру не найдено участников с подключенным Telegram' });
    }
    const audTitle = resolveAudienceTitle(audience, { folderId, audienceTitle });
    const adminId = req.user?.id || (req.body.adminId ? Number(req.body.adminId) : null);
    const isTemplateInt = saveAsTemplate ? 1 : 0;
    const tName = templateName?.trim() || (saveAsTemplate ? text.trim().slice(0, 35) : null);
    // Insert broadcast history job entry
    const insertRes = database_js_1.db.prepare(`
    INSERT INTO broadcast_history (
      admin_id, audience, audience_title, text, media_type, has_media, media_url,
      total_recipients, sent_count, failed_count, status, is_template, template_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'processing', ?, ?)
  `).run(adminId, audience, audTitle, text.trim(), mediaType || null, (mediaBase64 || mediaUrl) ? 1 : 0, mediaUrl || null, tgIds.length, isTemplateInt, tName);
    const broadcastId = Number(insertRes.lastInsertRowid);
    // Respond immediately with 200 OK so the HTTP request NEVER times out (fixes 504 Gateway Timeout)
    res.json({
        success: true,
        broadcastId,
        total: tgIds.length,
        status: 'processing',
        message: `Рассылка запущена для ${tgIds.length} получателей в фоновом режиме`
    });
    // Run broadcast asynchronously in the background
    (async () => {
        try {
            let mediaBuffer = undefined;
            if (mediaUrl && typeof mediaUrl === 'string' && mediaUrl.startsWith('/uploads/')) {
                try {
                    const p = path_1.default.join(process.cwd(), mediaUrl.replace(/^\/+/, ''));
                    if (fs_1.default.existsSync(p)) {
                        mediaBuffer = fs_1.default.readFileSync(p);
                    }
                    else {
                        console.error('Broadcast media file missing on disk:', p);
                    }
                }
                catch (e) {
                    console.error('Error reading broadcast media file:', e);
                }
            }
            else if (mediaBase64 && typeof mediaBase64 === 'string') {
                try {
                    mediaBuffer = (0, decodeDataUrl_js_1.decodeDataUrl)(mediaBase64).buffer;
                    if (mediaBuffer && (mediaType === 'photo' || mediaType === 'video')) {
                        const { compressWithFfmpeg } = await import('../services/ffmpegService.js');
                        mediaBuffer = await compressWithFfmpeg(mediaBuffer, mediaType);
                    }
                }
                catch (e) {
                    console.error('Error decoding/compressing media buffer for broadcast:', e);
                }
            }
            const { broadcastToRecipients } = await import('../services/botService.js');
            const report = await broadcastToRecipients(tgIds, text.trim(), mediaBuffer, mediaType === 'video' ? 'video' : mediaType === 'photo' ? 'photo' : undefined, (sent, failed) => {
                try {
                    database_js_1.db.prepare('UPDATE broadcast_history SET sent_count = ?, failed_count = ? WHERE id = ?')
                        .run(sent, failed, broadcastId);
                }
                catch { }
            });
            database_js_1.db.prepare(`
        UPDATE broadcast_history 
        SET sent_count = ?, failed_count = ?, status = 'completed'
        WHERE id = ?
      `).run(report.sent, report.failed, broadcastId);
        }
        catch (err) {
            console.error('Async broadcast error on id', broadcastId, err);
            try {
                database_js_1.db.prepare("UPDATE broadcast_history SET status = 'failed' WHERE id = ?").run(broadcastId);
            }
            catch { }
        }
    })();
});
/**
 * 6c. Автопостинг рассылок и архив
 */
exports.adminRouter.get('/broadcasts', (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 60, 200);
    const rows = database_js_1.db.prepare(`
    SELECT bh.id, bh.created_at, bh.audience, bh.audience_title, bh.text, bh.media_type,
           bh.has_media, bh.total_recipients, bh.sent_count, bh.failed_count, bh.status,
           u.full_name AS admin_name
    FROM broadcast_history bh
    LEFT JOIN users u ON u.id = bh.admin_id
    ORDER BY datetime(bh.created_at) DESC
    LIMIT ?
  `).all(limit);
    return res.json({ broadcasts: rows });
});
exports.adminRouter.get('/broadcast-schedules', (_req, res) => {
    const rows = database_js_1.db.prepare(`
    SELECT id, admin_id, audience, audience_title, event_date, folder_id, text, media_type,
           (media_path IS NOT NULL) AS has_media, repeat, run_at, next_run_at, status,
           last_run_at, last_result, created_at
    FROM broadcast_schedules
    ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
             datetime(created_at) DESC
    LIMIT 100
  `).all();
    return res.json({ schedules: rows });
});
exports.adminRouter.post('/broadcast-schedules', (req, res) => {
    const { adminId, audience, audienceTitle, eventDate, folderId, text, mediaBase64, mediaUrl, mediaType, repeat, runAt } = req.body;
    if (!text || String(text).trim().length < 2) {
        return res.status(400).json({ error: 'Текст рассылки обязателен' });
    }
    if (!runAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(runAt))) {
        return res.status(400).json({ error: 'Укажите дату и время запуска' });
    }
    const rep = ['once', 'daily', 'weekly'].includes(String(repeat)) ? String(repeat) : 'once';
    const aud = String(audience || 'all');
    const nextRun = (0, broadcastScheduler_js_1.mskWallToUtcIso)(String(runAt));
    if (rep === 'once' && new Date(nextRun).getTime() < Date.now() - 60000) {
        return res.status(400).json({ error: 'Дата запуска уже прошла' });
    }
    if (aud === 'folder' && folderId) {
        const inFolder = database_js_1.db.prepare('SELECT COUNT(*) AS c FROM folder_members WHERE folder_id = ?').get(Number(folderId));
        if (!inFolder || inFolder.c === 0) {
            return res.status(400).json({ error: 'В выбранной CRM-папке нет участников — добавьте людей в папку или выберите другую аудиторию' });
        }
    }
    const previewIds = (0, broadcastScheduler_js_1.resolveAudienceTgIds)(aud, { eventDate: eventDate || null, folderId: folderId || null });
    if (previewIds.length === 0) {
        return res.status(400).json({ error: 'По выбранной аудитории сейчас нет получателей с Telegram' });
    }
    let mediaFilePath = null;
    if (mediaUrl && typeof mediaUrl === 'string' && mediaUrl.startsWith('/uploads/')) {
        const p = path_1.default.join(process.cwd(), mediaUrl.replace(/^\/+/, ''));
        if (fs_1.default.existsSync(p))
            mediaFilePath = p;
    }
    const id = (0, broadcastScheduler_js_1.createBroadcastSchedule)({
        adminId: adminId ? Number(adminId) : null,
        audience: aud,
        audienceTitle: resolveAudienceTitle(aud, { folderId, audienceTitle }),
        eventDate: eventDate || null,
        folderId: folderId ? Number(folderId) : null,
        text: String(text),
        mediaFilePath,
        mediaBase64: mediaFilePath ? null : (mediaBase64 || null),
        mediaType: mediaType === 'video' ? 'video' : mediaType === 'photo' ? 'photo' : null,
        repeat: rep,
        runAtWall: String(runAt)
    });
    return res.json({
        success: true,
        id,
        recipients_preview: previewIds.length,
        next_run_at: nextRun,
        message: `Задание №${id} создано, получателей: ${previewIds.length}`
    });
});
exports.adminRouter.post('/broadcast-schedules/:id/pause', (req, res) => {
    database_js_1.db.prepare("UPDATE broadcast_schedules SET status = 'paused' WHERE id = ?").run(Number(req.params.id));
    return res.json({ success: true, message: 'Автопостинг приостановлен' });
});
exports.adminRouter.post('/broadcast-schedules/:id/resume', (req, res) => {
    const row = database_js_1.db.prepare('SELECT * FROM broadcast_schedules WHERE id = ?').get(Number(req.params.id));
    if (!row)
        return res.status(404).json({ error: 'Задание не найдено' });
    // Если окно запуска уже прошло у разового задания — переносим на ближайший час
    const next = new Date(row.next_run_at).getTime() < Date.now()
        ? new Date(Date.now() + 3600000).toISOString()
        : row.next_run_at;
    database_js_1.db.prepare("UPDATE broadcast_schedules SET status = 'active', next_run_at = ? WHERE id = ?").run(next, row.id);
    return res.json({ success: true, message: 'Автопостинг возобновлён', next_run_at: next });
});
exports.adminRouter.delete('/broadcast-schedules/:id', (req, res) => {
    const id = Number(req.params.id);
    const row = database_js_1.db.prepare('SELECT media_path FROM broadcast_schedules WHERE id = ?').get(id);
    database_js_1.db.prepare('DELETE FROM broadcast_schedules WHERE id = ?').run(id);
    if (row?.media_path) {
        try {
            if (fs_1.default.existsSync(row.media_path))
                fs_1.default.unlinkSync(row.media_path);
        }
        catch { /* не критично */ }
    }
    return res.json({ success: true, message: 'Задание удалено' });
});
/**
 * Check single broadcast status (#105)
 */
exports.adminRouter.get('/broadcast/status/:id', (req, res) => {
    const { id } = req.params;
    const row = database_js_1.db.prepare('SELECT id, total_recipients, sent_count, failed_count, status, created_at FROM broadcast_history WHERE id = ?').get(id);
    if (!row) {
        return res.status(404).json({ error: 'Broadcast not found' });
    }
    return res.json({
        id: row.id,
        total: row.total_recipients,
        sent: row.sent_count,
        failed: row.failed_count,
        status: row.status
    });
});
/**
 * 10. Broadcast History & Templates (Archive, Saved Templates & Search)
 */
exports.adminRouter.get('/broadcast/segments', (_req, res) => {
    return res.json({
        segments: Object.entries(AUDIENCE_TITLES).map(([key, label]) => ({ key, label }))
    });
});
exports.adminRouter.put('/broadcast/history/:id', (req, res) => {
    const id = Number(req.params.id);
    const { text, audience, audienceTitle, mediaUrl, mediaType } = req.body || {};
    const existing = database_js_1.db.prepare('SELECT * FROM broadcast_history WHERE id = ?').get(id);
    if (!existing) {
        return res.status(404).json({ error: 'Рассылка в архиве не найдена' });
    }
    const nextText = text != null ? String(text).trim() : existing.text;
    if (!nextText || nextText.length < 2) {
        return res.status(400).json({ error: 'Текст рассылки обязателен' });
    }
    const nextAud = audience || existing.audience;
    const nextTitle = resolveAudienceTitle(nextAud, { audienceTitle: audienceTitle || existing.audience_title });
    const nextMediaUrl = mediaUrl !== undefined ? (mediaUrl || null) : existing.media_url;
    const nextMediaType = mediaType !== undefined ? (mediaType || null) : existing.media_type;
    const hasMedia = nextMediaUrl ? 1 : existing.has_media;
    database_js_1.db.prepare(`
        UPDATE broadcast_history
        SET text = ?, audience = ?, audience_title = ?, media_url = ?, media_type = ?, has_media = ?
        WHERE id = ?
    `).run(nextText, nextAud, nextTitle, nextMediaUrl, nextMediaType, hasMedia, id);
    const updated = database_js_1.db.prepare('SELECT * FROM broadcast_history WHERE id = ?').get(id);
    return res.json({ success: true, item: updated });
});
exports.adminRouter.post('/broadcast/history/:id/to-schedule', (req, res) => {
    const id = Number(req.params.id);
    const item = database_js_1.db.prepare('SELECT * FROM broadcast_history WHERE id = ?').get(id);
    if (!item) {
        return res.status(404).json({ error: 'Рассылка в архиве не найдена' });
    }
    const repeat = ['once', 'daily', 'weekly', 'monthly'].includes(req.body?.repeat) ? req.body.repeat : 'weekly';
    const runAt = req.body?.runAt || (0, broadcastScheduler_js_1.getMskNowWall)(60);
    const text = req.body?.text != null ? String(req.body.text).trim() : item.text;
    const audience = req.body?.audience || item.audience;
    const audienceTitle = resolveAudienceTitle(audience, { audienceTitle: req.body?.audienceTitle || item.audience_title });
    let mediaFilePath;
    const mUrl = req.body?.mediaUrl !== undefined ? req.body.mediaUrl : item.media_url;
    if (mUrl && typeof mUrl === 'string' && mUrl.startsWith('/uploads/')) {
        const candidate = path_1.default.resolve(process.cwd(), mUrl.slice(1));
        if (fs_1.default.existsSync(candidate)) mediaFilePath = candidate;
    }
    const schedId = (0, broadcastScheduler_js_1.createBroadcastSchedule)({
        adminId: item.admin_id,
        audience,
        audienceTitle,
        text,
        mediaFilePath,
        mediaType: req.body?.mediaType || item.media_type || undefined,
        repeat,
        runAtWall: runAt
    });
    return res.json({ success: true, scheduleId: schedId, repeat, message: 'Рассылка переведена в автопостинг' });
});
exports.adminRouter.get('/broadcast/history', (req, res) => {
    const search = req.query.search ? String(req.query.search).trim() : '';
    const type = req.query.type ? String(req.query.type) : 'all'; // 'all' | 'templates' | 'archive'
    let query = 'SELECT * FROM broadcast_history WHERE 1=1';
    const params = [];
    if (type === 'templates') {
        query += ' AND is_template = 1';
    }
    else if (type === 'archive') {
        query += ' AND (is_template = 0 OR is_template IS NULL)';
    }
    if (search) {
        query += ' AND (text LIKE ? OR template_name LIKE ? OR audience_title LIKE ?)';
        const pattern = `%${search}%`;
        params.push(pattern, pattern, pattern);
    }
    query += ' ORDER BY created_at DESC LIMIT 100';
    const history = database_js_1.db.prepare(query).all(...params);
    return res.json({ history });
});
/**
 * Delete a Saved Broadcast Template
 */
exports.adminRouter.delete('/broadcast/templates/:id', (req, res) => {
    const id = Number(req.params.id);
    database_js_1.db.prepare('DELETE FROM broadcast_history WHERE id = ? AND is_template = 1').run(id);
    return res.json({ success: true });
});
/**
 * Delete an Entry from Broadcast History Archive
 */
exports.adminRouter.delete('/broadcast/history/:id', (req, res) => {
    const id = Number(req.params.id);
    database_js_1.db.prepare('DELETE FROM broadcast_history WHERE id = ?').run(id);
    return res.json({ success: true });
});
/**
 * Check Live Status of a Broadcast
 */
exports.adminRouter.get('/broadcast/status/:id', (req, res) => {
    const id = Number(req.params.id);
    const item = database_js_1.db.prepare('SELECT * FROM broadcast_history WHERE id = ?').get(id);
    if (!item)
        return res.status(404).json({ error: 'Broadcast not found' });
    return res.json({
        id: item.id,
        total: item.total_recipients,
        sent: item.sent_count,
        failed: item.failed_count,
        status: item.status
    });
});
/**
 * Push notification to users who do not have an avatar
 */
exports.adminRouter.post('/push-missing-avatars', async (req, res) => {
    const usersWithoutAvatar = database_js_1.db.prepare(`
    SELECT id, telegram_id, full_name, first_name 
    FROM users 
    WHERE telegram_id IS NOT NULL 
      AND (avatar_url IS NULL OR TRIM(avatar_url) = '' OR avatar_url LIKE '%placeholder%')
  `).all();
    const { broadcastToRecipients } = await import('../services/botService.js');
    const tgIds = usersWithoutAvatar.map(u => String(u.telegram_id));
    const text = `📸 <b>Пожалуйста, добавьте фото профиля!</b>\n\n` +
        `В сообществе «Пикники Сочи» важно видеть друг друга в лицо для комфортного нетворкинга и доверия между резидентами.\n\n` +
        `👉 Откройте приложение и загрузите ваше фото в профиле, чтобы открывать контакты других участников.`;
    broadcastToRecipients(tgIds, text).catch(e => console.error('Push missing avatars error:', e));
    return res.json({
        success: true,
        recipientsCount: tgIds.length,
        message: `Запущена отправка уведомлений для ${tgIds.length} пользователей без фото`
    });
});
/**
 * List groups where bot is added
 */
exports.adminRouter.get('/bot-groups', (req, res) => {
    try {
        const groups = database_js_1.db.prepare('SELECT * FROM bot_groups ORDER BY updated_at DESC').all();
        return res.json({ groups });
    }
    catch (err) {
        return res.status(500).json({ error: err?.message, groups: [] });
    }
});
/**
 * Push full task checklist report directly into a Telegram group / topic
 */
exports.adminRouter.post('/push-group-report', async (req, res) => {
    try {
        const { chatId, threadId, text } = req.body;
        const { sendGroupReport } = await import('../services/botService.js');
        const result = await sendGroupReport(chatId, threadId, text);
        return res.json({
            success: true,
            messageId: result.message_id,
            chat: result.chat
        });
    }
    catch (err) {
        console.error('Failed to send group report:', err);
        return res.status(500).json({ error: err?.message || 'Failed to send report' });
    }
});
/**
 * 11. Analytics & Financial Revenue Statistics (Chronologically Sorted Timeline)
 */
exports.adminRouter.get('/analytics', (req, res) => {
    const period = String(req.query.period || '7days');
    let timeConditionBookings = '';
    let timeConditionVisits = '';
    let timeConditionUsers = '';
    let timeConditionManual = '';
    let chartFormat = 'daily';
    const slotList = [];
    const now = new Date();
    if (period === 'today') {
        timeConditionBookings = `AND date(b.created_at) = date('now', 'localtime')`;
        timeConditionVisits = `WHERE date(created_at) = date('now', 'localtime')`;
        timeConditionUsers = `WHERE date(created_at) = date('now', 'localtime')`;
        timeConditionManual = `WHERE date = date('now', 'localtime')`;
        chartFormat = 'hourly';
        for (let h = 0; h < 24; h += 2) {
            const hh = String(h).padStart(2, '0');
            slotList.push({ key: `${hh}:00`, label: `${hh}:00`, views: 0, revenue: 0 });
        }
    }
    else if (period === 'yesterday') {
        timeConditionBookings = `AND date(b.created_at) = date('now', '-1 day', 'localtime')`;
        timeConditionVisits = `WHERE date(created_at) = date('now', '-1 day', 'localtime')`;
        timeConditionUsers = `WHERE date(created_at) = date('now', '-1 day', 'localtime')`;
        timeConditionManual = `WHERE date = date('now', '-1 day', 'localtime')`;
        chartFormat = 'hourly';
        for (let h = 0; h < 24; h += 2) {
            const hh = String(h).padStart(2, '0');
            slotList.push({ key: `${hh}:00`, label: `${hh}:00`, views: 0, revenue: 0 });
        }
    }
    else if (period === '7days') {
        timeConditionBookings = `AND date(b.created_at) >= date('now', '-7 days', 'localtime')`;
        timeConditionVisits = `WHERE date(created_at) >= date('now', '-7 days', 'localtime')`;
        timeConditionUsers = `WHERE date(created_at) >= date('now', '-7 days', 'localtime')`;
        timeConditionManual = `WHERE date >= date('now', '-7 days', 'localtime')`;
        chartFormat = 'daily';
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            slotList.push({ key: `${yyyy}-${mm}-${dd}`, label: `${dd}.${mm}`, views: 0, revenue: 0 });
        }
    }
    else if (period === '30days') {
        timeConditionBookings = `AND date(b.created_at) >= date('now', '-30 days', 'localtime')`;
        timeConditionVisits = `WHERE date(created_at) >= date('now', '-30 days', 'localtime')`;
        timeConditionUsers = `WHERE date(created_at) >= date('now', '-30 days', 'localtime')`;
        timeConditionManual = `WHERE date >= date('now', '-30 days', 'localtime')`;
        chartFormat = 'daily';
        for (let i = 29; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            slotList.push({ key: `${yyyy}-${mm}-${dd}`, label: `${dd}.${mm}`, views: 0, revenue: 0 });
        }
    }
    else {
        // 'all'
        timeConditionBookings = '';
        timeConditionVisits = '';
        timeConditionUsers = '';
        timeConditionManual = 'WHERE 1=1';
        chartFormat = 'monthly';
    }
    // Revenue & confirmed tickets
    const revenueRow = database_js_1.db.prepare(`
    SELECT 
      COALESCE(SUM(CASE WHEN b.payment_method = 'sbp' THEN COALESCE(b.amount_rub, COALESCE(b.ticket_count, 1) * COALESCE(e.price_rub, 990)) ELSE 0 END), 0) as total_rub,
      COALESCE(SUM(CASE WHEN b.payment_method = 'bonus_1000' THEN 1000 ELSE 0 END), 0) as total_pnc,
      COALESCE(SUM(COALESCE(b.ticket_count, 1)), 0) as total_bookings
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.status = 'confirmed' ${timeConditionBookings}
  `).get();
    // App visits & views
    const visitsRow = database_js_1.db.prepare(`
    SELECT 
      count(*) as total_visits,
      count(DISTINCT user_id) as unique_users,
      count(DISTINCT COALESCE(user_id, ip)) as unique_visitors
    FROM app_visits
    ${timeConditionVisits}
  `).get();
    // New registrations
    const newUsersRow = database_js_1.db.prepare(`
    SELECT count(*) as new_users FROM users
    ${timeConditionUsers}
  `).get();
    // Забранные лотерейные билеты: за текущий день и за текущую неделю (с понедельника)
    const raffleTicketsRow = database_js_1.db.prepare(`
    SELECT
      COUNT(CASE WHEN date(created_at, 'localtime') = date('now', 'localtime') THEN 1 END) as today,
      COUNT(CASE WHEN date(created_at, 'localtime') >= date('now', 'localtime', 'weekday 0', '-6 days') THEN 1 END) as week,
      COUNT(*) as total
    FROM raffle_vip_tickets
  `).get();
    // Универсальный фильтр по выбранному периоду (для билетов и анкет-резидентов)
    const relExpr = period === 'today' ? "= date('now', 'localtime')"
        : period === 'yesterday' ? "= date('now', '-1 day', 'localtime')"
            : period === '7days' ? ">= date('now', '-7 days', 'localtime')"
                : period === '30days' ? ">= date('now', '-30 days', 'localtime')"
                    : '';
    // Билеты ровно за выбранный период (раньше всегда показывалось «за неделю»)
    const rafflePeriodRow = database_js_1.db.prepare(`
    SELECT COUNT(*) as c FROM raffle_vip_tickets
    ${relExpr ? `WHERE date(created_at, 'localtime') ${relExpr}` : ''}
  `).get();
    // Анкеты-резиденты (завершившие onboarding): за период и всего
    const residentsRow = database_js_1.db.prepare(`
    SELECT
      COUNT(*) as total,
      COUNT(CASE WHEN ${relExpr ? `date(created_at, 'localtime') ${relExpr}` : '1=1'} THEN 1 END) as period,
      COUNT(CASE WHEN date(created_at, 'localtime') = date('now', 'localtime') THEN 1 END) as today,
      COUNT(CASE WHEN date(created_at, 'localtime') >= date('now', 'localtime', '-6 days') THEN 1 END) as week
    FROM users WHERE onboarding_completed = 1
  `).get();
    // Manual income entries within the selected period (added to revenue & tickets)
    const manualRow = database_js_1.db.prepare(`
    SELECT
      COALESCE(SUM(amount_rub), 0) as manual_rub,
      COALESCE(SUM(COALESCE(tickets_count, 1)), 0) as manual_tickets
    FROM manual_finances
    ${timeConditionManual}
  `).get();
    // Оплата баллами с рефералов (1000 бонусов) и бесплатные проходки победителей
    const bonusPaidRow = database_js_1.db.prepare(`
    SELECT
      COUNT(CASE WHEN b.payment_method = 'bonus_1000' THEN 1 END) as bonus_bookings,
      COALESCE(SUM(CASE WHEN b.payment_method = 'bonus_1000' THEN COALESCE(b.ticket_count, 1) ELSE 0 END), 0) as bonus_tickets,
      COUNT(CASE WHEN b.payment_method = 'raffle_winner' THEN 1 END) as free_pass_bookings
    FROM bookings b
    WHERE b.status = 'confirmed' ${timeConditionBookings}
  `).get();
    const bonusPaidList = database_js_1.db.prepare(`
    SELECT
      b.id, b.user_id, u.full_name, u.username, b.payment_method,
      COALESCE(b.ticket_count, 1) as ticket_count,
      e.date as event_date, b.created_at
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    LEFT JOIN events e ON e.id = b.event_id
    WHERE b.status = 'confirmed'
      AND b.payment_method IN ('bonus_1000', 'raffle_winner')
      ${timeConditionBookings}
    ORDER BY b.created_at DESC
    LIMIT 50
  `).all();
    let chartData = [];
    if (period === 'all') {
        const visitsTimeline = database_js_1.db.prepare(`
      SELECT strftime('%Y-%m', created_at, 'localtime') as slot_key, count(*) as views
      FROM app_visits
      GROUP BY slot_key
      ORDER BY slot_key ASC
    `).all();
        const bookingsTimeline = database_js_1.db.prepare(`
      SELECT 
        strftime('%Y-%m', b.created_at, 'localtime') as slot_key,
        SUM(CASE WHEN b.payment_method = 'sbp' THEN COALESCE(b.amount_rub, COALESCE(b.ticket_count, 1) * COALESCE(e.price_rub, 990)) ELSE 0 END) as revenue_rub
      FROM bookings b
      JOIN events e ON b.event_id = e.id
      WHERE b.status = 'confirmed'
      GROUP BY slot_key
      ORDER BY slot_key ASC
    `).all();
        const map = new Map();
        for (const v of visitsTimeline) {
            if (v.slot_key) {
                map.set(v.slot_key, { key: v.slot_key, label: v.slot_key, views: v.views || 0, revenue: 0 });
            }
        }
        for (const b of bookingsTimeline) {
            if (b.slot_key) {
                const item = map.get(b.slot_key) || { key: b.slot_key, label: b.slot_key, views: 0, revenue: 0 };
                item.revenue = b.revenue_rub || 0;
                map.set(b.slot_key, item);
            }
        }
        chartData = Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
    }
    else if (period === 'today' || period === 'yesterday') {
        const visitsTimeline = database_js_1.db.prepare(`
      SELECT strftime('%H:00', created_at, 'localtime') as slot_key, count(*) as views
      FROM app_visits
      ${timeConditionVisits}
      GROUP BY slot_key
    `).all();
        const bookingsTimeline = database_js_1.db.prepare(`
      SELECT 
        strftime('%H:00', b.created_at, 'localtime') as slot_key,
        SUM(CASE WHEN b.payment_method = 'sbp' THEN COALESCE(b.amount_rub, COALESCE(b.ticket_count, 1) * COALESCE(e.price_rub, 990)) ELSE 0 END) as revenue_rub
      FROM bookings b
      JOIN events e ON b.event_id = e.id
      WHERE b.status = 'confirmed' ${timeConditionBookings}
      GROUP BY slot_key
    `).all();
        const vMap = new Map(visitsTimeline.map(v => [v.slot_key, v.views]));
        const bMap = new Map(bookingsTimeline.map(b => [b.slot_key, b.revenue_rub]));
        for (const slot of slotList) {
            slot.views = vMap.get(slot.key) || 0;
            slot.revenue = bMap.get(slot.key) || 0;
        }
        chartData = slotList;
    }
    else {
        // 7days or 30days: Group by strict ISO date YYYY-MM-DD
        const visitsTimeline = database_js_1.db.prepare(`
      SELECT strftime('%Y-%m-%d', created_at, 'localtime') as slot_key, count(*) as views
      FROM app_visits
      ${timeConditionVisits}
      GROUP BY slot_key
    `).all();
        const bookingsTimeline = database_js_1.db.prepare(`
      SELECT 
        strftime('%Y-%m-%d', b.created_at, 'localtime') as slot_key,
        SUM(CASE WHEN b.payment_method = 'sbp' THEN COALESCE(b.amount_rub, COALESCE(b.ticket_count, 1) * COALESCE(e.price_rub, 990)) ELSE 0 END) as revenue_rub
      FROM bookings b
      JOIN events e ON b.event_id = e.id
      WHERE b.status = 'confirmed' ${timeConditionBookings}
      GROUP BY slot_key
    `).all();
        const vMap = new Map(visitsTimeline.map(v => [v.slot_key, v.views]));
        const bMap = new Map(bookingsTimeline.map(b => [b.slot_key, b.revenue_rub]));
        for (const slot of slotList) {
            slot.views = vMap.get(slot.key) || 0;
            slot.revenue = bMap.get(slot.key) || 0;
        }
        chartData = slotList;
    }
    const totalVisits = visitsRow?.total_visits || 0;
    const autoRevenueRub = revenueRow?.total_rub || 0;
    const manualRevenueRub = manualRow?.manual_rub || 0;
    const manualTickets = manualRow?.manual_tickets || 0;
    const revenueRub = autoRevenueRub + manualRevenueRub;
    const totalBookings = (revenueRow?.total_bookings || 0) + manualTickets;
    const uniqueVisitors = visitsRow?.unique_visitors || visitsRow?.unique_users || 0;
    const newUsers = newUsersRow?.new_users || 0;
    const rate = (part, whole) => whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
    const conversionRate = rate(totalBookings, totalVisits);
    const uniqueVisitRate = rate(uniqueVisitors, totalVisits);
    const signupRate = rate(newUsers, totalVisits);
    const avgCheckRub = totalBookings > 0 ? Math.round(revenueRub / totalBookings) : 0;
    // Task 173: Number of users who shared referral link & number of users who blocked the bot
    const sharedRow = database_js_1.db.prepare(`
    SELECT count(DISTINCT u.id) as count
    FROM users u
    WHERE COALESCE(u.share_count, 0) > 0
       OR u.id IN (SELECT DISTINCT referred_by_id FROM users WHERE referred_by_id IS NOT NULL)
  `).get();
    const blockedRow = database_js_1.db.prepare(`
    SELECT count(*) as count
    FROM users
    WHERE is_bot_blocked = 1
  `).get();
    return res.json({
        period,
        chartFormat,
        revenueRub,
        autoRevenueRub,
        manualRevenueRub,
        manualTickets,
        revenuePnc: revenueRow?.total_pnc || 0,
        bonusPaidBookings: bonusPaidRow?.bonus_bookings || 0,
        bonusPaidTickets: bonusPaidRow?.bonus_tickets || 0,
        bonusPncSpent: (bonusPaidRow?.bonus_tickets || 0) * 1000,
        freePassBookings: bonusPaidRow?.free_pass_bookings || 0,
        bonusPaidList,
        totalBookings,
        totalVisits,
        uniqueVisitors,
        newUsers,
        raffleTicketsToday: raffleTicketsRow?.today || 0,
        raffleTicketsWeek: raffleTicketsRow?.week || 0,
        raffleTicketsTotal: raffleTicketsRow?.total || 0,
        raffleTicketsPeriod: rafflePeriodRow?.c || 0,
        residentsPeriod: residentsRow?.period || 0,
        residentsToday: residentsRow?.today || 0,
        residentsWeek: residentsRow?.week || 0,
        residentsTotal: residentsRow?.total || 0,
        sharedUsersCount: sharedRow?.count || 0,
        blockedUsersCount: blockedRow?.count || 0,
        conversionRate,
        uniqueVisitRate,
        signupRate,
        avgCheckRub,
        chartData
    });
});
