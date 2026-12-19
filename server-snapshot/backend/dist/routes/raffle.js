"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.raffleRouter = void 0;
exports.allocateRaffleTicket = allocateRaffleTicket;
exports.allocateWelcomeTicket = allocateWelcomeTicket;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
exports.raffleRouter = (0, express_1.Router)();
const TOTAL_TICKETS = 1000;
const TARGET_DATE = '2026-12-31T18:00:00+03:00';
/**
 * GET /api/raffle/vip-2027/stats?userId=X
 * Returns raffle stats: total pool, claimed, remaining, user tickets, countdown target
 */
exports.raffleRouter.get('/vip-2027/stats', (req, res) => {
    const userId = req.query.userId ? Number(req.query.userId) : null;
    const claimedRow = database_js_1.db.prepare('SELECT count(*) as c FROM raffle_vip_tickets').get();
    const claimed = claimedRow?.c || 0;
    const remaining = Math.max(0, TOTAL_TICKETS - claimed);
    let userTickets = [];
    if (userId) {
        userTickets = database_js_1.db.prepare('SELECT ticket_number, type, created_at FROM raffle_vip_tickets WHERE user_id = ? ORDER BY ticket_number ASC').all(userId);
    }
    // Count how many referrals this user made that completed onboarding
    let referralCount = 0;
    if (userId) {
        const refRow = database_js_1.db.prepare('SELECT count(*) as c FROM users WHERE referred_by_id = ? AND onboarding_completed = 1').get(userId);
        referralCount = refRow?.c || 0;
    }
    // Стартовый билет «забери и поделись» = билет, где приглашённый и приглашающий один и тот же человек
    let welcomeClaimed = false;
    if (userId) {
        const welcomeRow = database_js_1.db.prepare('SELECT id FROM raffle_vip_tickets WHERE user_id = ? AND referred_user_id = ?').get(userId, userId);
        welcomeClaimed = !!welcomeRow;
    }
    return res.json({
        total: TOTAL_TICKETS,
        claimed,
        remaining,
        target_date: TARGET_DATE,
        user_tickets: userTickets,
        user_ticket_count: userTickets.length,
        referral_count: referralCount,
        welcome_claimed: welcomeClaimed
    });
});
/**
 * POST /api/raffle/vip-2027/claim
 * Стартовый билет: ровно один на человека. Дальше билеты только за друзей.
 */
exports.raffleRouter.post('/vip-2027/claim', (req, res) => {
    const userId = Number(req.body?.userId);
    if (!userId)
        return res.status(400).json({ error: 'Не указан пользователь' });
    const user = database_js_1.db.prepare('SELECT id, referred_by_id, onboarding_completed FROM users WHERE id = ?').get(userId);
    if (!user)
        return res.status(404).json({ error: 'Пользователь не найден' });
    const already = database_js_1.db.prepare('SELECT id FROM raffle_vip_tickets WHERE user_id = ? AND referred_user_id = ?').get(userId, userId);
    if (already) {
        const count = database_js_1.db.prepare('SELECT COUNT(*) AS c FROM raffle_vip_tickets WHERE user_id = ?').get(userId);
        return res.json({ success: true, already: true, ticket_number: null, user_ticket_count: count?.c || 0 });
    }
    const ticketNumber = allocateWelcomeTicket(userId);
    if (!ticketNumber) {
        return res.status(400).json({ error: 'Свободных билетов не осталось — все 1 000 разобрали' });
    }
    // Если участник зарегистрирован по чьей-то реферальной ссылке и заполнил анкету,
    // начисляем пригласившему +1 билет за участие друга в розыгрыше
    if (user.referred_by_id && user.onboarding_completed === 1) {
        try {
            allocateRaffleTicket(user.referred_by_id, userId);
        }
        catch { }
    }
    const count = database_js_1.db.prepare('SELECT COUNT(*) AS c FROM raffle_vip_tickets WHERE user_id = ?').get(userId);
    return res.json({ success: true, already: false, ticket_number: ticketNumber, user_ticket_count: count?.c || 1 });
});
/**
 * POST /api/raffle/vip-2027/send-promo
 * Sends the promo video + text with personalized referral link to user via bot
 */
exports.raffleRouter.post('/vip-2027/send-promo', async (req, res) => {
    const { userId } = req.body;
    if (!userId)
        return res.status(400).json({ error: 'userId required' });
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user || !user.telegram_id || String(user.telegram_id).startsWith('web_')) {
        return res.status(400).json({ error: 'Для получения видео нужен Telegram-аккаунт' });
    }
    try {
        const { sendRafflePromoToUser } = await import('../services/botService.js');
        await sendRafflePromoToUser(user.telegram_id, userId);
        return res.json({ success: true });
    }
    catch (err) {
        console.error('Error sending raffle promo:', err);
        return res.status(500).json({ error: 'Ошибка отправки' });
    }
});
/**
 * Utility: allocate a ticket to user
 * Called from onboarding completion when inviter gets +1 ticket
 */
function allocateRaffleTicket(userId, referredUserId) {
    const claimedRow = database_js_1.db.prepare('SELECT count(*) as c FROM raffle_vip_tickets').get();
    const claimed = claimedRow?.c || 0;
    if (claimed >= TOTAL_TICKETS)
        return null; // Pool exhausted
    // Find next available ticket number
    const maxRow = database_js_1.db.prepare('SELECT MAX(ticket_number) as mx FROM raffle_vip_tickets').get();
    const nextTicket = (maxRow?.mx || 0) + 1;
    if (nextTicket > TOTAL_TICKETS)
        return null;
    // Check this referral hasn't already earned a ticket
    const existing = database_js_1.db.prepare('SELECT id FROM raffle_vip_tickets WHERE user_id = ? AND referred_user_id = ?').get(userId, referredUserId);
    if (existing)
        return null; // Already awarded
    database_js_1.db.prepare('INSERT INTO raffle_vip_tickets (ticket_number, user_id, referred_user_id, type) VALUES (?, ?, ?, ?)').run(nextTicket, userId, referredUserId, 'referral');
    return nextTicket;
}
/**
 * Стартовый билет «забери и поделись»: выдаётся один раз человеку,
 * который пришёл по ссылке розыгрыша.
 */
function allocateWelcomeTicket(userId) {
    const ticketNumber = allocateRaffleTicket(userId, userId);
    if (ticketNumber) {
        database_js_1.db.prepare("UPDATE raffle_vip_tickets SET type = 'welcome' WHERE ticket_number = ?").run(ticketNumber);
    }
    return ticketNumber;
}
