"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.bookingsRouter = void 0;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
const botService_js_1 = require("../services/botService.js");
const bonusService_js_1 = require("../services/bonusService.js");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const decodeDataUrl_js_1 = require("../utils/decodeDataUrl.js");
exports.bookingsRouter = (0, express_1.Router)();
/**
 * Upload Receipt (Base64 data URI to server file in uploads/receipts/)
 */
exports.bookingsRouter.post('/upload-receipt', (req, res) => {
    const { imageBase64, filename } = req.body;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Изображение квитанции не передано' });
    }
    try {
        const uploadsDir = path_1.default.resolve(process.cwd(), 'uploads/receipts');
        if (!fs_1.default.existsSync(uploadsDir)) {
            fs_1.default.mkdirSync(uploadsDir, { recursive: true });
        }
        // Parse base64
        const { buffer, mime } = (0, decodeDataUrl_js_1.decodeDataUrl)(imageBase64);
        let ext = 'png';
        if (mime.includes('jpeg') || mime.includes('jpg'))
            ext = 'jpg';
        else if (mime.includes('webp'))
            ext = 'webp';
        else if (mime.includes('pdf'))
            ext = 'pdf';
        const uniqueName = `receipt_${Date.now()}_${crypto_1.default.randomBytes(4).toString('hex')}.${ext}`;
        const filePath = path_1.default.join(uploadsDir, uniqueName);
        fs_1.default.writeFileSync(filePath, buffer);
        const relativeUrl = `/uploads/receipts/${uniqueName}`;
        return res.json({ success: true, receipt_url: relativeUrl });
    }
    catch (err) {
        console.error('Error saving receipt:', err);
        return res.status(500).json({ error: 'Ошибка сохранения файла квитанции' });
    }
});
/**
 * Create Booking (SBP or 1000 Bonus Payment)
 */
