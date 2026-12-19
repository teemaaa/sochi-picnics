"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
exports.normalizePhone = normalizePhone;
exports.isSelfReferral = isSelfReferral;
exports.sanitizeContact = sanitizeContact;
exports.isValidRussianPhone = isValidRussianPhone;
exports.findUserByContactOrPhone = findUserByContactOrPhone;
exports.awardReferralBonusOnboarding = awardReferralBonusOnboarding;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
const botService_js_1 = require("../services/botService.js");
const disciplineGameService_js_1 = require("../services/disciplineGameService.js");
const bonusService_js_1 = require("../services/bonusService.js");
exports.authRouter = (0, express_1.Router)();
function checkIsAdmin(telegramId, username) {
    const adminUsernames = (process.env.ADMIN_USERNAMES || 'Olegkabakov,Backwood_Blunts')
        .split(',')
        .map(u => u.trim().replace(/^@/, '').toLowerCase())
        .filter(Boolean);
    const adminTgIds = (process.env.ADMIN_TG_IDS || '')
        .split(',')
        .map(id => id.trim())
        .filter(Boolean);
    if (username && adminUsernames.includes(username.toLowerCase().replace(/^@/, ''))) {
        return true;
    }
    if (telegramId && adminTgIds.includes(telegramId)) {
        return true;
    }
    return false;
}
function normalizePhone(val) {
    if (!val)
        return '';
    const digits = val.replace(/\D/g, '');
    if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) {
        return '7' + digits.slice(1);
    }
    return digits;
}
function isSelfReferral(targetUser, referrer) {
    if (!targetUser || !referrer)
        return false;
    if (targetUser.id === referrer.id)
        return true;
    if (targetUser.telegram_id && referrer.telegram_id && targetUser.telegram_id === referrer.telegram_id) {
        return true;
    }
    const uName = (targetUser.username || '').replace(/^@/, '').trim().toLowerCase();
    const rName = (referrer.username || '').replace(/^@/, '').trim().toLowerCase();
    if (uName && rName && uName === rName && !uName.startsWith('web_'))
        return true;
    const uContact = (targetUser.contact || '').replace(/^@/, '').trim().toLowerCase();
    const rContact = (referrer.contact || '').replace(/^@/, '').trim().toLowerCase();
    if (uContact && rContact && uContact === rContact)
        return true;
    if (uName && rContact && uName === rContact && !uName.startsWith('web_'))
        return true;
    if (rName && uContact && rName === uContact && !rName.startsWith('web_'))
        return true;
    const p1 = normalizePhone(targetUser.phone) || normalizePhone(targetUser.contact) || normalizePhone(targetUser.username);
    const p2 = normalizePhone(referrer.phone) || normalizePhone(referrer.contact) || normalizePhone(referrer.username);
    if (p1 && p2 && p1.length >= 10 && p1 === p2)
        return true;
    if (targetUser.full_name && referrer.full_name) {
        const f1 = targetUser.full_name.trim().toLowerCase();
        const f2 = referrer.full_name.trim().toLowerCase();
        if (f1 && f2 && f1 === f2 && !f1.startsWith('web_') && f1.length >= 5)
            return true;
    }
    return false;
}
function sanitizeContact(raw) {
    if (!raw)
        return '';
    return raw
        .trim()
        .replace(/^[@\s]+/, '')
        .trim();
}
function isValidRussianPhone(val) {
    if (!val)
        return false;
    const digits = val.replace(/\D/g, '');
    return digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'));
}
function findUserByContactOrPhone(contactInput) {
    if (!contactInput || !contactInput.trim())
        return null;
    const clean = sanitizeContact(contactInput);
    const cleanNoSpaces = clean.replace(/\s+/g, '');
    const normPhone = normalizePhone(contactInput);
    // 1. Direct username or contact match (ignoring leading @, whitespace and case)
    let user = database_js_1.db.prepare(`
    SELECT * FROM users 
    WHERE LOWER(TRIM(REPLACE(REPLACE(COALESCE(username, ''), '@', ''), ' ', ''))) = LOWER(?)
       OR LOWER(TRIM(REPLACE(REPLACE(COALESCE(contact, ''), '@', ''), ' ', ''))) = LOWER(?)
       OR LOWER(TRIM(COALESCE(username, ''))) = LOWER(?)
       OR LOWER(TRIM(COALESCE(contact, ''))) = LOWER(?)
       OR LOWER(TRIM(COALESCE(username, ''))) = LOWER(?)
       OR LOWER(TRIM(COALESCE(contact, ''))) = LOWER(?)
  `).get(cleanNoSpaces, cleanNoSpaces, clean, clean, `@${clean}`, `@${clean}`);
    if (user)
        return user;
    // 2. Phone match if digits >= 10
    if (normPhone && normPhone.length >= 10) {
        const allUsers = database_js_1.db.prepare('SELECT * FROM users').all();
        for (const u of allUsers) {
            const uPhone = normalizePhone(u.phone) || normalizePhone(u.contact) || normalizePhone(u.username);
            if (uPhone && uPhone.length >= 10 && uPhone === normPhone) {
                return u;
            }
        }
    }
    return null;
}
exports.authRouter.get('/config', (_req, res) => {
    const botUsername = (0, botService_js_1.getBotUsername)();
    const defaultEvent = database_js_1.db.prepare('SELECT sbp_phone, sbp_bank, sbp_recipient FROM events ORDER BY date ASC LIMIT 1').get();
    res.json({
        botUsername,
        appUrl: process.env.APP_URL || 'http://localhost:4100',
        sbp_phone: defaultEvent?.sbp_phone || '89064381399',
        sbp_bank: defaultEvent?.sbp_bank || 'Т-Банк',
        sbp_recipient: defaultEvent?.sbp_recipient || 'Любовь К.',
        adminUsernames: (process.env.ADMIN_USERNAMES || 'Olegkabakov,Backwood_Blunts').split(',')
    });
});
async function processReferralLink(userId, referrerId, source = 'ref') {
    if (!referrerId || referrerId === userId)
        return;
    try {
        const targetUser = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!targetUser || targetUser.referred_by_id)
            return;
        const referrer = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(referrerId);
        if (!referrer)
            return;
        // Strict self-referral check (#114)
        if (isSelfReferral(targetUser, referrer)) {
            console.warn(`[Referral Blocked] Self-referral detected between user ${userId} and referrer ${referrerId}`);
            return;
        }
        const cleanSource = ['ref', 'cert', 'raffle'].includes(source) ? source : 'ref';
        // Link user to referrer (bonus will be awarded ONLY when targetUser completes onboarding!)
        database_js_1.db.prepare('UPDATE users SET referred_by_id = ?, referral_source = ? WHERE id = ?').run(referrer.id, cleanSource, userId);
    }
    catch (err) {
        console.warn('Error processing referral link:', err);
    }
}
async function awardReferralBonusOnboarding(userId) {
    try {
        const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!user || !user.referred_by_id)
            return;
        const referrer = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(user.referred_by_id);
        if (!referrer)
            return;
        // Check if bonus was already awarded for this referred user
        const existingTx = database_js_1.db.prepare(`
      SELECT id FROM bonus_transactions 
      WHERE user_id = ? AND reason LIKE ?
    `).get(referrer.id, `%ID: ${userId}%`);
        if (existingTx)
            return;
        // Award +100 bonuses to referrer
        database_js_1.db.prepare(`
      UPDATE users 
      SET bonus_balance = bonus_balance + 100,
          pnc_balance = pnc_balance + 100
      WHERE id = ?
    `).run(referrer.id);
        const newBalance = (referrer.bonus_balance || 0) + 100;
        database_js_1.db.prepare(`
      INSERT INTO bonus_transactions (user_id, amount, reason, type)
      VALUES (?, 100, ?, 'referral')
    `).run(referrer.id, `Бонус +100 PNC за заполнение анкеты резидентом ${user.full_name} (ID: ${userId})`);
        // Recalculate referrer partner statuses
        const { updateUserStatuses } = await import('../services/bonusService.js');
        updateUserStatuses(referrer.id);
        // Notify referrer via Telegram bot
        if (referrer.telegram_id && !referrer.telegram_id.startsWith('web_')) {
            const { getBotInstance } = await import('../services/botService.js');
            const bot = getBotInstance();
            if (bot) {
                let text = `🎉 <b>Ваш приглашенный участник заполнил анкету!</b>\n` +
                    `👤 <b>${user.full_name}</b> присоединился к клубу.\n` +
                    `💰 Вам начислено <b>+100 PNC бонусов</b>. Текущий баланс: <b>${newBalance} PNC</b>.`;
                if (newBalance >= 1000) {
                    text += `\n\n🏅 <b>Поздравляем!</b> Вы набрали 1 000 бонусов и получили <b>1 бесплатное посещение пикника</b>!`;
                }
                await bot.api.sendMessage(referrer.telegram_id, text, { parse_mode: 'HTML' });
            }
        }
    }
    catch (err) {
        console.warn('Error awarding referral bonus on onboarding:', err);
    }
}
/**
 * Universal Auth: works for both Telegram Mini App (initData) and Web Browser (telegram_id / auth_tg_id / username)
 */
