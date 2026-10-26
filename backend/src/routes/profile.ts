import { Router } from 'express';
import { db } from '../db/database.js';
import { getBotUsername } from '../services/botService.js';

export const profileRouter = Router();

profileRouter.get('/me', (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (!userId) {
    return res.status(400).json({ error: 'Не указан ID пользователя' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  // Get list of referrals invited by this user
  const referrals = db.prepare(`
    SELECT id, first_name, last_name, full_name, niche, avatar_url, contact, username, created_at
    FROM users 
    WHERE referred_by_id = ?
    ORDER BY created_at DESC
  `).all(userId);

  // Get bonus transactions history
  const transactions = db.prepare(`
    SELECT id, amount, reason, type, created_at 
    FROM bonus_transactions 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT 20
  `).all(userId);

  const botUsername = getBotUsername();
  const tgReferralLink = `https://t.me/${botUsername}?start=ref_${user.id}`;
  const webReferralLink = `https://pikniki-sochi.bog-distsipliny.ru/?ref=${user.id}`;

  return res.json({
    user: {
      ...user,
      in_discipline_game: Boolean(user.in_discipline_game),
      has_car: Boolean(user.has_car),
      ready_for_podcast: Boolean(user.ready_for_podcast),
      notifications_enabled: user.notifications_enabled !== 0,
      status_1: Boolean(user.status_1),
      status_2: Boolean(user.status_2),
      status_3: Boolean(user.status_3)
    },
    referrals,
    transactions,
    referralLinks: {
      telegram: tgReferralLink,
      web: webReferralLink
    }
  });
});

profileRouter.put('/update', (req, res) => {
  const {
    userId, first_name, last_name, niche, requests, offers, contact,
    has_car, car_status, car_details, ready_for_podcast, notifications_enabled
  } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'Не указан ID пользователя' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  // Validate fields if provided
  const errors: Record<string, string> = {};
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
  let hasCarInt: number | undefined = undefined;
  if (car_status !== undefined) {
    hasCarInt = car_status === 'driver' ? 1 : 0;
  } else if (has_car !== undefined) {
    hasCarInt = has_car === true || has_car === 1 ? 1 : 0;
    carStatusVal = hasCarInt ? 'driver' : 'none';
  }

  const podcastInt = ready_for_podcast !== undefined ? (ready_for_podcast === true || ready_for_podcast === 1 ? 1 : 0) : null;
  const notifInt = notifications_enabled !== undefined ? (notifications_enabled === true || notifications_enabled === 1 ? 1 : 0) : null;

  db.prepare(`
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
        notifications_enabled = COALESCE(?, notifications_enabled)
    WHERE id = ?
  `).run(
    cleanFirst,
    cleanLast,
    cleanFullName,
    (niche || '').trim(),
    (requests || '').trim(),
    (offers || '').trim(),
    (contact || '').trim(),
    hasCarInt,
    carStatusVal,
    car_details !== undefined ? car_details.trim() : null,
    podcastInt,
    notifInt,
    userId
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  return res.json({ success: true, user: updated });
});

/**
 * 3. Send Promo Video with User Referral Links to User's PM in Bot
 */
profileRouter.post('/send-promo-video', async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'Не указан ID пользователя' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user || !user.telegram_id) {
    return res.status(400).json({ error: 'Telegram аккаунт не привязан к профилю' });
  }

  const { sendPromoVideoToUser } = await import('../services/botService.js');
  const ok = await sendPromoVideoToUser(user.telegram_id, user.id, user.full_name);
  if (ok) {
    return res.json({ success: true, message: 'Промо-видео с вашей ссылкой отправлено в бот!' });
  } else {
    return res.status(500).json({ error: 'Не удалось отправить видео в бот' });
  }
});

/**
 * 4. Broadcast message to all my invited referrals
 */
profileRouter.post('/referral-broadcast', async (req, res) => {
  const { userId, text } = req.body;
  if (!userId || !text || typeof text !== 'string' || text.trim().length < 3) {
    return res.status(400).json({ error: 'Текст сообщения должен содержать от 3 символов' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  const referrals = db.prepare(`
    SELECT telegram_id FROM users 
    WHERE referred_by_id = ? AND telegram_id IS NOT NULL
  `).all(userId) as any[];

  if (referrals.length === 0) {
    return res.status(400).json({ error: 'У вас пока нет приглашенных резидентов с активным Telegram' });
  }

  const { broadcastToRecipients } = await import('../services/botService.js');
  const tgIds = referrals.map(r => r.telegram_id);
  const formattedText = `📢 <b>Сообщение от резидента ${user.full_name}:</b>\n\n${text.trim()}`;

  const report = await broadcastToRecipients(tgIds, formattedText);
  return res.json({ success: true, report });
});
