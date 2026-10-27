import { Router } from 'express';
import { db } from '../db/database.js';
import { notifyAdminsNewUser } from '../services/botService.js';
import { isSelfReferral, normalizePhone, awardReferralBonusOnboarding } from './auth.js';

export const onboardingRouter = Router();

onboardingRouter.post('/complete', (req, res) => {
  const { userId, first_name, last_name, niche, requests, offers, contact, has_car, car_status, car_details, ready_for_podcast } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'Не указан ID пользователя' });
  }

  // Strict Validation for all 6 required fields
  const errors: Record<string, string> = {};

  if (!first_name || typeof first_name !== 'string' || first_name.trim().length < 2) {
    errors.first_name = 'Поле «Имя» должно содержать минимум 2 символа';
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
  const normPhone = normalizePhone(cleanContact);
  const carStatusVal = car_status || (has_car ? 'driver' : 'none');
  const hasCarInt = carStatusVal === 'driver' || has_car === true || has_car === 1 ? 1 : 0;
  const cleanCarDetails = (car_details || '').trim();
  const podcastInt = ready_for_podcast === true || ready_for_podcast === 1 ? 1 : 0;

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  // Check if this is a web guest account and user entered existing resident's Telegram / phone
  if (user.telegram_id && user.telegram_id.startsWith('web_')) {
    const cleanUsername = cleanContact.replace(/^@/, '');
    const isPhone = normPhone && normPhone.length >= 10;

    let existingRealUser: any = null;
    if (!isPhone) {
      existingRealUser = db.prepare(`
        SELECT * FROM users 
        WHERE id != ? AND telegram_id NOT LIKE 'web_%'
          AND (LOWER(REPLACE(username, '@', '')) = LOWER(?) OR LOWER(REPLACE(contact, '@', '')) = LOWER(?))
      `).get(user.id, cleanUsername, cleanUsername) as any;
    } else {
      const allUsers = db.prepare("SELECT * FROM users WHERE id != ? AND telegram_id NOT LIKE 'web_%'").all(user.id) as any[];
      for (const u of allUsers) {
        const uPhone = normalizePhone(u.phone) || normalizePhone(u.contact) || normalizePhone(u.username);
        if (uPhone && uPhone === normPhone) {
          existingRealUser = u;
          break;
        }
      }
    }

    if (existingRealUser) {
      console.log(`[Account Merge] Merging web guest ${user.id} into real Telegram user ${existingRealUser.id} (${existingRealUser.full_name})`);
      db.prepare(`
        UPDATE users 
        SET first_name = COALESCE(NULLIF(first_name, ''), ?),
            last_name = COALESCE(NULLIF(last_name, ''), ?),
            full_name = CASE WHEN full_name = 'Гость Клуба' THEN ? ELSE full_name END,
            niche = COALESCE(NULLIF(niche, ''), ?),
            requests = COALESCE(NULLIF(requests, ''), ?),
            offers = COALESCE(NULLIF(offers, ''), ?),
            contact = COALESCE(contact, ?),
            phone = COALESCE(phone, ?),
            has_car = ?,
            car_status = ?,
            car_details = ?,
            ready_for_podcast = ?,
            onboarding_completed = 1
        WHERE id = ?
      `).run(
        cleanFirstName, cleanLastName, cleanFullName, cleanNiche, cleanRequests, cleanOffers,
        cleanContact, normPhone || null, hasCarInt, carStatusVal, cleanCarDetails, podcastInt,
        existingRealUser.id
      );

      // Reassign relations
      db.prepare('UPDATE bookings SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
      db.prepare('UPDATE reviews SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
      db.prepare('UPDATE photos SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
      db.prepare('UPDATE folder_members SET user_id = ? WHERE user_id = ?').run(existingRealUser.id, user.id);
      db.prepare('UPDATE user_notes SET target_user_id = ? WHERE target_user_id = ?').run(existingRealUser.id, user.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(user.id);

      const mergedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(existingRealUser.id);
      return res.json({ success: true, user: mergedUser });
    }
  }

  const wasOnboarded = user.onboarding_completed === 1;

  db.prepare(`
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
        onboarding_completed = 1
    WHERE id = ?
  `).run(
    cleanFirstName,
    cleanLastName,
    cleanFullName,
    cleanNiche,
    cleanRequests,
    cleanOffers,
    cleanContact,
    normPhone && normPhone.length >= 10 ? normPhone : null,
    hasCarInt,
    carStatusVal,
    cleanCarDetails,
    podcastInt,
    userId
  );

  let updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;

  // Strict check: if user was linked to a referrer who is actually the same person (#114)
  if (updatedUser.referred_by_id) {
    const referrer = db.prepare('SELECT * FROM users WHERE id = ?').get(updatedUser.referred_by_id) as any;
    if (referrer && isSelfReferral(updatedUser, referrer)) {
      console.warn(`[Self-referral Cancelled] User ${userId} (${updatedUser.full_name}) referred by own account ${referrer.id}`);
      db.prepare('UPDATE users SET referred_by_id = NULL WHERE id = ?').run(userId);
      db.prepare(`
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
    let inviterName: string | null = null;
    if (updatedUser.referred_by_id) {
      const inviter = db.prepare('SELECT full_name FROM users WHERE id = ?').get(updatedUser.referred_by_id) as any;
      if (inviter) inviterName = inviter.full_name;

      // Automatically award +100 PNC to inviter upon questionnaire completion
      awardReferralBonusOnboarding(userId).catch(err => console.warn('Referral bonus error:', err));
    }
    notifyAdminsNewUser(updatedUser, inviterName).catch(err => console.warn('Admin notify error:', err));
  }

  return res.json({ success: true, user: updatedUser });
});
