import { Router } from 'express';
import crypto from 'crypto';
import { db } from '../db/database.js';
import { getBotUsername } from '../services/botService.js';

export const authRouter = Router();

function checkIsAdmin(telegramId?: string | null, username?: string | null): boolean {
  const adminUsernames = (process.env.ADMIN_USERNAMES || '')
    .split(',')
    .map(u => u.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);

  const adminTgIds = (process.env.ADMIN_TG_IDS || '')
    .split(',')
    .map(id => id.trim())
    .filter(Boolean);

  if (username && adminUsernames.includes(username.toLowerCase())) {
    return true;
  }
  if (telegramId && adminTgIds.includes(telegramId)) {
    return true;
  }
  return false;
}

authRouter.get('/config', (_req, res) => {
  const botUsername = getBotUsername();
  const defaultEvent = db.prepare('SELECT sbp_phone, sbp_bank, sbp_recipient FROM events ORDER BY date ASC LIMIT 1').get() as any;

  res.json({
    botUsername,
    appUrl: process.env.APP_URL || 'http://localhost:4100',
    sbp_phone: defaultEvent?.sbp_phone || '+7 (928) 445-88-22',
    sbp_bank: defaultEvent?.sbp_bank || 'Т-Банк / Сбербанк',
    sbp_recipient: defaultEvent?.sbp_recipient || 'Олег К.',
    adminUsernames: (process.env.ADMIN_USERNAMES || 'Olegkabakov,Backwood_Blunts').split(',')
  });
});

/**
 * Universal Auth: works for both Telegram Mini App (initData) and Web Browser (telegram_id / auth_tg_id / username)
 */
authRouter.post('/me', (req, res) => {
  const { initData, telegram_id, auth_tg_id, username: webUsername } = req.body;

  let tgUser: any = null;

  // 1. Try parsing Telegram WebApp initData
  if (initData) {
    try {
      const params = new URLSearchParams(initData);
      const userParam = params.get('user');
      if (userParam) {
        tgUser = JSON.parse(userParam);
      }
    } catch (e) {
      console.warn('Failed to parse initData user:', e);
    }
  }

  // 2. Try explicit query/body params (e.g. from web link or localStorage)
  if (!tgUser) {
    const rawId = auth_tg_id || telegram_id;
    if (rawId) {
      const existing = db.prepare('SELECT * FROM users WHERE telegram_id = ? OR id = ?').get(String(rawId), Number(rawId) || 0) as any;
      if (existing) {
        // Update admin role if needed
        const isAdmin = checkIsAdmin(existing.telegram_id, existing.username);
        if (isAdmin && existing.role !== 'admin') {
          db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
          existing.role = 'admin';
        }
        return res.json({
          user: existing,
          botUsername: getBotUsername(),
          token: `token-${existing.id}`
        });
      }
    }

    if (webUsername) {
      const cleanUser = webUsername.replace(/^@/, '').trim();
      const existing = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)').get(cleanUser) as any;
      if (existing) {
        const isAdmin = checkIsAdmin(existing.telegram_id, existing.username);
        if (isAdmin && existing.role !== 'admin') {
          db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
          existing.role = 'admin';
        }
        return res.json({
          user: existing,
          botUsername: getBotUsername(),
          token: `token-${existing.id}`
        });
      }
    }
  }

  // 3. If Telegram User was parsed from initData
  if (tgUser && tgUser.id) {
    const telegramId = tgUser.id.toString();
    const username = tgUser.username || null;
    const firstName = tgUser.first_name || '';
    const lastName = tgUser.last_name || '';
    const fullName = `${firstName} ${lastName}`.trim() || 'Гость Клуба';
    const avatarUrl = tgUser.photo_url || null;
    const isAdmin = checkIsAdmin(telegramId, username);

    let user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegramId) as any;

    if (!user) {
      const insert = db.prepare(`
        INSERT INTO users (
          telegram_id, username, first_name, last_name, full_name, avatar_url,
          bonus_balance, pnc_balance, role, onboarding_completed
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          0, 0, ?, 0
        )
      `).run(
        telegramId,
        username,
        firstName,
        lastName,
        fullName,
        avatarUrl,
        isAdmin ? 'admin' : 'user'
      );

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as any;
    } else {
      // Update role if changed to admin
      if (isAdmin && user.role !== 'admin') {
        db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
        user.role = 'admin';
      }
      if (avatarUrl && avatarUrl !== user.avatar_url) {
        db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, user.id);
        user.avatar_url = avatarUrl;
      }
    }

    return res.json({
      user,
      botUsername: getBotUsername(),
      token: `token-${user.id}`
    });
  }

  // 4. Fallback for unauthenticated Web visitors: return null user so Frontend displays Web Login
  return res.json({
    user: null,
    botUsername: getBotUsername(),
    isWebVisitor: true
  });
});

/**
 * Quick Web Login by Telegram username or Phone
 */
authRouter.post('/web-login', (req, res) => {
  const { contact } = req.body;
  if (!contact || typeof contact !== 'string' || !contact.trim()) {
    return res.status(400).json({ error: 'Укажите ваш Telegram @username или телефон' });
  }

  const cleanContact = contact.trim().replace(/^@/, '');
  const isAdmin = checkIsAdmin(null, cleanContact);

  let user = db.prepare(`
    SELECT * FROM users 
    WHERE LOWER(username) = LOWER(?) OR contact LIKE ?
  `).get(cleanContact, `%${cleanContact}%`) as any;

  if (!user) {
    // Generate web guest user
    const pseudoTgId = `web_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const insert = db.prepare(`
      INSERT INTO users (
        telegram_id, username, full_name, contact,
        bonus_balance, pnc_balance, role, onboarding_completed
      ) VALUES (?, ?, ?, ?, 0, 0, ?, 0)
    `).run(
      pseudoTgId,
      cleanContact,
      cleanContact,
      `@${cleanContact}`,
      isAdmin ? 'admin' : 'user'
    );
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as any;
  } else if (isAdmin && user.role !== 'admin') {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
    user.role = 'admin';
  }

  return res.json({
    user,
    botUsername: getBotUsername(),
    token: `token-${user.id}`
  });
});
