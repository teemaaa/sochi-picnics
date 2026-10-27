import { db } from '../db/database.js';
import { getBotInstance } from './botService.js';

export interface UserPartnerStats {
  status_1: boolean;
  status_2: boolean;
  status_3: boolean;
  status_network_master: boolean;
  ref1Count: number;
  networkCount: number;
  streak: number;
  totalAttended: number;
}

/**
 * Recalculate and update user partner statuses
 * Status 1: 3 visits streak or 3+ total baths
 * Status 2: 10+ direct invited participants
 * Status 3: 100+ direct invited participants (earns 5% on ticket sales)
 * Status Network Master: 1,000+ total participants in 1st + 2nd levels (earns +2% on 2nd level ticket sales)
 */
export function updateUserStatuses(userId: number): UserPartnerStats {
  const user = db.prepare(`
    SELECT id, attendance_streak, total_attended_baths, status_1, status_2, status_3, status_network_master
    FROM users WHERE id = ?
  `).get(userId) as any;

  if (!user) {
    return {
      status_1: false,
      status_2: false,
      status_3: false,
      status_network_master: false,
      ref1Count: 0,
      networkCount: 0,
      streak: 0,
      totalAttended: 0
    };
  }

  // 1. Bath Attendance Streak / Count -> Status 1
  const streak = user.attendance_streak || 0;
  const totalAttended = user.total_attended_baths || 0;
  const isStatus1 = streak >= 3 || totalAttended >= 3;

  // 2. Direct Referrals Count (Level 1) -> Status 2 (10+) & Status 3 (100+)
  const ref1Row = db.prepare(`
    SELECT count(*) as c FROM users 
    WHERE referred_by_id = ? 
      AND onboarding_completed = 1 
      AND TRIM(COALESCE(requests, '')) != ''
  `).get(userId) as any;
  const ref1Count = ref1Row?.c || 0;
  const isStatus2 = ref1Count >= 10;
  const isStatus3 = ref1Count >= 100;

  // 3. Deep Referral Network (Level 1 + Level 2) -> Status Network Master (1000+)
  const networkRow = db.prepare(`
    SELECT count(*) as c FROM users 
    WHERE onboarding_completed = 1 
      AND TRIM(COALESCE(requests, '')) != ''
      AND (
        referred_by_id = ? 
        OR referred_by_id IN (SELECT id FROM users WHERE referred_by_id = ?)
      )
  `).get(userId, userId) as any;
  const networkCount = networkRow?.c || 0;
  const isNetworkMaster = networkCount >= 1000;

  db.prepare(`
    UPDATE users 
    SET status_1 = ?,
        status_2 = ?,
        status_3 = ?,
        status_network_master = ?
    WHERE id = ?
  `).run(isStatus1 ? 1 : 0, isStatus2 ? 1 : 0, isStatus3 ? 1 : 0, isNetworkMaster ? 1 : 0, userId);

  return {
    status_1: isStatus1,
    status_2: isStatus2,
    status_3: isStatus3,
    status_network_master: isNetworkMaster,
    ref1Count,
    networkCount,
    streak,
    totalAttended
  };
}

/**
 * Approve booking payment and process multi-level partner bonuses (5% on 100+ ref and 2% on 1,000+ network)
 */
