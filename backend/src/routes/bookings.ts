import { Router } from 'express';
import { db } from '../db/database.js';
import { PaymentService } from '../services/paymentService.js';

export const bookingsRouter = Router();

// Create a booking
bookingsRouter.post('/', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || req.body.userId;
    const { eventId, ticketType, quantity = 1, usePncDiscount = false, paymentMethod = 'card' } = req.body;

    if (!eventId || !ticketType) {
      return res.status(400).json({ error: 'eventId and ticketType are required' });
    }

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUserId) as any;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isVip = ticketType === 'vip';
    const unitPriceRub = isVip ? event.vip_price_rub : event.std_price_rub;
    const availableSeats = isVip 
      ? (event.vip_seats_total - event.vip_seats_taken)
      : (event.std_seats_total - event.std_seats_taken);

    if (availableSeats < quantity) {
      return res.status(400).json({ error: 'Not enough seats available' });
    }

    let totalAmountRub = unitPriceRub * quantity;
    let pncUsed = 0;

    // PNC discount: up to 20% of the total amount or max available user balance
    if (usePncDiscount && user.pnc_balance > 0) {
      const maxDiscountRub = Math.floor(totalAmountRub * 0.20);
      pncUsed = Math.min(user.pnc_balance, maxDiscountRub);
      totalAmountRub = Math.max(0, totalAmountRub - pncUsed);
    }

    // If pure PNC payment requested
    if (paymentMethod === 'pnc') {
      const totalPncNeeded = (isVip ? event.vip_price_pnc : event.std_price_pnc) * quantity;
      if (user.pnc_balance < totalPncNeeded) {
        return res.status(400).json({ error: 'Insufficient PNC balance for full PNC purchase' });
      }
      pncUsed = totalPncNeeded;
      totalAmountRub = 0;
    }

    const prodamusOrderId = `PNC-${eventId}-${currentUserId}-${Date.now()}`;

    // Perform atomic transaction
    const executeBooking = db.transaction(() => {
      // 1. Create booking
      const bookingInsert = db.prepare(`
        INSERT INTO bookings (
          event_id, user_id, ticket_type, quantity,
          amount_paid_rub, pnc_used, payment_status,
          payment_method, prodamus_order_id
        ) VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?)
      `).run(
        eventId,
        currentUserId,
        ticketType,
        quantity,
        totalAmountRub,
        pncUsed,
        paymentMethod,
        prodamusOrderId
      );

      // 2. Increment seats taken
      if (isVip) {
        db.prepare('UPDATE events SET vip_seats_taken = vip_seats_taken + ? WHERE id = ?').run(quantity, eventId);
      } else {
        db.prepare('UPDATE events SET std_seats_taken = std_seats_taken + ? WHERE id = ?').run(quantity, eventId);
      }

      // 3. Deduct PNC if used
      if (pncUsed > 0) {
        db.prepare('UPDATE users SET pnc_balance = pnc_balance - ? WHERE id = ?').run(pncUsed, currentUserId);
        db.prepare(`
          INSERT INTO pnc_transactions (user_id, amount, reason, type)
          VALUES (?, ?, ?, 'ticket_discount')
        `).run(currentUserId, -pncUsed, `-${pncUsed} (Скидка на билет)`);
      }

      // 4. Award XP for booking
      db.prepare('UPDATE users SET xp = xp + ? WHERE id = ?').run(100 * quantity, currentUserId);

      return bookingInsert.lastInsertRowid;
    });

    const bookingId = executeBooking();

    // Send bot push notification
    if (user.telegram_id) {
      import('../services/botService.js').then(({ sendTicketNotification }) => {
        sendTicketNotification(
          user.telegram_id,
          event.title,
          event.date_time,
          event.location,
          ticketType
        );
      });
    }

    // Generate Prodamus URL if user chose external gateway
    let paymentUrl = '';
    if (paymentMethod === 'prodamus' && totalAmountRub > 0) {
      paymentUrl = PaymentService.generatePaymentUrl({
        orderId: prodamusOrderId,
        amountRub: totalAmountRub,
        customerName: user.full_name,
      });
    }

    return res.json({
      success: true,
      bookingId,
      prodamusOrderId,
      paymentUrl,
      amountPaidRub: totalAmountRub,
      pncUsed,
      message: 'Билет успешно забронирован и оплачен!'
    });
  } catch (error: any) {
    console.error('Booking error:', error);
    return res.status(500).json({ error: error.message || 'Booking failed' });
  }
});

// Get user's bookings
bookingsRouter.get('/my', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || 1;
    const bookings = db.prepare(`
      SELECT b.*, e.title as event_title, e.date_time, e.location, e.image_url
      FROM bookings b
      JOIN events e ON e.id = b.event_id
      WHERE b.user_id = ?
      ORDER BY b.created_at DESC
    `).all(currentUserId);

    return res.json(bookings);
  } catch (error: any) {
    console.error('User bookings error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch bookings' });
  }
});
