import { Bot, InlineKeyboard } from 'grammy';
import { db } from '../db/database.js';

let botInstance: Bot | null = null;
let currentBotUsername: string = process.env.BOT_USERNAME || 'PicnicsSochiBot';

export function getBotUsername(): string {
  return currentBotUsername;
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

      // Handle /start with deep linking
      bot.command('start', async (ctx) => {
        const match = ctx.match; // parameter after /start (e.g. ref_1 or card_2)
        const from = ctx.from;
        if (!from) return;

        const tgId = from.id.toString();
        const username = from.username || null;
        const fullName = `${from.first_name || ''} ${from.last_name || ''}`.trim() || 'Резидент';

        // Check if user exists in DB
        let user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(tgId) as any;

        if (!user) {
          // Check if username is admin
          const adminUsernames = (process.env.ADMIN_USERNAMES || '')
            .split(',')
            .map(u => u.trim().replace(/^@/, '').toLowerCase());
          const isAdmin = username && adminUsernames.includes(username.toLowerCase());

          const insert = db.prepare(`
            INSERT INTO users (
              telegram_id, username, full_name, pnc_balance, xp, level, role, onboarding_completed
            ) VALUES (?, ?, ?, 500, 100, 'Резидент', ?, 0)
          `).run(tgId, username, fullName, isAdmin ? 'admin' : 'user');

          user = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as any;
        }

        // Check Deep Link parameter
        if (match && match.startsWith('ref_')) {
          const referrerId = parseInt(match.replace('ref_', ''), 10);
          if (referrerId && referrerId !== user.id && !user.referred_by_id) {
            // Link referrer
            db.prepare('UPDATE users SET referred_by_id = ? WHERE id = ?').run(referrerId, user.id);

            // Credit 500 PNC to referrer
            db.prepare('UPDATE users SET pnc_balance = pnc_balance + 500, xp = xp + 100 WHERE id = ?').run(referrerId);
            db.prepare(`
              INSERT INTO pnc_transactions (user_id, amount, reason, type)
              VALUES (?, 500, '+500 (Реферал)', 'referral')
            `).run(referrerId);

            // Push to referrer
            const referrer = db.prepare('SELECT telegram_id, full_name FROM users WHERE id = ?').get(referrerId) as any;
            if (referrer && referrer.telegram_id) {
              try {
                await bot.api.sendMessage(
                  referrer.telegram_id,
                  `🎉 <b>По вашей клубной ссылке зарегистрировался новый резидент:</b> ${fullName}!\n💰 Вам начислено <b>+500 PNC</b> в баланс лояльности.`,
                  { parse_mode: 'HTML' }
                );
              } catch (err) {
                console.warn('Could not send referral notification to referrer:', err);
              }
            }
          }
        }

        // If opening specific resident card (QR Scan)
        if (match && match.startsWith('card_')) {
          const targetUserId = match.replace('card_', '');
          const cardUrl = `${webAppUrl}?startapp=card_${targetUserId}`;
          const keyboard = new InlineKeyboard();
          if (isHttps) {
            keyboard.webApp('📇 Открыть визитку резидента', cardUrl);
          } else {
            keyboard.url('📇 Открыть визитку резидента', cardUrl);
          }

          return ctx.reply(
            `🌲 <b>КЛУБ «ПИКНИКИ СОЧИ»</b>\n\nВы сканировали клубную визитку резидента! Нажмите кнопку ниже, чтобы открыть контакт и добавить его в сохраненные:`,
            {
              parse_mode: 'HTML',
              reply_markup: keyboard,
            }
          );
        }

        // Default welcome message
        const keyboard = new InlineKeyboard();
        if (isHttps) {
          keyboard.webApp('🔥 Открыть Пикники Сочи', webAppUrl);
        } else {
          keyboard.url('🔥 Открыть Пикники Сочи', webAppUrl);
        }
        keyboard.row().url('💬 Клубный чат', 'https://t.me/Olegkabakov');

        await ctx.reply(
          `🌲 <b>ДОБРО ПОЖАЛОВАТЬ В КЛУБ «ПИКНИКИ СОЧИ»</b>\n\n` +
          `Камерное сообщество предпринимателей, инвесторов и экспертов.\n` +
          `Здесь мы собираемся на видовые банные выезды в Красной Поляне, бизнес-завтраки и закрытый оффлайн-нетворкинг.\n\n` +
          `🔹 <b>Ближайшее событие:</b> Люксовый банный пикник (ЧТ)\n` +
          `🔹 <b>Ваш статус:</b> ${user.level} (${user.pnc_balance} PNC)\n\n` +
          `Нажмите кнопку ниже, чтобы войти в приложение:`,
          {
            parse_mode: 'HTML',
            reply_markup: keyboard,
          }
        );
      });

      // Start polling in background
      bot.start({
        onStart: () => console.log('✅ Telegram Bot polling started successfully'),
      }).catch(err => {
        console.error('Telegram bot error:', err);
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
 * Send meeting match request push notification
 */
export async function sendMatchNotification(
  receiverTgId: string,
  requesterName: string,
  requesterNiche: string,
  requesterRequests: string,
  requesterUsername: string | null
) {
  if (!botInstance) return;
  try {
    const keyboard = new InlineKeyboard();
    if (requesterUsername) {
      keyboard.url('💬 Написать в TG', `https://t.me/${requesterUsername}`);
    }
    const webAppUrl = process.env.WEBAPP_URL || process.env.APP_URL || 'http://localhost:4100';
    keyboard.webApp('🤝 Посмотреть в приложении', webAppUrl);

    await botInstance.api.sendMessage(
      receiverTgId,
      `🤝 <b>Новый запрос на знакомство в клубе!</b>\n\n` +
      `Резидент <b>${requesterName}</b> (${requesterNiche}) хочет познакомиться с вами.\n` +
      `<b>Запросы резидента:</b> <i>${requesterRequests || 'Обмен опытом'}</i>\n\n` +
      `Ответьте взаимностью для проведения продуктивного оффлайн-нетворкинга!`,
      {
        parse_mode: 'HTML',
        reply_markup: keyboard,
      }
    );
  } catch (err) {
    console.warn(`Failed to send match push to ${receiverTgId}:`, err);
  }
}

/**
 * Send carpool passenger notification to driver
 */
export async function sendRideNotification(
  driverTgId: string,
  eventTitle: string,
  passengerName: string,
  passengerUsername: string | null,
  seatsLeft: number
) {
  if (!botInstance) return;
  try {
    const keyboard = new InlineKeyboard();
    if (passengerUsername) {
      keyboard.url('💬 Написать попутчику', `https://t.me/${passengerUsername}`);
    }

    await botInstance.api.sendMessage(
      driverTgId,
      `🚗 <b>Новый попутчик в вашем экипаже!</b>\n\n` +
      `К вам в авто на событие «<b>${eventTitle}</b>» записался <b>${passengerName}</b>` +
      (passengerUsername ? ` (@${passengerUsername})` : '') + `.\n` +
      `Свободных мест в машине осталось: <b>${seatsLeft}</b>.`,
      {
        parse_mode: 'HTML',
        reply_markup: keyboard,
      }
    );
  } catch (err) {
    console.warn(`Failed to send ride notification to ${driverTgId}:`, err);
  }
}

/**
 * Send booking / ticket confirmation
 */
export async function sendTicketNotification(
  userTgId: string,
  eventTitle: string,
  dateTime: string,
  location: string,
  ticketType: string
) {
  if (!botInstance) return;
  try {
    const webAppUrl = process.env.WEBAPP_URL || process.env.APP_URL || 'http://localhost:4100';
    const keyboard = new InlineKeyboard().webApp('🚗 Открыть трансфер и участников', webAppUrl);

    await botInstance.api.sendMessage(
      userTgId,
      `🎟 <b>Ваша проходка успешно подтверждена!</b>\n\n` +
      `Событие: <b>${eventTitle}</b>\n` +
      `📅 Дата: <b>${dateTime}</b>\n` +
      `📍 Локация: <b>${location}</b>\n` +
      `Тариф: <b>${ticketType.toUpperCase()}</b>\n\n` +
      `Вам открыт доступ к списку участников и модулю совместных поездок на авто («Кто на тачке»). До встречи в парилке! 🪵`,
      {
        parse_mode: 'HTML',
        reply_markup: keyboard,
      }
    );
  } catch (err) {
    console.warn(`Failed to send ticket notification to ${userTgId}:`, err);
  }
}

/**
 * Send notification when merchandise order is placed
 */
export async function sendMerchOrderNotification(
  itemTitle: string,
  pricePnc: number,
  buyerName: string,
  buyerUsername: string | null
) {
  if (!botInstance) return;

  // Find admin telegram IDs from DB
  const admins = db.prepare("SELECT telegram_id FROM users WHERE role = 'admin'").all() as any[];

  for (const admin of admins) {
    if (!admin.telegram_id) continue;
    try {
      await botInstance.api.sendMessage(
        admin.telegram_id,
        `🛍 <b>Новый заказ в Магазине PNC!</b>\n\n` +
        `Товар: <b>${itemTitle}</b> (-${pricePnc} PNC)\n` +
        `Резидент: <b>${buyerName}</b>` + (buyerUsername ? ` (@${buyerUsername})` : '') + `\n\n` +
        `Свяжитесь с участником для выдачи клубного мерча.`,
        { parse_mode: 'HTML' }
      );
    } catch (e) {
      // ignore
    }
  }
}

/**
 * Send broadcast message to residents
 */
export async function broadcastMessage(tgIds: string[], text: string): Promise<number> {
  if (!botInstance) return 0;
  let sent = 0;
  for (const tgId of tgIds) {
    try {
      await botInstance.api.sendMessage(tgId, `📢 <b>СООБЩЕНИЕ ОТ АДМИНИСТРАЦИИ КЛУБА:</b>\n\n${text}`, {
        parse_mode: 'HTML',
      });
      sent++;
    } catch (e) {
      // ignore
    }
  }
  return sent;
}