export async function approveBookingAndProcessBonuses(bookingId: number) {
  const booking = db.prepare(`
    SELECT b.*, u.id as buyer_id, u.telegram_id as buyer_tg_id, u.full_name as buyer_name, u.referred_by_id,
           e.title as event_title, e.date as event_date, e.price_rub
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    JOIN events e ON b.event_id = e.id
    WHERE b.id = ?
  `).get(bookingId) as any;

  if (!booking) {
    throw new Error('Заявка не найдена');
  }

  // 1. Mark booking confirmed
  db.prepare("UPDATE bookings SET status = 'confirmed' WHERE id = ?").run(bookingId);

  // 2. Increment buyer stats
  db.prepare(`
    UPDATE users 
    SET total_attended_baths = total_attended_baths + 1,
        attendance_streak = attendance_streak + 1,
        has_paid_visit = 1
    WHERE id = ?
  `).run(booking.buyer_id);

  // Recalculate buyer statuses (e.g. Status 1)
  updateUserStatuses(booking.buyer_id);

  const ticketCount = Number(booking.ticket_count) || 1;
  const priceRub = Number(booking.amount_rub) || (ticketCount * (Number(booking.price_rub) || 990));
  const bot = getBotInstance();

  // 3. Level 1 Referrer Bonus (5% if referrer has 100+ invites)
  if (booking.referred_by_id) {
    const ref1 = db.prepare('SELECT id, telegram_id, full_name, bonus_balance, pnc_balance FROM users WHERE id = ?').get(booking.referred_by_id) as any;
    if (ref1) {
      const ref1Stats = updateUserStatuses(ref1.id);

      if (ref1Stats.ref1Count >= 100) {
        // 5% bonus from ticket price
        const bonusAmount = Math.max(1, Math.round(priceRub * 0.05));
        db.prepare(`
          UPDATE users 
          SET bonus_balance = bonus_balance + ?, 
              pnc_balance = pnc_balance + ? 
          WHERE id = ?
        `).run(bonusAmount, bonusAmount, ref1.id);

        db.prepare(`
          INSERT INTO bonus_transactions (user_id, amount, reason, type)
          VALUES (?, ?, ?, 'referral_purchase_5pct')
        `).run(
          ref1.id,
          bonusAmount,
          `5% бонус за покупку билета участником ${booking.buyer_name} (СТАТУС-3: 100+ приглашённых)`
        );

        if (bot && ref1.telegram_id) {
          try {
            await bot.api.sendMessage(
              ref1.telegram_id,
              `👑 <b>Партнёрский бонус 5% начислен!</b>\n\n` +
              `Ваш приглашённый <b>${booking.buyer_name}</b> оплатил билет на пикник (${priceRub} ₽).\n` +
              `💰 Вам начислено: <b>+${bonusAmount} PNC</b>!\n` +
              `⭐️ Ваш статус: <b>СТАТУС-3 • Партнёр Клуба</b>\n` +
              `Текущий баланс: <b>${ref1.bonus_balance + bonusAmount} PNC</b>.`,
              { parse_mode: 'HTML' }
            );
          } catch (e) {
            console.warn('Could not send ref1 5% notification:', e);
          }
        }
      }

      // 4. Level 2 Network Bonus (+2% if grandfather has 1,000+ in whole network)
      const ref1Full = db.prepare('SELECT referred_by_id FROM users WHERE id = ?').get(ref1.id) as any;
      if (ref1Full?.referred_by_id) {
        const ref2 = db.prepare('SELECT id, telegram_id, full_name, bonus_balance, pnc_balance FROM users WHERE id = ?').get(ref1Full.referred_by_id) as any;
        if (ref2) {
          const ref2Stats = updateUserStatuses(ref2.id);

          if (ref2Stats.networkCount >= 1000) {
            // 2% network depth bonus
            const bonus2Amount = Math.max(1, Math.round(priceRub * 0.02));
            db.prepare(`
              UPDATE users 
              SET bonus_balance = bonus_balance + ?, 
                  pnc_balance = pnc_balance + ? 
              WHERE id = ?
            `).run(bonus2Amount, bonus2Amount, ref2.id);

            db.prepare(`
              INSERT INTO bonus_transactions (user_id, amount, reason, type)
              VALUES (?, ?, ?, 'network_purchase_2pct')
            `).run(
              ref2.id,
              bonus2Amount,
              `2% бонус глубины сети за покупку билета участником 2-й линии ${booking.buyer_name} (Мастер Сети: 1 000+ участников)`
            );

            if (bot && ref2.telegram_id) {
              try {
                await bot.api.sendMessage(
                  ref2.telegram_id,
                  `⚡ <b>Бонус глубины сети 2% начислен!</b>\n\n` +
                  `Участник 2-й линии вашей партнёрской сети <b>${booking.buyer_name}</b> оплатил участие в банном пикнике (${priceRub} ₽).\n` +
                  `💰 Вам начислено: <b>+${bonus2Amount} PNC</b>!\n` +
                  `⭐️ Ваш статус: <b>МАСТЕР СЕТИ (1 000+ участников)</b>\n` +
                  `Текущий баланс: <b>${ref2.bonus_balance + bonus2Amount} PNC</b>.`,
                  { parse_mode: 'HTML' }
                );
              } catch (e) {
                console.warn('Could not send ref2 2% notification:', e);
              }
            }
          }
        }
      }
    }
  }

  // 5. Notify buyer in Telegram
  if (bot && booking.buyer_tg_id) {
    try {
      await bot.api.sendMessage(
        booking.buyer_tg_id,
        `🎉 <b>Оплата подтверждена!</b>\n\n` +
        `Вы добавлены в официальный список участников Банного Пикника:\n` +
        `📅 <b>Дата:</b> ${booking.event_date}\n` +
        `🔥 <b>Мероприятие:</b> ${booking.event_title}\n` +
        `🎟️ <b>Количество билетов:</b> ${ticketCount} шт\n` +
        (booking.second_guest_name ? `👥 <b>Второй гость:</b> ${booking.second_guest_name}\n` : '') +
        `\nДо встречи на банном пикнике!`,
        { parse_mode: 'HTML' }
      );
    } catch (e) {
      console.warn('Could not send confirmation push to buyer:', e);
    }
  }

  // 6. Process second guest if registered user
  if (booking.second_guest_user_id) {
    try {
      db.prepare(`
        UPDATE users 
        SET total_attended_baths = total_attended_baths + 1,
            attendance_streak = attendance_streak + 1,
            has_paid_visit = 1
        WHERE id = ?
      `).run(booking.second_guest_user_id);
      updateUserStatuses(booking.second_guest_user_id);

      const guestUser = db.prepare('SELECT telegram_id, full_name FROM users WHERE id = ?').get(booking.second_guest_user_id) as any;
      if (bot && guestUser?.telegram_id) {
        await bot.api.sendMessage(
          guestUser.telegram_id,
          `🎉 <b>Вас записали на Банный Пикник!</b>\n\n` +
          `Резидент <b>${booking.buyer_name}</b> оплатил участие и записал вас вторым участником:\n` +
          `📅 <b>Дата:</b> ${booking.event_date}\n` +
          `🔥 <b>Мероприятие:</b> ${booking.event_title}\n\n` +
          `Вы в подтверждённом списке участников! До встречи!`,
          { parse_mode: 'HTML' }
        );
      }
    } catch (e) {
      console.warn('Could not notify second guest:', e);
    }
  }

  return { success: true, bookingId };
}