exports.bookingsRouter.post('/create', async (req, res) => {
    const { eventId, userId, paymentMethod, receiptUrl } = req.body;
    if (!eventId || !userId || !paymentMethod) {
        return res.status(400).json({ error: 'Укажите событие, пользователя и метод оплаты' });
    }
    const event = database_js_1.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    if (!event) {
        return res.status(404).json({ error: 'Пикник не найден' });
    }
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
    }
    // Check if user already booked
    const existing = database_js_1.db.prepare(`
    SELECT * FROM bookings WHERE event_id = ? AND user_id = ?
  `).get(eventId, userId);
    // Количество билетов теперь обязательно: в приложении счётчик стартует с 0,
    // и без выбранного количества оплатить нельзя.
    const ticketCount = Number(req.body.ticketCount);
    if (!Number.isInteger(ticketCount) || ticketCount < 1) {
        return res.status(400).json({ error: 'Укажите количество билетов (от 1 до 10)' });
    }
    // Подтверждённую оплату не закрываем: человек может оплатить ещё билеты
    // любым способом (СБП/карта или бонусы), сколько угодно раз.
    const isRepeatPayment = existing && existing.status === 'confirmed' &&
        (paymentMethod === 'sbp' || paymentMethod === 'bonus_1000');
    // Check duplicate booking on the same event date (across events or as guest)
    if (!isRepeatPayment) {
        const sameDateBooking = database_js_1.db.prepare(`
            SELECT b.id FROM bookings b
            JOIN events e ON b.event_id = e.id
            WHERE e.date = ? AND b.status IN ('confirmed', 'pending_verification')
              AND (b.user_id = ? OR b.second_guest_user_id = ? OR EXISTS (SELECT 1 FROM booking_guests bg WHERE bg.booking_id = b.id AND bg.user_id = ?))
              AND b.event_id != ?
        `).get(event.date, userId, userId, userId, eventId);
        if (sameDateBooking) {
            return res.status(400).json({ error: "Вы уже записаны на эту дату мероприятия!" });
        }
        if (!existing) {
            const asGuestSameEvent = database_js_1.db.prepare(`
                SELECT b.id FROM bookings b
                WHERE b.event_id = ? AND b.status IN ('confirmed', 'pending_verification')
                  AND (b.second_guest_user_id = ? OR EXISTS (SELECT 1 FROM booking_guests bg WHERE bg.booking_id = b.id AND bg.user_id = ?))
            `).get(eventId, userId, userId);
            if (asGuestSameEvent) {
                return res.status(400).json({ error: "Вы уже записаны на эту дату мероприятия!" });
            }
        }
    }
    if (existing && existing.status === 'confirmed' && !isRepeatPayment) {
        return res.status(400).json({ error: 'Вы уже записаны на этот пикник!' });
    }
    let secondGuestUserId = req.body.secondGuestUserId ? Number(req.body.secondGuestUserId) : null;
    let secondGuestName = (req.body.secondGuestName || '').trim() || null;
    if (secondGuestUserId) {
        const guestUser = database_js_1.db.prepare('SELECT id, full_name, username FROM users WHERE id = ?').get(secondGuestUserId);
        if (guestUser) {
            secondGuestName = guestUser.full_name || `@${guestUser.username || 'resident'}`;
        }
        else {
            secondGuestUserId = null;
        }
    }
    // Дополнительные гости, когда человек оплачивает сразу несколько мест
    const extraGuestUserIds = Array.isArray(req.body.guestUserIds)
        ? Array.from(new Set(req.body.guestUserIds
            .map((x) => Number(x))
            .filter((x) => Number.isFinite(x) && x > 0 && x !== userId)))
        : [];
    const amountRub = (Number(event.price_rub) || 990) * ticketCount;
    // Payment Option A: Pay with 1000 Bonuses
    if (paymentMethod === 'bonus_1000') {
        // 1 000 бонусов за ОДНОГО человека: 2 места = 2 000, 3 места = 3 000
        const bonusTickets = Math.max(1, Number(ticketCount) || 1);
        const bonusCost = bonusTickets * 1000;
        if (extraGuestUserIds.length > bonusTickets - 1) {
            return res.status(400).json({
                error: bonusTickets === 1
                    ? 'Вы оплачиваете одно место — гостя выбрать не нужно'
                    : `На ${bonusTickets} места можно указать не больше ${bonusTickets - 1} гостя`
            });
        }
        const bonusGuestIds = extraGuestUserIds.filter(id => database_js_1.db.prepare('SELECT id FROM users WHERE id = ?').get(id));
        if ((user.bonus_balance || 0) < bonusCost) {
            return res.status(400).json({
                error: bonusTickets > 1
                    ? `Недостаточно бонусов: на ${bonusTickets} билета нужно ${bonusCost.toLocaleString('ru-RU')} бонусов`
                    : 'Недостаточно бонусов (нужно 1 000 бонусов)'
            });
        }
        // Quota check: 10 spots reserved for bloggers, 5 spots reserved for standard bonus users
        const isBloggerUser = user.is_blogger === 1 || user.is_blogger === true;
        if (isBloggerUser) {
            const bloggerCount = database_js_1.db.prepare(`
        SELECT COUNT(*) as count 
        FROM bookings b
        JOIN users u ON b.user_id = u.id
        WHERE b.event_id = ? AND b.status = 'confirmed' AND b.payment_method = 'bonus_1000' AND u.is_blogger = 1 AND b.user_id != ?
      `).get(eventId, userId);
            if ((bloggerCount?.count || 0) >= 10) {
                return res.status(400).json({
                    error: 'Квота бесплатных мест для блогеров на эту дату (10 мест) уже заполнена. Пожалуйста, выберите другую дату пикника!'
                });
            }
        }
        else {
            const regularBonusCount = database_js_1.db.prepare(`
        SELECT COUNT(*) as count 
        FROM bookings b
        JOIN users u ON b.user_id = u.id
        WHERE b.event_id = ? AND b.status = 'confirmed' AND b.payment_method = 'bonus_1000' AND (u.is_blogger = 0 OR u.is_blogger IS NULL) AND b.user_id != ?
      `).get(eventId, userId);
            if ((regularBonusCount?.count || 0) >= 5) {
                return res.status(400).json({
                    error: 'Квота бонусных мест на эту дату (5 мест) уже заполнена. Выберите другую субботу или оформите стандартный билет!'
                });
            }
        }
        // Deduct bonuses (1 000 per person)
        database_js_1.db.prepare(`
      UPDATE users 
      SET bonus_balance = bonus_balance - ?,
          pnc_balance = pnc_balance - ?,
          total_attended_baths = total_attended_baths + 1,
          attendance_streak = attendance_streak + 1
      WHERE id = ?
    `).run(bonusCost, bonusCost, userId);
        // Update statuses 2 & 3
        const updatedUser = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (updatedUser.attendance_streak >= 3 && !updatedUser.status_2) {
            database_js_1.db.prepare('UPDATE users SET status_2 = 1 WHERE id = ?').run(userId);
        }
        if (updatedUser.total_attended_baths >= 10 && !updatedUser.status_3) {
            database_js_1.db.prepare('UPDATE users SET status_3 = 1 WHERE id = ?').run(userId);
        }
        database_js_1.db.prepare(`
      INSERT INTO bonus_transactions (user_id, amount, reason, type)
      VALUES (?, ?, ?, 'booking_payment')
    `).run(userId, -bonusCost, bonusTickets > 1
            ? `Оплата ${bonusTickets} посещений Банного Пикника бонусами`
            : 'Оплата бесплатного посещения Банного Пикника');
        let bookingId;
        let bonusTopUp = false;
        let totalTicketsAfter = bonusTickets;
        if (existing && existing.status === 'confirmed') {
            // Доплата бонусами к уже подтверждённой брони: не обнуляем сумму, чек и гостей.
            bonusTopUp = true;
            const prevTickets = Number(existing.ticket_count) || 1;
            totalTicketsAfter = prevTickets + bonusTickets;
            database_js_1.db.prepare('UPDATE bookings SET ticket_count = ? WHERE id = ?').run(totalTicketsAfter, existing.id);
            if (secondGuestUserId && !existing.second_guest_user_id) {
                await (0, bonusService_js_1.setSecondGuest)(existing.id, secondGuestUserId).catch(() => null);
            }
            bookingId = existing.id;
        }
        else if (existing) {
            database_js_1.db.prepare(`
        UPDATE bookings 
        SET payment_method = 'bonus_1000', status = 'confirmed', receipt_url = NULL, 
            ticket_count = ?, amount_rub = 0, second_guest_name = NULL, second_guest_user_id = NULL 
        WHERE id = ?
      `).run(bonusTickets, existing.id);
            database_js_1.db.prepare('DELETE FROM booking_guests WHERE booking_id = ?').run(existing.id);
            bookingId = existing.id;
        }
        else {
            const ins = database_js_1.db.prepare(`
        INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status, ticket_count, amount_rub, second_guest_name, second_guest_user_id)
        VALUES (?, ?, 'bonus_1000', NULL, 'confirmed', ?, 0, NULL, NULL)
      `).run(eventId, userId, bonusTickets);
            bookingId = Number(ins.lastInsertRowid);
        }
        // Все оплаченные места должны быть привязаны к людям — иначе они «теряются» в списке участников
        const attachedNames = [];
        if (secondGuestUserId && bonusGuestIds.length === 0) {
            const attached = await (0, bonusService_js_1.setSecondGuest)(bookingId, secondGuestUserId);
            if (attached?.error)
                return res.status(400).json({ error: attached.error });
            attachedNames.push(attached.guestName);
        }
        for (const guestId of bonusGuestIds) {
            const attached = await (0, bonusService_js_1.addBookingGuest)(bookingId, guestId);
            if (attached?.error)
                continue; // уже добавлен / некорректный — не роняем оплату
            attachedNames.push(attached.guestName);
        }
        const booking = database_js_1.db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
        const guestsNote = attachedNames.length
            ? ` Записаны также: ${attachedNames.join(', ')}.`
            : (bonusTickets > 1 ? ' Не забудьте указать, за кого второй билет.' : '');
        return res.json({
            success: true,
            message: bonusTopUp
                ? `Доплата бонусами принята! Всего билетов: ${totalTicketsAfter}.${guestsNote}`
                : bonusTickets > 1
                    ? `Готово! Оплачено ${bonusTickets} места за ${bonusCost.toLocaleString('ru-RU')} бонусов.${guestsNote}`
                    : 'Вы успешно записаны за 1 000 бонусов!',
            booking
        });
    }
    // Payment Option B: SBP with Receipt
    if (paymentMethod === 'sbp') {
        if (!receiptUrl || typeof receiptUrl !== 'string') {
            return res.status(400).json({ error: 'Пожалуйста, прикрепите скриншот или чек об оплате' });
        }
        // Доплата к уже подтверждённой оплате по СБП (см. проверку выше)
        if (existing && existing.status === 'confirmed') {
            const prevTickets = Number(existing.ticket_count) || 1;
            // amount_rub = 0 у бонусных проходок: не досчитываем их как оплаченные деньгами
            const prevAmount = existing.amount_rub != null
                ? Number(existing.amount_rub)
                : prevTickets * (Number(event.price_rub) || 990);
            const addAmount = ticketCount * (Number(event.price_rub) || 990);
            const newTickets = prevTickets + ticketCount;
            const newAmount = prevAmount + addAmount;
            database_js_1.db.prepare(`
        UPDATE bookings 
        SET receipt_url = ?, ticket_count = ?, amount_rub = ?, payment_method = 'sbp', status = 'confirmed'
        WHERE id = ?
      `).run(receiptUrl, newTickets, newAmount, existing.id);
            // Если при доплате выбрали второго участника, а его ещё нет — прикрепляем
            if (secondGuestUserId && !existing.second_guest_user_id) {
                await (0, bonusService_js_1.setSecondGuest)(existing.id, secondGuestUserId).catch(() => null);
            }
            try {
                (0, botService_js_1.notifyAdminsBookingTopUp)(existing.id, user.full_name, user.contact || `@${user.username || 'user'}`, event.date, addAmount, receiptUrl, ticketCount, newTickets).catch(e => console.error('Failed to notify admins about top-up:', e));
            }
            catch (pushErr) {
                console.error('Failed to dispatch top-up notification:', pushErr);
            }
            const booking = database_js_1.db.prepare('SELECT * FROM bookings WHERE id = ?').get(existing.id);
            return res.json({
                success: true,
                message: `Доплата за ${ticketCount} билет(а) принята! Всего билетов: ${newTickets}.`,
                booking
            });
        }
        let bookingId;
        if (existing) {
            database_js_1.db.prepare(`
        UPDATE bookings 
        SET payment_method = 'sbp', receipt_url = ?, status = 'pending_verification',
            ticket_count = ?, amount_rub = ?, second_guest_name = ?, second_guest_user_id = ?
        WHERE id = ?
      `).run(receiptUrl, ticketCount, amountRub, secondGuestName, secondGuestUserId, existing.id);
            bookingId = existing.id;
        }
        else {
            const ins = database_js_1.db.prepare(`
        INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status, ticket_count, amount_rub, second_guest_name, second_guest_user_id)
        VALUES (?, ?, 'sbp', ?, 'pending_verification', ?, ?, ?, ?)
      `).run(eventId, userId, receiptUrl, ticketCount, amountRub, secondGuestName, secondGuestUserId);
            bookingId = Number(ins.lastInsertRowid);
        }
        // Send push with receipt to Admins in Telegram
        try {
            (0, botService_js_1.sendReceiptToAdmins)(bookingId, user.full_name, user.contact || `@${user.username || 'user'}`, event.date, amountRub, receiptUrl, ticketCount, secondGuestName || undefined).catch(e => console.error('Failed to notify admins of receipt in promise:', e));
        }
        catch (pushErr) {
            console.error('Failed to dispatch sendReceiptToAdmins:', pushErr);
        }
        // Paid for several tickets but did not say who the second one is for — ask right away
        if (ticketCount > 1 && !secondGuestUserId) {
            const bot = (0, botService_js_1.getBotInstance)();
            if (bot && user.telegram_id && !String(user.telegram_id).startsWith('web_')) {
                try {
                    await bot.api.sendMessage(user.telegram_id, `⚠️ <b>Вы оплатили ${ticketCount} билета, но не указали, кому второй.</b>\n\n` +
                        `Откройте приложение «Пикники Сочи» и выберите участника, на который оформлен второй билет.\n` +
                        `📅 ${event.date} • ${event.title}\n\n` +
                        `Пока второй участник не выбран, место бронируется только на вас.`, { parse_mode: 'HTML' });
                }
                catch (notifyErr) {
                    console.warn('Could not ask buyer for second guest:', notifyErr);
                }
            }
        }
        const booking = database_js_1.db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
        return res.json({
            success: true,
            message: 'Квитанция отправлена на проверку администратору!',
            booking
        });
    }
    return res.status(400).json({ error: 'Неизвестный способ оплаты' });
});
/**
 * Bookings of this user that were paid for more than one ticket
 * but have no second participant chosen yet — drives the in-app reminder modal.
 */