exports.authRouter.post('/me', (req, res) => {
    const { initData, telegram_id, auth_tg_id, userId, username: webUsername, referrerId, referralSource } = req.body || {};
    const headerUserId = req.headers['x-user-id'];
    const cookieHeader = req.headers.cookie;
    let cookieUserId = null;
    let cookieTgId = null;
    if (cookieHeader) {
        const pairs = cookieHeader.split(';');
        for (const pair of pairs) {
            const [k, v] = pair.trim().split('=');
            if (k === 'picnics_user_id')
                cookieUserId = decodeURIComponent(v || '');
            if (k === 'picnics_tg_id')
                cookieTgId = decodeURIComponent(v || '');
        }
    }
    let tgUser = null;
    // 1. Try parsing Telegram WebApp initData
    if (initData) {
        try {
            const params = new URLSearchParams(initData);
            const userParam = params.get('user');
            if (userParam) {
                tgUser = JSON.parse(userParam);
            }
        }
        catch (e) {
            console.warn('Failed to parse initData user:', e);
        }
    }
    // 2. Try explicit query/body params (e.g. from web link, localStorage, or cookies)
    if (!tgUser) {
        const rawId = auth_tg_id || telegram_id || userId || headerUserId || cookieTgId || cookieUserId;
        if (rawId) {
            const existing = database_js_1.db.prepare('SELECT * FROM users WHERE telegram_id = ? OR id = ?').get(String(rawId), Number(rawId) || 0);
            if (existing) {
                const isAdmin = checkIsAdmin(existing.telegram_id, existing.username);
                if (isAdmin && existing.role !== 'admin') {
                    database_js_1.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
                    existing.role = 'admin';
                }
                if (referrerId && !existing.referred_by_id) {
                    processReferralLink(existing.id, Number(referrerId), referralSource);
                }
                // Check game participation in background
                (0, disciplineGameService_js_1.syncUserDisciplineGameStatus)(existing.id).then(inGame => {
                    existing.in_discipline_game = inGame ? 1 : 0;
                }).catch(() => { });
                // Update partner statuses
                try {
                    const partnerStats = (0, bonusService_js_1.updateUserStatuses)(existing.id);
                    existing.status_1 = partnerStats.status_1 ? 1 : 0;
                    existing.status_2 = partnerStats.status_2 ? 1 : 0;
                    existing.status_3 = partnerStats.status_3 ? 1 : 0;
                    existing.status_network_master = partnerStats.status_network_master ? 1 : 0;
                }
                catch { }
                res.setHeader('Set-Cookie', [
                    `picnics_user_id=${existing.id}; Path=/; Max-Age=31536000; SameSite=Lax`,
                    `picnics_tg_id=${existing.telegram_id || ''}; Path=/; Max-Age=31536000; SameSite=Lax`
                ]);
                return res.json({
                    user: existing,
                    botUsername: (0, botService_js_1.getBotUsername)(),
                    token: `token-${existing.id}`
                });
            }
        }
        const effectiveUsername = webUsername || req.headers['x-username'];
        if (effectiveUsername) {
            const existing = findUserByContactOrPhone(effectiveUsername);
            if (existing) {
                const isAdmin = checkIsAdmin(existing.telegram_id, existing.username);
                if (isAdmin && existing.role !== 'admin') {
                    database_js_1.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
                    existing.role = 'admin';
                }
                if (referrerId && !existing.referred_by_id) {
                    processReferralLink(existing.id, Number(referrerId), referralSource);
                }
                (0, disciplineGameService_js_1.syncUserDisciplineGameStatus)(existing.id).then(inGame => {
                    existing.in_discipline_game = inGame ? 1 : 0;
                }).catch(() => { });
                try {
                    const partnerStats = (0, bonusService_js_1.updateUserStatuses)(existing.id);
                    existing.status_1 = partnerStats.status_1 ? 1 : 0;
                    existing.status_2 = partnerStats.status_2 ? 1 : 0;
                    existing.status_3 = partnerStats.status_3 ? 1 : 0;
                    existing.status_network_master = partnerStats.status_network_master ? 1 : 0;
                }
                catch { }
                res.setHeader('Set-Cookie', [
                    `picnics_user_id=${existing.id}; Path=/; Max-Age=31536000; SameSite=Lax`,
                    `picnics_tg_id=${existing.telegram_id || ''}; Path=/; Max-Age=31536000; SameSite=Lax`
                ]);
                return res.json({
                    user: existing,
                    botUsername: (0, botService_js_1.getBotUsername)(),
                    token: `token-${existing.id}`
                });
            }
        }
    }
    // 3. If Telegram User was parsed from initData
    if (tgUser && tgUser.id) {
        const telegramId = tgUser.id.toString();
        const username = tgUser.username ? tgUser.username.replace(/^@/, '') : null;
        const firstName = tgUser.first_name || '';
        const lastName = tgUser.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim() || 'Гость Клуба';
        const avatarUrl = tgUser.photo_url || null;
        const isAdmin = checkIsAdmin(telegramId, username);
        let user = database_js_1.db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegramId);
        // Merge check: if user does not exist by telegramId, search by username (#104)
        if (!user && username) {
            const existingByUsername = findUserByContactOrPhone(username);
            if (existingByUsername) {
                // Link web guest user to real Telegram account
                database_js_1.db.prepare(`
          UPDATE users 
          SET telegram_id = ?,
              first_name = COALESCE(NULLIF(first_name, ''), ?),
              last_name = COALESCE(NULLIF(last_name, ''), ?),
              full_name = CASE WHEN full_name LIKE 'web_%' OR full_name = username THEN ? ELSE full_name END,
              avatar_url = COALESCE(avatar_url, ?),
              username = COALESCE(?, username),
              role = CASE WHEN ? = 1 THEN 'admin' ELSE role END
          WHERE id = ?
        `).run(telegramId, firstName, lastName, fullName, avatarUrl, username, isAdmin ? 1 : 0, existingByUsername.id);
                user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(existingByUsername.id);
            }
        }
        if (!user) {
            const insert = database_js_1.db.prepare(`
        INSERT INTO users (
          telegram_id, username, first_name, last_name, full_name, avatar_url,
          bonus_balance, pnc_balance, role, onboarding_completed
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          0, 0, ?, 0
        )
      `).run(telegramId, username, firstName, lastName, fullName, avatarUrl, isAdmin ? 'admin' : 'user');
            user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid);
            if (referrerId) {
                processReferralLink(user.id, Number(referrerId), referralSource);
            }
        }
        else {
            // Update role if changed to admin
            if (isAdmin && user.role !== 'admin') {
                database_js_1.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
                user.role = 'admin';
            }
            if (avatarUrl && avatarUrl !== user.avatar_url) {
                database_js_1.db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, user.id);
                user.avatar_url = avatarUrl;
            }
            if (username && username !== user.username) {
                database_js_1.db.prepare('UPDATE users SET username = ? WHERE id = ?').run(username, user.id);
                user.username = username;
            }
            if (referrerId && !user.referred_by_id) {
                processReferralLink(user.id, Number(referrerId), referralSource);
            }
        }
        // Check game participation in background
        (0, disciplineGameService_js_1.syncUserDisciplineGameStatus)(user.id).then(inGame => {
            user.in_discipline_game = inGame ? 1 : 0;
        }).catch(() => { });
        // Track app visit for analytics
        try {
            const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
            const ua = req.headers['user-agent'];
            database_js_1.db.prepare('INSERT INTO app_visits (user_id, ip, user_agent) VALUES (?, ?, ?)').run(user.id, String(ip || ''), String(ua || ''));
        }
        catch { }
        // Ensure partner statuses are up to date
        try {
            const partnerStats = (0, bonusService_js_1.updateUserStatuses)(user.id);
            user.status_1 = partnerStats.status_1 ? 1 : 0;
            user.status_2 = partnerStats.status_2 ? 1 : 0;
            user.status_3 = partnerStats.status_3 ? 1 : 0;
            user.status_network_master = partnerStats.status_network_master ? 1 : 0;
        }
        catch { }
        return res.json({
            user,
            botUsername: (0, botService_js_1.getBotUsername)(),
            token: `token-${user.id}`
        });
    }
    // Track visit for unauthenticated web visitor
    try {
        const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
        const ua = req.headers['user-agent'];
        database_js_1.db.prepare('INSERT INTO app_visits (user_id, ip, user_agent) VALUES (NULL, ?, ?)').run(String(ip || ''), String(ua || ''));
    }
    catch { }
    // 4. Fallback for unauthenticated Web visitors: return null user so Frontend displays Web Login
    return res.json({
        user: null,
        botUsername: (0, botService_js_1.getBotUsername)(),
        isWebVisitor: true
    });
});
/**
 * Quick Web Login by Telegram username or Phone (#104)
 */
