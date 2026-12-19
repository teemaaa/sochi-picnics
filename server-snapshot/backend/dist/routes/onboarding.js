"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onboardingRouter = void 0;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
const botService_js_1 = require("../services/botService.js");
const auth_js_1 = require("./auth.js");
const raffle_js_1 = require("./raffle.js");
const partners_js_1 = require("./partners.js");
exports.onboardingRouter = (0, express_1.Router)();
exports.onboardingRouter.post('/complete', (req, res) => {
    const { userId, first_name, last_name, niche, requests, offers, contact, has_car, car_status, car_details, ready_for_podcast, ready_to_grill, ready_to_host, can_organize, ready_to_ambassador, open_to_networking, is_blogger, partnerToken } = req.body;
    if (!userId) {
        return res.status(400).json({ error: 'Не указан ID пользователя' });
    }
    // Strict Validation for all 6 required fields
    const errors = {};
    if (!first_name || typeof first_name !== 'string' || first_name.trim().length < 2) {
        errors.first_name = 'Поле «Имя» должно содержать минимум 2 символа';
    }
    // Имя должно быть именем, а не телефоном/набором цифр
    if (!errors.first_name && first_name) {
        const fn = String(first_name).trim();
        const letters = (fn.match(/[А-Яа-яA-Za-zЁё]/g) || []).length;
        const digits = (fn.match(/[0-9]/g) || []).length;
        if (letters < 2 || digits > letters) {
            errors.first_name = 'Укажите настоящее имя (буквами), без номеров телефонов';
        }
    }
    if (!last_name || typeof last_name !== 'string' || last_name.trim().length < 2) {
        errors.last_name = 'Поле «Фамилия» должно содержать минимум 2 символа';
    }
    if (!niche || typeof niche !== 'string' || niche.trim().length < 2) {
        errors.niche = 'Поле «Сфера деятельности / Ниша» должно содержать минимум 2 символа (например: IT, AI, PR)';
    }
    if (!requests || typeof requests !== 'string' || requests.trim().length < 5) {
        errors.requests = 'Поле «Мой запрос» должно содержать минимум 5 символов';
    }
    if (!offers || typeof offers !== 'string' || offers.trim().length < 5) {
        errors.offers = 'Поле «Мое предложение / Чем полезен» должно содержать минимум 5 символов';
    }
    if (!contact || typeof contact !== 'string' || contact.trim().length < 3) {
        errors.contact = 'Поле «Контакт (Telegram или телефон)» должно содержать минимум 3 символа';
    }
    // If the contact is entered as a phone number (>=7 digits, not a @username),
    // require a valid Russian number so foreign / random numbers don't slip through.
    if (!errors.contact && contact && typeof contact === 'string') {
        const digits = contact.replace(/\D/g, '');
        const looksLikePhone = digits.length >= 7 && !contact.trim().startsWith('@');
        if (looksLikePhone && !(0, auth_js_1.isValidRussianPhone)(contact)) {
            errors.contact = 'Телефон должен быть российским (+7 или 8, 11 цифр). Либо укажите Telegram @username.';
        }
    }
    if (Object.keys(errors).length > 0) {
        return res.status(400).json({
            error: 'Заполните все обязательные поля анкеты',
            details: errors
        });
    }
    const cleanFirstName = first_name.trim();
    const cleanLastName = last_name.trim();
    const cleanFullName = `${cleanFirstName} ${cleanLastName}`;
    const cleanNiche = niche.trim();
    const cleanRequests = requests.trim();
    const cleanOffers = offers.trim();
    const cleanContact = contact.trim();
    const normPhone = (0, auth_js_1.normalizePhone)(cleanContact);
    const carStatusVal = car_status || (has_car ? 'driver' : 'none');
    const hasCarInt = carStatusVal === 'driver' || has_car === true || has_car === 1 ? 1 : 0;
    const cleanCarDetails = (car_details || '').trim();
    const podcastInt = ready_for_podcast === true || ready_for_podcast === 1 ? 1 : 0;
    const grillInt = ready_to_grill === true || ready_to_grill === 1 ? 1 : 0;
    const hostInt = ready_to_host === true || ready_to_host === 1 ? 1 : 0;
    const organizeInt = can_organize === true || can_organize === 1 ? 1 : 0;
    const ambassadorInt = ready_to_ambassador === true || ready_to_ambassador === 1 ? 1 : 0;
    const openNetworkingInt = open_to_networking === false || open_to_networking === 0 ? 0 : 1;
    const isBloggerInt = is_blogger === true || is_blogger === 1 || is_blogger === '1' ? 1 : 0;
    const user = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
    }
    // Check if this is a web guest account and user entered existing resident's Telegram / phone
    if (user.telegram_id && user.telegram_id.startsWith('web_')) {
        const cleanUsername = cleanContact.replace(/^@/, '');
        const isPhone = normPhone && normPhone.length >= 10;
        let existingRealUser = null;
        if (!isPhone) {
            existingRealUser = database_js_1.db.prepare(`
        SELECT * FROM users 
        WHERE id != ? AND telegram_id NOT LIKE 'web_%'
          AND (LOWER(REPLACE(username, '@', '')) = LOWER(?) OR LOWER(REPLACE(contact, '@', '')) = LOWER(?))
      `).get(user.id, cleanUsername, cleanUsername);
        }
        else {
            const allUsers = database_js_1.db.prepare("SELECT * FROM users WHERE id != ? AND telegram_id NOT LIKE 'web_%'").all(user.id);
            for (const u of allUsers) {
                const uPhone = (0, auth_js_1.normalizePhone)(u.phone) || (0, auth_js_1.normalizePhone)(u.contact) || (0, auth_js_1.normalizePhone)(u.username);
                if (uPhone && uPhone === normPhone) {
                    existingRealUser = u;
                    break;
                }
            }
        }
        if (existingRealUser) {
            console.log(`[Account Merge] Merging web guest ${user.id} into real Telegram user ${existingRealUser.id} (${existingRealUser.full_name})`);
            database_js_1.db.prepare(`
        UPDATE users 
        SET first_name = COALESCE(NULLIF(first_name, ''), ?),
            last_name = COALESCE(NULLIF(last_name, ''), ?),
            full_name = CASE WHEN full_name = 'Гость Клуба' OR full_name GLOB '*[0-9][0-9][0-9][0-9][0-9]*' THEN ? ELSE full_name END,
            niche = COALESCE(NULLIF(niche, ''), ?),
            requests = COALESCE(NULLIF(requests, ''), ?),
            offers = COALESCE(NULLIF(offers, ''), ?),
            contact = COALESCE(contact, ?),
            phone = COALESCE(phone, ?),
            has_car = ?,
            car_status = ?,
            car_details = ?,
            ready_for_podcast = ?,
            ready_to_grill = ?,
            ready_to_host = ?,
            can_organize = ?,
            ready_to_ambassador = ?,
            open_to_networking = ?,
            onboarding_completed = 1
        WHERE id = ?
      `).run(cleanFirstName, cleanLastName, cleanFullName, cleanNiche, cleanRequests, cleanOffers, cleanContact, normPhone || null, hasCarInt, carStatusVal, cleanCarDetails, podcastInt, grillInt, hostInt, organizeInt, ambassadorInt, openNetworkingInt, existingRealUser.id);
            // Reassign relations
            database_js_1.db.prepare('UPDATE bookings SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
            database_js_1.db.prepare('UPDATE reviews SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
            database_js_1.db.prepare('UPDATE photos SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
            database_js_1.db.prepare('UPDATE folder_members SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
            database_js_1.db.prepare('UPDATE user_notes SET target_user_id = ? WHERE target_user_id = ?').run(existingRealUser.id, user.id);
            database_js_1.db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
            const mergedUser = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(existingRealUser.id);
            return res.json({ success: true, user: mergedUser });
        }
    }
    const wasOnboarded = user.onboarding_completed === 1;
    database_js_1.db.prepare(`
    UPDATE users 
    SET first_name = ?,
        last_name = ?,
        full_name = ?,
        niche = ?,
        requests = ?,
        offers = ?,
        contact = ?,
        phone = COALESCE(phone, ?),
        has_car = ?,
        car_status = ?,
        car_details = ?,
        ready_for_podcast = ?,
        ready_to_grill = ?,
        ready_to_host = ?,
        can_organize = ?,
        ready_to_ambassador = ?,
        open_to_networking = ?,
        is_blogger = ?,
        onboarding_completed = 1
    WHERE id = ?
  `).run(cleanFirstName, cleanLastName, cleanFullName, cleanNiche, cleanRequests, cleanOffers, cleanContact, normPhone && normPhone.length >= 10 ? normPhone : null, hasCarInt, carStatusVal, cleanCarDetails, podcastInt, grillInt, hostInt, organizeInt, ambassadorInt, openNetworkingInt, isBloggerInt, userId);
    let updatedUser = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    // Blogger flag recorded quietly without automatic bonus and without push notification
    if (isBloggerInt === 1 && !updatedUser.blogger_bonus_awarded) {
        database_js_1.db.prepare(`
      UPDATE users 
      SET blogger_bonus_awarded = 1
      WHERE id = ?
    `).run(userId);
        updatedUser = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    }
    // Strict check: if user was linked to a referrer who is actually the same person (#114)
    if (updatedUser.referred_by_id) {
        const referrer = database_js_1.db.prepare('SELECT * FROM users WHERE id = ?').get(updatedUser.referred_by_id);
        if (referrer && (0, auth_js_1.isSelfReferral)(updatedUser, referrer)) {
            console.warn(`[Self-referral Cancelled] User ${userId} (${updatedUser.full_name}) referred by own account ${referrer.id}`);
            database_js_1.db.prepare('UPDATE users SET referred_by_id = NULL WHERE id = ?').run(userId);
            database_js_1.db.prepare(`
        UPDATE users 
        SET bonus_balance = MAX(0, bonus_balance - 100),
            pnc_balance = MAX(0, pnc_balance - 100)
        WHERE id = ?
      `).run(referrer.id);
            updatedUser.referred_by_id = null;
        }
    }
    // Task #103: Notify admins when a new resident finishes registration
    if (!wasOnboarded) {
        let inviterName = null;
        if (updatedUser.referred_by_id) {
            const inviter = database_js_1.db.prepare('SELECT full_name FROM users WHERE id = ?').get(updatedUser.referred_by_id);
            if (inviter)
                inviterName = inviter.full_name;
            // Automatically award +100 PNC to inviter upon questionnaire completion
            (0, auth_js_1.awardReferralBonusOnboarding)(userId).catch(err => console.warn('Referral bonus error:', err));
            // Allocate raffle VIP ticket to inviter ONLY if referred user also participated in the raffle
            try {
                const welcomeRow = database_js_1.db.prepare('SELECT id FROM raffle_vip_tickets WHERE user_id = ? AND referred_user_id = ?').get(userId, userId);
                if (welcomeRow) {
                    const ticketNum = (0, raffle_js_1.allocateRaffleTicket)(updatedUser.referred_by_id, userId);
                    if (ticketNum) {
                        console.log(`[Raffle] Ticket #${ticketNum} allocated to user ${updatedUser.referred_by_id} for referral ${userId}`);
                    }
                }
            }
            catch (err) {
                console.warn('Raffle ticket allocation error:', err);
            }
        }
        (0, botService_js_1.notifyAdminsNewUser)(updatedUser, inviterName).catch(err => console.warn('Admin notify error:', err));
    }
    // Partner certificate redemption: if the user arrived via a partner QR token.
    let partnerResult = null;
    if (partnerToken && typeof partnerToken === 'string') {
        try {
            const r = (0, partners_js_1.redeemPartnerCertificate)(partnerToken, Number(userId));
            partnerResult = { ok: r.ok, reason: r.reason, partnerName: r.partnerName, eventLabel: r.eventLabel };
            if (r.ok) {
                // Tell the new user they got a free visit.
                try {
                    (0, botService_js_1.notifyPartnerOwner)(updatedUser.telegram_id, `🎁 <b>Вам подарили бесплатное посещение!</b>\n\nОт партнёра «${r.partnerName}».\n📅 Ближайший пикник: ${r.eventLabel}\nВы уже в списке участников. До встречи в бане!`);
                }
                catch { /* ignore */ }
            }
        }
        catch (err) {
            console.warn('Partner redemption error:', err);
        }
    }
    return res.json({ success: true, user: updatedUser, partner: partnerResult });
});
