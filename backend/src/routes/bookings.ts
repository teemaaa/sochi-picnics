import { Router } from 'express';
import { db } from '../db/database.js';
import { sendReceiptToAdmins } from '../services/botService.js';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

export const bookingsRouter = Router();

/**
 * Upload Receipt (Base64 data URI to server file in uploads/receipts/)
 */
bookingsRouter.post('/upload-receipt', (req, res) => {
  const { imageBase64, filename } = req.body;

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return res.status(400).json({ error: 'Изображение квитанции не передано' });
  }

  try {
    const uploadsDir = path.resolve(process.cwd(), 'uploads/receipts');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Parse base64
    const matches = imageBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    let buffer: Buffer;
    let ext = 'png';

    if (matches && matches.length === 3) {
      const mime = matches[1];
      if (mime.includes('jpeg') || mime.includes('jpg')) ext = 'jpg';
      else if (mime.includes('webp')) ext = 'webp';
      else if (mime.includes('pdf')) ext = 'pdf';
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(imageBase64, 'base64');
    }

    const uniqueName = `receipt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const filePath = path.join(uploadsDir, uniqueName);
    fs.writeFileSync(filePath, buffer);

    const relativeUrl = `/uploads/receipts/${uniqueName}`;
    return res.json({ success: true, receipt_url: relativeUrl });
  } catch (err) {
    console.error('Error saving receipt:', err);
    return res.status(500).json({ error: 'Ошибка сохранения файла квитанции' });
  }
});

/**
 * Create Booking (SBP or 1000 Bonus Payment)
 */
bookingsRouter.post('/create', async (req, res) => {
  const { eventId, userId, paymentMethod, receiptUrl } = req.body;

  if (!eventId || !userId || !paymentMethod) {
    return res.status(400).json({ error: 'Укажите событие, пользователя и метод оплаты' });
  }

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
  if (!event) {
    return res.status(404).json({ error: 'Пикник не найден' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  // Check if user already booked
  const existing = db.prepare(`
    SELECT * FROM bookings WHERE event_id = ? AND user_id = ?
  `).get(eventId, userId) as any;

  if (existing && existing.status === 'confirmed') {
    return res.status(400).json({ error: 'Вы уже записаны на этот пикник!' });
  }

  const ticketCount = Math.max(1, Number(req.body.ticketCount || 1));
  let secondGuestUserId = req.body.secondGuestUserId ? Number(req.body.secondGuestUserId) : null;
  let secondGuestName = (req.body.secondGuestName || '').trim() || null;

  if (secondGuestUserId) {
    const guestUser = db.prepare('SELECT id, full_name, username FROM users WHERE id = ?').get(secondGuestUserId) as any;
    if (guestUser) {
      secondGuestName = guestUser.full_name || `@${guestUser.username || 'resident'}`;
    } else {
      secondGuestUserId = null;
    }
  }

  const amountRub = (Number(event.price_rub) || 990) * ticketCount;

  // Payment Option A: Pay with 1000 Bonuses
  if (paymentMethod === 'bonus_1000') {
    if ((user.bonus_balance || 0) < 1000) {
      return res.status(400).json({ error: 'Недостаточно бонусов (нужно 1 000 бонусов)' });
    }

    // Deduct 1000 bonuses
    db.prepare(`
      UPDATE users 
      SET bonus_balance = bonus_balance - 1000,
          pnc_balance = pnc_balance - 1000,
          total_attended_baths = total_attended_baths + 1,
          attendance_streak = attendance_streak + 1
      WHERE id = ?
    `).run(userId);

    // Update statuses 2 & 3
    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
    if (updatedUser.attendance_streak >= 3 && !updatedUser.status_2) {
      db.prepare('UPDATE users SET status_2 = 1 WHERE id = ?').run(userId);
    }
    if (updatedUser.total_attended_baths >= 10 && !updatedUser.status_3) {
      db.prepare('UPDATE users SET status_3 = 1 WHERE id = ?').run(userId);
    }

    db.prepare(`
      INSERT INTO bonus_transactions (user_id, amount, reason, type)
      VALUES (?, -1000, 'Оплата бесплатного посещения Банного Пикника', 'booking_payment')
    `).run(userId);

    let bookingId: number;
    if (existing) {
      db.prepare(`
        UPDATE bookings 
        SET payment_method = 'bonus_1000', status = 'confirmed', receipt_url = NULL, 
            ticket_count = 1, amount_rub = 0, second_guest_name = NULL, second_guest_user_id = NULL 
        WHERE id = ?
      `).run(existing.id);
      bookingId = existing.id;
    } else {
      const ins = db.prepare(`
        INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status, ticket_count, amount_rub, second_guest_name, second_guest_user_id)
        VALUES (?, ?, 'bonus_1000', NULL, 'confirmed', 1, 0, NULL, NULL)
      `).run(eventId, userId);
      bookingId = Number(ins.lastInsertRowid);
    }

    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    return res.json({
      success: true,
      message: 'Вы успешно записаны за 1 000 бонусов!',
      booking
    });
  }

  // Payment Option B: SBP with Receipt
  if (paymentMethod === 'sbp') {
    if (!receiptUrl || typeof receiptUrl !== 'string') {
      return res.status(400).json({ error: 'Пожалуйста, прикрепите скриншот или чек об оплате' });
    }

    let bookingId: number;
    if (existing) {
      db.prepare(`
        UPDATE bookings 
        SET payment_method = 'sbp', receipt_url = ?, status = 'pending_verification',
            ticket_count = ?, amount_rub = ?, second_guest_name = ?, second_guest_user_id = ?
        WHERE id = ?
      `).run(receiptUrl, ticketCount, amountRub, secondGuestName, secondGuestUserId, existing.id);
      bookingId = existing.id;
    } else {
      const ins = db.prepare(`
        INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status, ticket_count, amount_rub, second_guest_name, second_guest_user_id)
        VALUES (?, ?, 'sbp', ?, 'pending_verification', ?, ?, ?, ?)
      `).run(eventId, userId, receiptUrl, ticketCount, amountRub, secondGuestName, secondGuestUserId);
      bookingId = Number(ins.lastInsertRowid);
    }

    // Send push with receipt to Admins in Telegram
    try {
      sendReceiptToAdmins(
        bookingId,
        user.full_name,
        user.contact || `@${user.username || 'user'}`,
        event.date,
        amountRub,
        receiptUrl,
        ticketCount,
        secondGuestName || undefined
      ).catch(e => console.error('Failed to notify admins of receipt in promise:', e));
    } catch (pushErr) {
      console.error('Failed to dispatch sendReceiptToAdmins:', pushErr);
    }

    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    return res.json({
      success: true,
      message: 'Квитанция отправлена на проверку администратору!',
      booking
    });
  }

  return res.status(400).json({ error: 'Неизвестный способ оплаты' });
});