exports.authRouter.post('/web-login', (req, res) => {
    const { contact, referrerId, referralSource } = req.body;
    if (!contact || typeof contact !== 'string' || !contact.trim()) {
        return res.status(400).json({ error: 'Укажите ваш Telegram @username или номер телефона' });
    }
    const raw = contact.trim();
    const cleanContact = sanitizeContact(raw);
    const normPhone = normalizePhone(raw);
    const isPhoneCandidate = /^\+?[0-9\s\-\(\)]{7,20}$/.test(raw) && normPhone.length >= 7;
    // Search existing user by phone or username (#104)
    let user = findUserByContactOrPhone(raw);
    if (user) {
        const isAdmin = checkIsAdmin(user.telegram_id, user.username || cleanContact);
        if (isAdmin && user.role !== 'admin') {
            database_js_1.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
            user.role = 'admin';
        }
        if (normPhone && normPhone.length >= 10 && !user.phone) {
            database_js_1.db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(normPhone, user.id);
            user.phone = normPhone;
        }
    }
    else {
        // If not found:
        // If user provided a username or non-phone handle, do NOT create phantom account.
        // They must use the bot to initialize account first, or enter the correct registered username/phone.
        if (!isPhoneCandidate) {
            return res.status(404).json({
                error: `Пользователь @${cleanContact} не найден в клубе. Проверьте правильность написания или сначала запустите бот в Telegram.`
            });
        }
        // If valid Russian phone number, register new web guest
        if (!isValidRussianPhone(normPhone)) {
            return res.status(400).json({
                error: 'Пожалуйста, укажите корректный российский номер телефона (+7 или 8, 11 цифр)'
            });
        }
        const pseudoTgId = `web_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const isAdmin = checkIsAdmin(null, cleanContact);
        const insert = database_js_1.db.prepare(`
      INSERT INTO users (
        telegram_id, username, full_name, contact, phone,
        bonus_balance, pnc_balance, role, onboarding_completed
      ) VALUES (?, ?, ?, ?, ?, 0, 0, ?, 0)
    `).run(pseudoTgId, null, 'Гость Клуба', raw, normPhone, isAdmin ? 'admin' : 'user');
        user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid);
    }
    if (referrerId && !user.referred_by_id) {
        processReferralLink(user.id, Number(referrerId), referralSource);
    }
    res.setHeader('Set-Cookie', [
        `picnics_user_id=${user.id}; Path=/; Max-Age=31536000; SameSite=Lax`,
        `picnics_tg_id=${user.telegram_id || ''}; Path=/; Max-Age=31536000; SameSite=Lax`
    ]);
    return res.json({
        user,
        botUsername: (0, botService_js_1.getBotUsername)(),
        token: `token-${user.id}`
    });
});
/**
 * 3. Public summary counters for top app bar (Task #128)
 */
exports.authRouter.get('/stats/summary', (_req, res) => {
    const totalRow = database_js_1.db.prepare('SELECT count(*) as c FROM users').get();
    const verifiedRow = database_js_1.db.prepare(`
    SELECT count(*) as c FROM users 
    WHERE onboarding_completed = 1 
      AND TRIM(COALESCE(requests, '')) != '' 
      AND TRIM(COALESCE(offers, '')) != '' 
      AND full_name != 'Администратор'
  `).get();
    return res.json({
        totalUsersCount: totalRow?.c || 0,
        completedResidentsCount: verifiedRow?.c || 0
    });
});
