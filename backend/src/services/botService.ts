import { Bot, InlineKeyboard } from 'grammy';
import { db } from '../db/database.js';
import path from 'path';
import fs from 'fs';

let botInstance: Bot | null = null;
let currentBotUsername: string = process.env.BOT_USERNAME || 'PicnicSochi_bot';

export function getBotUsername(): string {
  return currentBotUsername;
}

export function getBotInstance(): Bot | null {
  return botInstance;
}

export async function initTelegramBot(): Promise<Bot | null> {
  const token = (process.env.BOT_TOKEN || '').replace(/["']/g, '').trim();

  if (!token) {
    console.warn('⚠️ BOT_TOKEN is not set. Bot will not start.');
    return null;
  }

  let attempts = 0;
  while (attempts < 10) {
    try {
      attempts++;
      const bot = new Bot(token);
      botInstance = bot;

      // Fetch live bot info
      const me = await bot.api.getMe();
      currentBotUsername = me.username;
      console.log(`🤖 Telegram Bot connected as @${currentBotUsername} (ID: ${me.id})`);

      const webAppUrl = process.env.WEBAPP_URL || process.env.APP_URL || 'http://localhost:4100';
      const isHttps = webAppUrl.startsWith('https://');

      // 1. Handle /start with deep linking (ref_<userId>)
      bot.command('start', async (ctx) => {
        const match = ctx.match; // parameter after /start (e.g. ref_1)
        const from = ctx.from;
        if (!from) return;

        const tgId = from.id.toString();
        const username = from.username || null;
        const fullName = `${from.first_name || ''} ${from.last_name || ''}`.trim() || 'Резидент';

        // Check if user exists in DB
        let user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(tgId) as any;

        if (!user) {
          const adminUsernames = (process.env.ADMIN_USERNAMES || '')
            .split(',')
            .map(u => u.trim().replace(/^@/, '').toLowerCase());
          const isAdmin = username && adminUsernames.includes(username.toLowerCase());

          const insert = db.prepare(`
            INSERT INTO users (
              telegram_id, username, first_name, last_name, full_name,
              bonus_balance, pnc_balance, role, onboarding_completed
            ) VALUES (?, ?, ?, ?, ?, 0, 0, ?, 0)
          `).run(
            tgId,
            username,
            from.first_name || '',
            from.last_name || '',
            fullName,
            isAdmin ? 'admin' : 'user'
          );

          user = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as any;
        }

        // Handle Referral deep link (ref_<userId>)
        if (match && match.startsWith('ref_')) {
          const referrerId = parseInt(match.replace('ref_', ''), 10);
          if (referrerId && referrerId !== user.id && !user.referred_by_id) {
            // Link referrer
            db.prepare('UPDATE users SET referred_by_id = ? WHERE id = ?').run(referrerId, user.id);

            // Award +100 bonuses to referrer
            db.prepare(`
              UPDATE users 
              SET bonus_balance = bonus_balance + 100,
                  pnc_balance = pnc_balance + 100
              WHERE id = ?
            `).run(referrerId);

            // Check if referrer reached 1000 bonuses -> award STATUS-1
            const referrer = db.prepare('SELECT * FROM users WHERE id = ?').get(referrerId) as any;
            if (referrer && referrer.bonus_balance >= 1000 && !referrer.status_1) {
              db.prepare('UPDATE users SET status_1 = 1 WHERE id = ?').run(referrerId);
            }

            db.prepare(`
              INSERT INTO bonus_transactions (user_id, amount, reason, type)
              VALUES (?, 100, 'Бонус за приглашение нового резидента', 'referral')
            `).run(referrerId);

            // Notify referrer in Telegram
            if (referrer && referrer.telegram_id) {
              try {
                let text = `🎉 <b>По вашей ссылке зарегистрировался новый резидент:</b> ${fullName}!\n` +
                           `💰 Вам начислено <b>+100 бонусов</b>. Текущий баланс: <b>${referrer.bonus_balance + 100} бонусов</b>.`;
                if (referrer.bonus_balance + 100 >= 1000) {
                  text += `\n\n🏅 <b>Поздравляем!</b> Вы набрали 1 000 бонусов и получили <b>СТАТУС-1</b>, а также <b>1 бесплатное посещение пикника</b>!`;
                }
                await bot.api.sendMessage(referrer.telegram_id, text, { parse_mode: 'HTML' });
              } catch (err) {
                console.warn('Could not send referral notification:', err);
              }
            }
          }
        }

        // Handle Resident Card deep link (card_<userId>)
        if (match && match.startsWith('card_')) {
          const cardUserId = parseInt(match.replace('card_', ''), 10);
          if (cardUserId) {
            const resident = db.prepare('SELECT * FROM users WHERE id = ?').get(cardUserId) as any;
            if (resident) {
              const cardKeyboard = new InlineKeyboard();
              const residentUsername = (resident.username || '').replace(/^@/, '');
              if (residentUsername) {
                cardKeyboard.url('💬 Написать в Telegram', `https://t.me/${residentUsername}`);
              }
              const cardAppUrl = `${webAppUrl}?startapp=card_${resident.id}`;
              if (isHttps) {
                cardKeyboard.row().webApp('📲 Открыть визитку в приложении', cardAppUrl);
              } else {
                cardKeyboard.row().url('📲 Открыть визитку', cardAppUrl);
              }

              await ctx.reply(
                `💳 <b>КЛУБНАЯ ВИЗИТКА РЕЗИДЕНТА</b>\n\n` +
                `👤 <b>${resident.full_name}</b>\n` +
                `💼 <b>Ниша:</b> ${resident.niche || 'Резидент клуба'}\n` +
                (resident.requests ? `🔍 <b>Ищет:</b> ${resident.requests}\n` : '') +
                (resident.offers ? `🤝 <b>Может дать:</b> ${resident.offers}\n` : '') +
                `\n🌲 <i>Сообщество «Пикники Сочи»</i>`,
                {
                  parse_mode: 'HTML',
                  reply_markup: cardKeyboard
                }
              );
              return;
            }
          }
        }

        // Welcome message with Mini App WebApp Button
        const keyboard = new InlineKeyboard();
        if (isHttps) {
          keyboard.webApp('🔥 Открыть Пикники Сочи', webAppUrl);
        } else {
          keyboard.url('🔥 Открыть Пикники Сочи (Веб)', webAppUrl);
        }
        keyboard.row().url('💬 Чат с организатором', 'https://t.me/Olegkabakov');

        await ctx.reply(
          `🌲 <b>ДОБРО ПОЖАЛОВАТЬ В КЛУБ «ПИКНИКИ СОЧИ»</b>\n\n` +
          `Камерное сообщество предпринимателей, инвесторов и экспертов.\n` +
          `Каждую неделю мы собираемся на видовые банные пикники в Красной Поляне, паримся с горными травами и ведем живой нетворкинг.\n\n` +
          `🔹 <b>Ближайшие даты:</b> четверги и субботы (выбор из 4 слотов в приложении)\n` +
          `🔹 <b>Ваш бонусный баланс:</b> ${user.bonus_balance || 0} бонусов\n\n` +
          `Нажмите кнопку ниже, чтобы войти в клуб:`,
          {
            parse_mode: 'HTML',
            reply_markup: keyboard,
          }
        );
      });

      // 2. Handle Admin Inline Buttons for Payment Approvals
      bot.callbackQuery(/^approve_booking_(\d+)$/, async (ctx) => {
        const bookingId = parseInt(ctx.match[1], 10);
        const from = ctx.from;
        const adminUsernames = (process.env.ADMIN_USERNAMES || '')
          .split(',')
          .map(u => u.trim().replace(/^@/, '').toLowerCase());
        const isAdmin = from.username && adminUsernames.includes(from.username.toLowerCase());

        if (!isAdmin) {
          return ctx.answerCallbackQuery({ text: 'У вас нет прав администратора', show_alert: true });
        }

        const booking = db.prepare(`
          SELECT b.*, u.telegram_id, u.full_name, e.title as event_title, e.date as event_date
          FROM bookings b
          JOIN users u ON b.user_id = u.id
          JOIN events e ON b.event_id = e.id
          WHERE b.id = ?
        `).get(bookingId) as any;

        if (!booking) {
          return ctx.answerCallbackQuery({ text: 'Заявка не найдена', show_alert: true });
        }

        if (booking.status === 'confirmed') {
          return ctx.answerCallbackQuery({ text: 'Оплата уже подтверждена ранее', show_alert: true });
        }

        // Approve booking
        db.prepare("UPDATE bookings SET status = 'confirmed' WHERE id = ?").run(bookingId);

        // Update user's attended count & streak
        db.prepare(`
          UPDATE users 
          SET total_attended_baths = total_attended_baths + 1,
              attendance_streak = attendance_streak + 1
          WHERE id = ?
        `).run(booking.user_id);

        const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(booking.user_id) as any;
        if (updatedUser.attendance_streak >= 3 && !updatedUser.status_2) {
          db.prepare('UPDATE users SET status_2 = 1 WHERE id = ?').run(booking.user_id);
        }
        if (updatedUser.total_attended_baths >= 10 && !updatedUser.status_3) {
          db.prepare('UPDATE users SET status_3 = 1 WHERE id = ?').run(booking.user_id);
        }

        // Notify user in Telegram
        if (booking.telegram_id) {
          try {
            await bot.api.sendMessage(
              booking.telegram_id,
              `🎉 <b>Оплата подтверждена!</b>\n\n` +
              `Вы внесены в официальный список участников события:\n` +
              `🔥 <b>${booking.event_title}</b>\n` +
              `📅 <b>Дата:</b> ${booking.event_date}\n\n` +
              `Теперь другие участники видят вас в списке даты. До встречи на банном пикнике!`,
              { parse_mode: 'HTML' }
            );
          } catch (e) {
            console.warn('Could not notify user of approval:', e);
          }
        }

        await ctx.answerCallbackQuery({ text: 'Оплата успешно подтверждена!' });
        try {
          await ctx.editMessageCaption({
            caption: (ctx.msg?.caption || '') + `\n\n✅ <b>ОПЛАТА ПОДТВЕРЖДЕНА</b> администратором @${from.username}`,
            parse_mode: 'HTML',
          });
        } catch {}
      });

      bot.callbackQuery(/^reject_booking_(\d+)$/, async (ctx) => {
        const bookingId = parseInt(ctx.match[1], 10);
        const from = ctx.from;
        const adminUsernames = (process.env.ADMIN_USERNAMES || '')
          .split(',')
          .map(u => u.trim().replace(/^@/, '').toLowerCase());
        const isAdmin = from.username && adminUsernames.includes(from.username.toLowerCase());

        if (!isAdmin) {
          return ctx.answerCallbackQuery({ text: 'У вас нет прав администратора', show_alert: true });
        }

        const booking = db.prepare(`
          SELECT b.*, u.telegram_id, e.title as event_title, e.date as event_date
          FROM bookings b
          JOIN users u ON b.user_id = u.id
          JOIN events e ON b.event_id = e.id
          WHERE b.id = ?
        `).get(bookingId) as any;

        if (booking) {
          db.prepare("UPDATE bookings SET status = 'rejected' WHERE id = ?").run(bookingId);
          if (booking.telegram_id) {
            try {
              await bot.api.sendMessage(
                booking.telegram_id,
                `❌ <b>Ваша квитанция на ${booking.event_title} (${booking.event_date}) отклонена.</b>\n` +
                `Пожалуйста, свяжитесь с организатором @Olegkabakov для уточнения деталей.`,
                { parse_mode: 'HTML' }
              );
            } catch {}
          }
        }

        await ctx.answerCallbackQuery({ text: 'Заявка отклонена' });
        try {
          await ctx.editMessageCaption({
            caption: (ctx.msg?.caption || '') + `\n\n❌ <b>ОТКЛОНЕНО</b> администратором @${from.username}`,
            parse_mode: 'HTML',
          });
        } catch {}
      });

      // Start polling
      bot.start({
        onStart: () => console.log('✅ Telegram Bot polling started successfully'),
      }).catch(err => {
        console.error('Telegram bot polling error:', err);
      });

      return bot;
    } catch (error) {
      console.error(`Failed to initialize Telegram Bot (attempt ${attempts}/10):`, error);
      if (attempts < 10) {
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }
  return null;
}

/**
 * Send Receipt to Admins with Inline Confirmation Buttons
 */
export async function sendReceiptToAdmins(
  bookingId: number,
  residentName: string,
  residentContact: string,
  eventDate: string,
  priceRub: number,
  receiptUrl: string
) {
  if (!botInstance) return;

  const adminUsers = db.prepare(`
    SELECT telegram_id, username FROM users WHERE role = 'admin' AND telegram_id IS NOT NULL
  `).all() as any[];

  const caption =
    `🔔 <b>НОВАЯ ОПЛАТА ПО СБП НА ПРОВЕРКУ!</b>\n\n` +
    `👤 <b>Участник:</b> ${residentName} (${residentContact})\n` +
    `📅 <b>Дата пикника:</b> ${eventDate}\n` +
    `💰 <b>Сумма:</b> ${priceRub.toLocaleString('ru-RU')} ₽\n` +
    `🆔 <b>Заявка:</b> #${bookingId}\n\n` +
    `Проверьте квитанцию и подтвердите участие:`;

  const keyboard = new InlineKeyboard()
    .text('✅ Подтвердить оплату', `approve_booking_${bookingId}`)
    .text('❌ Отклонить', `reject_booking_${bookingId}`);

  for (const admin of adminUsers) {
    try {
      if (receiptUrl.startsWith('http://') || receiptUrl.startsWith('https://')) {
        await botInstance.api.sendPhoto(admin.telegram_id, receiptUrl, {
          caption,
          parse_mode: 'HTML',
          reply_markup: keyboard,
        });
      } else {
        // Local file
        const fullPath = path.resolve(process.cwd(), receiptUrl.replace(/^\//, ''));
        if (fs.existsSync(fullPath)) {
          // Send via buffer
          const fileBuffer = fs.readFileSync(fullPath);
          await botInstance.api.sendPhoto(admin.telegram_id, fileBuffer as any, {
            caption,
            parse_mode: 'HTML',
            reply_markup: keyboard,
          });
        } else {
          await botInstance.api.sendMessage(admin.telegram_id, caption, {
            parse_mode: 'HTML',
            reply_markup: keyboard,
          });
        }
      }
    } catch (e) {
      console.warn(`Could not send receipt notification to admin ${admin.username}:`, e);
    }
  }
}

/**
 * Send Raffle Winner Push Notification
 */
export async function sendRaffleWinnerNotification(
  winnerTgId: string,
  currentEventDate: string,
  nextEventDate: string
) {
  if (!botInstance || !winnerTgId) return;

  try {
    await botInstance.api.sendMessage(
      winnerTgId,
      `🎉 <b>ПОЗДРАВЛЯЕМ! ВЫ ПОБЕДИЛИ В РОЗЫГРЫШЕ!</b> 🏆\n\n` +
      `На сегодняшнем Банном Пикнике (${currentEventDate}) рандомайзер клуба выбрал именно вас!\n\n` +
      `🎁 <b>Вам открыта БЕСПЛАТНАЯ ПРОХОДКА на следующий пикник:</b>\n` +
      `📅 <b>Дата:</b> ${nextEventDate}\n` +
      `✨ Вы уже автоматически добавлены в список подтвержденных участников следующего события!\n\n` +
      `Ждем вас с отличным настроением и легким паром! 🔥`,
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    console.warn('Could not send raffle winner push:', err);
  }
}
