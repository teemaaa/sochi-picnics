import { Router } from 'express';
import crypto from 'crypto';
import { db } from '../db/database.js';
import { getBotInstance, sendRaffleWinnerNotification } from '../services/botService.js';

export const adminRouter = Router();

// Middleware: Verify Admin Access
function requireAdmin(req: any, res: any, next: any) {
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
    const user = db.prepare('SELECT role, username FROM users WHERE id = ?').get(userId) as any;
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

adminRouter.use(requireAdmin);

/**
 * 1. Get All Bookings for Review (Pending & Confirmed)
 */
adminRouter.get('/bookings', (_req, res) => {
  const bookings = db.prepare(`
    SELECT b.id, b.event_id, b.user_id, b.payment_method, b.receipt_url, b.status, b.created_at,
           u.full_name as user_name, u.contact as user_contact, u.username as user_username, u.avatar_url,
           e.title as event_title, e.date as event_date, e.price_rub as event_price
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    JOIN events e ON b.event_id = e.id
    ORDER BY CASE WHEN b.status = 'pending_verification' THEN 0 ELSE 1 END, b.created_at DESC
  `).all();

  return res.json({ bookings });
});

/**
 * 2. Approve Booking
 */
adminRouter.post('/bookings/:id/approve', async (req, res) => {
  const bookingId = Number(req.params.id);

  const booking = db.prepare(`
    SELECT b.*, u.id as u_id, u.telegram_id, u.full_name, e.title as event_title, e.date as event_date
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    JOIN events e ON b.event_id = e.id
    WHERE b.id = ?
  `).get(bookingId) as any;

  if (!booking) {
    return res.status(404).json({ error: 'Заявка не найдена' });
  }

  db.prepare("UPDATE bookings SET status = 'confirmed' WHERE id = ?").run(bookingId);

  // Update user's attended count & streak & mark has_paid_visit = 1
  db.prepare(`
    UPDATE users 
    SET total_attended_baths = total_attended_baths + 1,
        attendance_streak = attendance_streak + 1,
        has_paid_visit = 1
    WHERE id = ?
  `).run(booking.u_id);

  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(booking.u_id) as any;
  if (updatedUser.attendance_streak >= 3 && !updatedUser.status_2) {
    db.prepare('UPDATE users SET status_2 = 1 WHERE id = ?').run(booking.u_id);
  }
  if (updatedUser.total_attended_baths >= 10 && !updatedUser.status_3) {
    db.prepare('UPDATE users SET status_3 = 1 WHERE id = ?').run(booking.u_id);
  }

  // Notify user in Telegram
  const bot = getBotInstance();
  if (bot && booking.telegram_id) {
    try {
      await bot.api.sendMessage(
        booking.telegram_id,
        `🎉 <b>Оплата подтверждена администратором!</b>\n\n` +
        `Вы добавлены в официальный список участников Банного Пикника:\n` +
        `📅 <b>Дата:</b> ${booking.event_date}\n` +
        `🔥 <b>Мероприятие:</b> ${booking.event_title}\n\n` +
        `До встречи в Красной Поляне!`,
        { parse_mode: 'HTML' }
      );
    } catch (e) {
      console.warn('Could not send confirmation push:', e);
    }
  }

  return res.json({ success: true, message: 'Оплата успешно подтверждена' });
});

/**
 * 3. Reject Booking
 */
adminRouter.post('/bookings/:id/reject', async (req, res) => {
  const bookingId = Number(req.params.id);

  const booking = db.prepare(`
    SELECT b.*, u.telegram_id, e.title as event_title, e.date as event_date
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    JOIN events e ON b.event_id = e.id
    WHERE b.id = ?
  `).get(bookingId) as any;

  if (booking) {
    db.prepare("UPDATE bookings SET status = 'rejected' WHERE id = ?").run(bookingId);

    const bot = getBotInstance();
    if (bot && booking.telegram_id) {
      try {
        await bot.api.sendMessage(
          booking.telegram_id,
          `❌ <b>Ваша квитанция на ${booking.event_title} (${booking.event_date}) отклонена.</b>\n` +
          `Свяжитесь с организатором @Olegkabakov для проверки реквизитов.`,
          { parse_mode: 'HTML' }
        );
      } catch {}
    }
  }

  return res.json({ success: true, message: 'Заявка отклонена' });
});

/**
 * 4. Events CRUD
 */
adminRouter.get('/events', (_req, res) => {
  const events = db.prepare('SELECT * FROM events ORDER BY date ASC').all();
  return res.json({ events });
});

adminRouter.post('/events', (req, res) => {
  const { title, date, time, location, description, capacity, price_rub, sbp_phone, sbp_bank, sbp_recipient } = req.body;

  if (!date) {
    return res.status(400).json({ error: 'Укажите дату пикника' });
  }

  const ins = db.prepare(`
    INSERT INTO events (
      title, date, time, location, description, capacity, price_rub,
      sbp_phone, sbp_bank, sbp_recipient, is_archived
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    title || 'Банный Пикник в Красной Поляне',
    date,
    time || '18:00 - 23:00',
    location || 'Красная Поляна, банный комплекс',
    description || 'Камерный банный выезд для предпринимателей и экспертов',
    Number(capacity) || 15,
    Number(price_rub) || 5000,
    sbp_phone || '+7 (928) 445-88-22',
    sbp_bank || 'Т-Банк / Сбербанк',
    sbp_recipient || 'Олег К.'
  );

  const created = db.prepare('SELECT * FROM events WHERE id = ?').get(ins.lastInsertRowid);
  return res.json({ success: true, event: created });
});

adminRouter.put('/events/:id', (req, res) => {
  const eventId = Number(req.params.id);
  const { title, date, time, location, description, capacity, price_rub, sbp_phone, sbp_bank, sbp_recipient, is_archived } = req.body;

  db.prepare(`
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

  const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
  return res.json({ success: true, event: updated });
});

adminRouter.delete('/events/:id', (req, res) => {
  const eventId = Number(req.params.id);
  db.prepare('UPDATE events SET is_archived = 1 WHERE id = ?').run(eventId);
  return res.json({ success: true, message: 'Пикник архивирован' });
});

/**
 * 5. Run Raffle (Рандомайзер победителя бесплатной проходки)
 */
adminRouter.post('/events/:id/raffle', async (req, res) => {
  const eventId = Number(req.params.id);
  const currentEvent = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;

  if (!currentEvent) {
    return res.status(404).json({ error: 'Событие не найдено' });
  }

  // Get all confirmed attendees for this event
  const attendees = db.prepare(`
    SELECT u.id, u.telegram_id, u.full_name, u.first_name, u.last_name, u.avatar_url, u.niche
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    WHERE b.event_id = ? AND b.status = 'confirmed'
  `).all(eventId) as any[];

  if (!attendees || attendees.length < 2) {
    return res.status(400).json({ error: 'Для проведения розыгрыша нужно минимум 2 подтвержденных участника' });
  }

  // Find the NEXT upcoming picnic event
  const nextEvent = db.prepare(`
    SELECT * FROM events 
    WHERE date > ? AND is_archived = 0 
    ORDER BY date ASC 
    LIMIT 1
  `).get(currentEvent.date) as any;

  // Support clean re-raffle: if this event already had a raffle winner,
  // remove the previously awarded free ticket for the next event
  const previousWinnerId = currentEvent.raffle_winner_id;
  if (previousWinnerId && nextEvent) {
    db.prepare(`
      DELETE FROM bookings 
      WHERE event_id = ? AND user_id = ? AND payment_method = 'raffle_winner'
    `).run(nextEvent.id, previousWinnerId);
  }

  // Crypto-secure random index among current attendees
  const winnerIndex = crypto.randomInt(0, attendees.length);
  const winner = attendees[winnerIndex];

  // Save winner on current event
  db.prepare('UPDATE events SET raffle_winner_id = ? WHERE id = ?').run(winner.id, eventId);

  // If next event exists, automatically book winner for the next event!
  if (nextEvent) {
    const existingBooking = db.prepare(`
      SELECT * FROM bookings WHERE event_id = ? AND user_id = ?
    `).get(nextEvent.id, winner.id) as any;

    if (!existingBooking) {
      db.prepare(`
        INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status)
        VALUES (?, ?, 'raffle_winner', NULL, 'confirmed')
      `).run(nextEvent.id, winner.id);
    } else {
      db.prepare("UPDATE bookings SET status = 'confirmed', payment_method = 'raffle_winner' WHERE id = ?").run(existingBooking.id);
    }

    // Send push notification to winner
    if (winner.telegram_id) {
      sendRaffleWinnerNotification(winner.telegram_id, currentEvent.date, nextEvent.date)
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
adminRouter.get('/users', (_req, res) => {
  const users = db.prepare(`
    SELECT id, telegram_id, username, first_name, last_name, full_name, niche, contact,
           bonus_balance, status_1, status_2, status_3, attendance_streak, total_attended_baths, has_paid_visit, role
    FROM users 
    ORDER BY role DESC, id ASC
  `).all();
  return res.json({ users });
});

adminRouter.post('/users/:id/adjust-bonus', (req, res) => {
  const userId = Number(req.params.id);
  const { amount, reason } = req.body;

  db.prepare(`
    UPDATE users SET bonus_balance = bonus_balance + ?, pnc_balance = pnc_balance + ? WHERE id = ?
  `).run(Number(amount), Number(amount), userId);

  db.prepare(`
    INSERT INTO bonus_transactions (user_id, amount, reason, type)
    VALUES (?, ?, ?, 'admin_adjustment')
  `).run(userId, Number(amount), reason || 'Корректировка администратором');

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  return res.json({ success: true, user });
});

/**
 * 7. Referral Analytics & Tracking Stats
 */
adminRouter.get('/referrals-stats', (_req, res) => {
  const totalInvites = (db.prepare('SELECT count(*) as count FROM users WHERE referred_by_id IS NOT NULL').get() as any)?.count || 0;

  const payingReferrals = (db.prepare(`
    SELECT count(DISTINCT u.id) as count 
    FROM users u
    JOIN bookings b ON b.user_id = u.id
    WHERE u.referred_by_id IS NOT NULL AND b.status = 'confirmed' AND b.payment_method != 'raffle_winner'
  `).get() as any)?.count || 0;

  // Inviters list with invite counts
  const inviters = db.prepare(`
    SELECT u.id, u.full_name, u.username, u.avatar_url, u.bonus_balance, u.contact,
           COUNT(ref.id) as invitees_count
    FROM users u
    JOIN users ref ON ref.referred_by_id = u.id
    GROUP BY u.id
    ORDER BY invitees_count DESC, u.bonus_balance DESC
  `).all() as any[];

  // Attach detailed invitees to each inviter
  for (const inviter of inviters) {
    const invitees = db.prepare(`
      SELECT r.id, r.full_name, r.username, r.avatar_url, r.created_at, r.onboarding_completed, r.has_paid_visit,
             (SELECT count(*) FROM bookings WHERE user_id = r.id AND status = 'confirmed' AND payment_method != 'raffle_winner') as confirmed_bookings_count
      FROM users r
      WHERE r.referred_by_id = ?
      ORDER BY r.created_at DESC
    `).all(inviter.id) as any[];

    inviter.invitees = invitees.map(i => ({
      ...i,
      has_paid: i.has_paid_visit === 1 || i.confirmed_bookings_count > 0
    }));
  }

  return res.json({
    total_invites: totalInvites,
    paying_referrals: payingReferrals,
    inviters
  });
});