exports.bookingsRouter.get('/needs-second-guest', (req, res) => {
    const userId = Number(req.query.userId);
    if (!userId) {
        return res.status(400).json({ error: 'Не указан пользователь' });
    }
    return res.json({ bookings: (0, bonusService_js_1.getBookingsMissingSecondGuest)(userId) });
});
/**
 * Choose who the second ticket belongs to (from the app, after the receipt was sent).
 */
exports.bookingsRouter.post('/:id/second-guest', async (req, res) => {
    const bookingId = Number(req.params.id);
    const userId = Number(req.body.userId);
    const guestId = Number(req.body.secondGuestUserId);
    if (!bookingId || !userId || !guestId) {
        return res.status(400).json({ error: 'Не переданы данные' });
    }
    const booking = database_js_1.db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
        return res.status(404).json({ error: 'Бронь не найдена' });
    }
    if (booking.user_id !== userId) {
        return res.status(403).json({ error: 'Нельзя менять чужую бронь' });
    }
    if (booking.second_guest_user_id) {
        return res.status(400).json({ error: 'Второй участник уже выбран' });
    }
    const result = await (0, bonusService_js_1.setSecondGuest)(bookingId, guestId);
    if (result?.error) {
        return res.status(400).json({ error: result.error });
    }
    const buyer = database_js_1.db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(userId);
    const event = database_js_1.db.prepare('SELECT title, date FROM events WHERE id = ?').get(booking.event_id);
    const bot = (0, botService_js_1.getBotInstance)();
    if (bot && buyer?.telegram_id && !String(buyer.telegram_id).startsWith('web_')) {
        try {
            await bot.api.sendMessage(buyer.telegram_id, `✅ <b>Второй участник указан!</b>\n\n` +
                `👥 На ${event?.date} (${event?.title}) второй билет оформлен на: <b>${result.guestName}</b>\n` +
                `Оба места закреплены за вами в списке участников.`, { parse_mode: 'HTML' });
        }
        catch (notifyErr) {
            console.warn('Could not confirm second guest to buyer:', notifyErr);
        }
    }
    return res.json({ success: true, guest_name: result.guestName });
});
const PACK_PRICE_RUB = 2990;
const PACK_PASSES = 10;
const PACK_BONUSES = 11000;
/**
 * Спецпредложение «10 проходок за 2 990 ₽»: чек уходит на проверку админу,
 * после подтверждения админ начисляет 11 000 бонусов (10 проходок + 1 в подарок).
 */
