import { Bot, InlineKeyboard, InputFile } from 'grammy';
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

      // Bind WebApp Menu Button
      try {
        if (isHttps) {
          await bot.api.setChatMenuButton({
            menu_button: {
              type: 'web_app',
              text: '🔥 Войти в клуб',
              web_app: { url: webAppUrl }
            }
          });
          console.log(`✅ WebApp Chat Menu Button set to: ${webAppUrl}`);
        }
      } catch (err) {
        console.warn('Could not set ChatMenuButton:', err);
      }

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
          keyboard.webApp('🔥 Войти в клуб', webAppUrl);
        } else {
          keyboard.url('🔥 Войти в клуб (Веб)', webAppUrl);
        }

        await ctx.reply(
          `🌲 <b>ДОБРО ПОЖАЛОВАТЬ В КЛУБ «ПИКНИКИ СОЧИ»</b>\n\n` +
          `🌿 Сообщество предпринимателей и активных людей Сочи.\n\n` +
          `🔥 Каждая суббота: Баня + Шашлык + Пикник + Нетворкинг\n` +
          `🤝 Встреча друзей, отдых и новые знакомства.\n\n` +
          `- 40 человек\n` +
          `- 990 руб/чел\n` +
          `- 12:00 – 17:00\n\n` +
          `Нажмите кнопку ниже⏬, чтобы войти в приложение\n` +
          `(Под сообщением кнопка WebApp 🔥 Войти в клуб).`,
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

        // Approve booking & process partner multi-level bonuses
        const { approveBookingAndProcessBonuses } = await import('./bonusService.js');
        await approveBookingAndProcessBonuses(bookingId);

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

        const reasonKeyboard = new InlineKeyboard()
          .text('🔍 Чек не читается', `rej_res_${bookingId}_unread`)
          .row()
          .text('💳 Перевод не поступил', `rej_res_${bookingId}_nopay`)
          .row()
          .text('⚠️ Неверная сумма', `rej_res_${bookingId}_wrongsum`)
          .row()
          .text('❌ Отклонить без причины', `rej_res_${bookingId}_none`);

        await ctx.answerCallbackQuery({ text: 'Выберите причину отклонения' });
        try {
          await ctx.editMessageReplyMarkup({ reply_markup: reasonKeyboard });
        } catch {}
      });

      bot.callbackQuery(/^rej_res_(\d+)_(unread|nopay|wrongsum|none)$/, async (ctx) => {
        const bookingId = parseInt(ctx.match[1], 10);
        const code = ctx.match[2];
        const from = ctx.from;
        const adminUsernames = (process.env.ADMIN_USERNAMES || '')
          .split(',')
          .map(u => u.trim().replace(/^@/, '').toLowerCase());
        const isAdmin = from.username && adminUsernames.includes(from.username.toLowerCase());

        if (!isAdmin) {
          return ctx.answerCallbackQuery({ text: 'У вас нет прав администратора', show_alert: true });
        }

        const reasonMap: Record<string, string> = {
          unread: 'Чек не читается / размыт',
          nopay: 'Перевод по СБП не поступил на указанный счет',
          wrongsum: 'Сумма перевода не совпадает со стоимостью билетов',
          none: 'Не указана'
        };
        const reason = reasonMap[code] || 'Не указана';

        const booking = db.prepare(`
          SELECT b.*, u.telegram_id, e.title as event_title, e.date as event_date
          FROM bookings b
          JOIN users u ON b.user_id = u.id
          JOIN events e ON b.event_id = e.id
          WHERE b.id = ?
        `).get(bookingId) as any;

        if (booking) {
          db.prepare("UPDATE bookings SET status = 'rejected', rejection_reason = ? WHERE id = ?").run(reason, bookingId);
          if (booking.telegram_id) {
            try {
              await bot.api.sendMessage(
                booking.telegram_id,
                `❌ <b>Ваша квитанция на ${booking.event_title} (${booking.event_date}) отклонена.</b>\n\n` +
                `<b>Причина:</b> ${reason}\n\n` +
                `Пожалуйста, проверьте квитанцию или свяжитесь с организатором @Olegkabakov для уточнения.`,
                { parse_mode: 'HTML' }
              );
            } catch {}
          }
        }

        await ctx.answerCallbackQuery({ text: `Отклонено: ${reason}` });
        try {
          await ctx.editMessageCaption({
            caption: (ctx.msg?.caption || '') + `\n\n❌ <b>ОТКЛОНЕНО</b> администратором @${from.username}\n<b>Причина:</b> ${reason}`,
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
  receiptUrl: string,
  ticketCount: number = 1,
  secondGuestName?: string
) {
  if (!botInstance) {
    console.warn('⚠️ Telegram bot instance is not initialized, cannot send receipt notification');
    return;
  }

  const adminUsernames = (process.env.ADMIN_USERNAMES || 'Olegkabakov,Backwood_Blunts,alexander_b')
    .split(',')
    .map(u => u.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);

  // Find all admins: both by role = 'admin' AND by username list
  const placeholders = adminUsernames.map(() => '?').join(',');
  const query = `
    SELECT DISTINCT telegram_id, username, full_name 
    FROM users 
    WHERE telegram_id IS NOT NULL 
      AND (
        role = 'admin' 
        ${adminUsernames.length > 0 ? `OR LOWER(REPLACE(COALESCE(username, ''), '@', '')) IN (${placeholders})` : ''}
      )
  `;
  const adminUsers = db.prepare(query).all(...adminUsernames) as any[];

  if (!adminUsers || adminUsers.length === 0) {
    console.warn('⚠️ No admin users found with telegram_id to send receipt notification');
    return;
  }

  const appUrl = (process.env.APP_URL || process.env.WEBAPP_URL || 'https://pikniki-sochi.bog-distsipliny.ru').replace(/\/$/, '');
  const receiptFullUrl = receiptUrl.startsWith('http') ? receiptUrl : `${appUrl}${receiptUrl.startsWith('/') ? '' : '/'}${receiptUrl}`;

  const caption =
    `🔔 <b>НОВАЯ ОПЛАТА ПО СБП НА ПРОВЕРКУ!</b>\n\n` +
    `👤 <b>Участник:</b> ${residentName} (${residentContact})\n` +
    `📅 <b>Дата пикника:</b> ${eventDate}\n` +
    `🎟️ <b>Билетов:</b> ${ticketCount || 1} шт\n` +
    (secondGuestName ? `👥 <b>Второй гость:</b> ${secondGuestName}\n` : '') +
    `💰 <b>Сумма перевода:</b> ${priceRub.toLocaleString('ru-RU')} ₽\n` +
    `🆔 <b>Заявка:</b> #${bookingId}\n` +
    `📎 <a href="${receiptFullUrl}">Открыть чек / квитанцию</a>\n\n` +
    `Проверьте квитанцию и подтвердите участие:`;

  const keyboard = new InlineKeyboard()
    .text(`✅ Подтвердить ID ${bookingId}`, `approve_booking_${bookingId}`)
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
        const fullPath = path.resolve(process.cwd(), receiptUrl.replace(/^\//, ''));
        if (fs.existsSync(fullPath)) {
          await botInstance.api.sendPhoto(admin.telegram_id, new InputFile(fullPath), {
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
      console.log(`✅ Sent receipt notification for booking #${bookingId} to admin @${admin.username || admin.telegram_id}`);
    } catch (photoErr) {
      console.warn(`Could not send photo to admin ${admin.telegram_id} (@${admin.username}), attempting text fallback:`, photoErr);
      try {
        await botInstance.api.sendMessage(admin.telegram_id, caption, {
          parse_mode: 'HTML',
          reply_markup: keyboard,
        });
        console.log(`✅ Sent fallback text receipt notification to admin @${admin.username || admin.telegram_id}`);
      } catch (textErr) {
        console.error(`Failed completely to send receipt notification to admin ${admin.telegram_id}:`, textErr);
      }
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

/**
 * Notify Admins of New Resident Registration
 */
export async function notifyAdminsNewUser(newUser: any, inviterName: string | null) {
  if (!botInstance) return;
  const adminUsers = db.prepare(`
    SELECT telegram_id FROM users WHERE role = 'admin' AND telegram_id IS NOT NULL
  `).all() as any[];

  const text =
    `🆕 <b>Новый резидент в клубе:</b> ${newUser.full_name} (${newUser.niche || 'Без ниши'})\n` +
    `👤 <b>Пригласил:</b> ${inviterName || 'Прямой вход'}\n` +
    `📱 <b>Контакт:</b> ${newUser.contact || (newUser.username ? `@${newUser.username}` : 'Не указан')}`;

  for (const admin of adminUsers) {
    try {
      await botInstance.api.sendMessage(admin.telegram_id, text, { parse_mode: 'HTML' });
    } catch {}
  }
}

/**
 * Send Promo Video with User Referral Links to User's PM
 */
export async function sendPromoVideoToUser(telegramId: string, userId: number, userName: string) {
  if (!botInstance || !telegramId) return false;
  const tgLink = `https://t.me/${currentBotUsername}?start=ref_${userId}`;
  const webLink = `https://pikniki-sochi.bog-distsipliny.ru/?ref=${userId}`;

  const caption =
    `🌲 <b>КЛУБ «ПИКНИКИ СОЧИ»</b>\n` +
    `🌿 Сообщество предпринимателей и активных людей Сочи.\n\n` +
    `🔥 Каждая суббота с 12:00 до 17:00: Баня + Пикник + Шашлык + Нетворкинг\n` +
    `🤝 40 человек | 990 руб/чел\n\n` +
    `🌲 <b>Приглашение от:</b> ${userName}\n\n` +
    `❤️ <b>ПРИСОЕДИНЯЙТЕСЬ:</b>\n` +
    `📲 В Telegram: ${tgLink}\n` +
    `🌐 В браузере: ${webLink}`;

  const videoPaths = [
    path.resolve(process.cwd(), 'media/promo.mp4'),
    path.resolve(process.cwd(), 'frontend/public/media/promo.mp4'),
    path.resolve(process.cwd(), '../frontend/public/media/promo.mp4'),
    path.resolve(process.cwd(), 'screenshots-reference/05.10.26/FILE 2026-10-25 14:36:48.mp4')
  ];

  let videoFound = '';
  for (const vp of videoPaths) {
    if (fs.existsSync(vp)) {
      videoFound = vp;
      break;
    }
  }

  try {
    if (videoFound) {
      const videoBuffer = fs.readFileSync(videoFound);
      await botInstance.api.sendVideo(telegramId, videoBuffer as any, {
        caption,
        parse_mode: 'HTML'
      });
      return true;
    } else {
      await botInstance.api.sendMessage(telegramId, caption, { parse_mode: 'HTML' });
      return true;
    }
  } catch (err) {
    console.warn('Error sending promo video:', err);
    try {
      await botInstance.api.sendMessage(telegramId, caption, { parse_mode: 'HTML' });
      return true;
    } catch {}
    return false;
  }
}

/**
 * Notify User of Payment Confirmation
 */
export async function notifyUserPaymentConfirmed(telegramId: string, eventTitle: string, eventDate: string) {
  if (!botInstance || !telegramId) return;
  try {
    await botInstance.api.sendMessage(
      telegramId,
      `✅ <b>Ваша оплата подтверждена!</b>\n\n` +
      `Вы в официальном списке участников на <b>${eventDate}</b> (${eventTitle}).\n\n` +
      `Ждем вас с отличным настроением! До встречи на Банном Пикнике! 🔥`,
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    console.warn('Could not send confirmation push to user:', err);
  }
}

/**
 * Broadcast Message to a List of Telegram IDs
 */
export async function broadcastToRecipients(
  recipientTgIds: string[],
  text: string,
  mediaBuffer?: Buffer,
  mediaType?: 'photo' | 'video'
): Promise<{ total: number; sent: number; failed: number }> {
  if (!botInstance) return { total: 0, sent: 0, failed: 0 };
  let sent = 0;
  let failed = 0;

  for (const tgId of recipientTgIds) {
    try {
      if (mediaBuffer && mediaType === 'video') {
        await botInstance.api.sendVideo(tgId, mediaBuffer as any, { caption: text, parse_mode: 'HTML' });
      } else if (mediaBuffer && mediaType === 'photo') {
        await botInstance.api.sendPhoto(tgId, mediaBuffer as any, { caption: text, parse_mode: 'HTML' });
      } else {
        await botInstance.api.sendMessage(tgId, text, { parse_mode: 'HTML' });
      }
      sent++;
      await new Promise(r => setTimeout(r, 60));
    } catch (e) {
      failed++;
    }
  }

  return { total: recipientTgIds.length, sent, failed };
}
