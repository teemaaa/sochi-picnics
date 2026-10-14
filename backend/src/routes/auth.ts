import { Router } from 'express';
import { db } from '../db/database.js';
import { getBotUsername } from '../services/botService.js';

export const authRouter = Router();

function checkIsAdmin(telegramId?: string | null, username?: string | null): boolean {
  const adminIds = (process.env.ADMIN_TG_IDS || '100001,admin')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  const adminUsernames = (process.env.ADMIN_USERNAMES || 'Olegkabakov,Backwood_Blunts')
    .split(',')
    .map(s => s.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);

  if (telegramId && (adminIds.includes(telegramId.toLowerCase()) || telegramId === '100001')) {
    return true;
  }

  if (username) {
    const cleanUsername = username.trim().replace(/^@/, '').toLowerCase();
    if (adminUsernames.includes(cleanUsername)) {
      return true;
    }
  }

  return false;
}

// Config endpoint for frontend (bot username, etc.)
authRouter.get('/config', (_req, res) => {
  return res.json({
    botUsername: getBotUsername(),
    appUrl: process.env.APP_URL || 'http://localhost:4100',
    adminUsernames: (process.env.ADMIN_USERNAMES || 'Olegkabakov,Backwood_Blunts').split(','),
  });
});

// Auth or auto-login with Telegram initData
authRouter.post('/telegram', (req, res) => {
  try {
    const { initData, demoUserId } = req.body;

    let tgUser: any = null;

    if (initData) {
      const urlParams = new URLSearchParams(initData);
      const userParam = urlParams.get('user');
      if (userParam) {
        tgUser = JSON.parse(userParam);
      }
    }

    // Fallback to demo user if no Telegram user (e.g. testing in browser)
    if (!tgUser) {
      const targetId = demoUserId ? demoUserId.toString() : '100001';
      const existingDemo = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(targetId) as any;
      if (existingDemo) {
        const isAdmin = checkIsAdmin(existingDemo.telegram_id, existingDemo.username);
        if (isAdmin && existingDemo.role !== 'admin') {
          db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existingDemo.id);
          existingDemo.role = 'admin';
        }
        return res.json({
          user: existingDemo,
          botUsername: getBotUsername(),
          token: `demo-token-${existingDemo.id}`
        });
      }
      tgUser = {
        id: 100001,
        first_name: 'Алексей',
        last_name: 'П.',
        username: 'alexey_it',
        photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
      };
    }

    const telegramId = tgUser.id.toString();
    const fullName = `${tgUser.first_name || ''} ${tgUser.last_name || ''}`.trim() || 'Гость Клуба';
    const username = tgUser.username || null;
    const avatarUrl = tgUser.photo_url || null;
    const isAdmin = checkIsAdmin(telegramId, username);

    let user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegramId) as any;

    if (!user) {
      const insert = db.prepare(`
        INSERT INTO users (
          telegram_id, username, full_name, avatar_url,
          pnc_balance, xp, level, role, onboarding_completed
        ) VALUES (
          ?, ?, ?, ?,
          500, 100, 'Резидент', ?, 0
        )
      `).run(telegramId, username, fullName, avatarUrl, isAdmin ? 'admin' : 'user');

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as any;
    } else {
      // Update role if admin
      if (isAdmin && user.role !== 'admin') {
        db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
        user.role = 'admin';
      }
      // Update username if changed
      if (username && user.username !== username) {
        db.prepare("UPDATE users SET username = ? WHERE id = ?").run(username, user.id);
        user.username = username;
      }
    }

    return res.json({
      user,
      botUsername: getBotUsername(),
      token: `user-token-${user.id}`
    });
  } catch (error: any) {
    console.error('Auth error:', error);
    return res.status(500).json({ error: error.message || 'Authentication failed' });
  }
});

// Switch user for easy demo testing
authRouter.get('/demo-users', (_req, res) => {
  const users = db.prepare('SELECT id, telegram_id, username, full_name, niche, level, role, avatar_url FROM users').all();
  return res.json(users);
});

// Get current user profile
authRouter.get('/me', (req, res) => {
  const userId = req.headers['x-user-id'] || 1;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Double check admin status by username
  const isAdmin = checkIsAdmin(user.telegram_id, user.username);
  if (isAdmin && user.role !== 'admin') {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
    user.role = 'admin';
  }

  return res.json({
    ...user,
    botUsername: getBotUsername(),
  });
});