exports.bookingsRouter.post('/pack', (req, res) => {
    const userId = Number(req.body.userId);
    const receiptUrl = String(req.body.receiptUrl || '').trim();
    if (!userId) {
        return res.status(400).json({ error: 'Не указан пользователь' });
    }
    if (!receiptUrl) {
        return res.status(400).json({ error: 'Нужно прикрепить чек об оплате' });
    }
    const user = database_js_1.db.prepare('SELECT id, full_name, username, contact FROM users WHERE id = ?').get(userId);
    if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
    }
    const ins = database_js_1.db.prepare(`
    INSERT INTO pack_purchases (user_id, amount_rub, passes_count, bonuses_awarded, receipt_url, status)
    VALUES (?, ?, ?, ?, ?, 'pending_verification')
  `).run(userId, PACK_PRICE_RUB, PACK_PASSES, PACK_BONUSES, receiptUrl);
    (0, botService_js_1.sendPackReceiptToAdmins)(Number(ins.lastInsertRowid), user.full_name || 'Участник клуба', user.contact || `@${user.username || 'user'}`, receiptUrl, PACK_PRICE_RUB).catch(e => console.error('Failed to notify admins about pack:', e));
    return res.json({
        success: true,
        pack_id: Number(ins.lastInsertRowid),
        message: 'Чек по спецпредложению отправлен на проверку. Как только подтвердим — начислим 11 000 бонусов.'
    });
});
/**
 * Пакеты этого пользователя (для профиля)
 */
exports.bookingsRouter.get('/pack/mine', (req, res) => {
    const userId = Number(req.query.userId);
    if (!userId) {
        return res.status(400).json({ error: 'Не указан пользователь' });
    }
    const packs = database_js_1.db.prepare(`
    SELECT id, amount_rub, passes_count, bonuses_awarded, status, receipt_url, created_at, confirmed_at
    FROM pack_purchases
    WHERE user_id = ?
    ORDER BY datetime(created_at) DESC
    LIMIT 20
  `).all(userId);
    return res.json({ packs });
});
