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
    SELECT id, first_name, last_name, full_name, niche, avatar_url, created_at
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
  const appUrl = process.env.APP_URL || 'http://localhost:4100';

  const tgReferralLink = `https://t.me/${botUsername}?start=ref_${user.id}`;
  const webReferralLink = `${appUrl}/?ref=${user.id}`;

  return res.json({
    user,
    referrals,
    transactions,
    referralLinks: {
      telegram: tgReferralLink,
      web: webReferralLink
    }
  });
});

profileRouter.put('/update', (req, res) => {
  const { userId, first_name, last_name, niche, requests, offers, contact } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'Не указан ID пользователя' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  const cleanFirst = (first_name || '').trim();
  const cleanLast = (last_name || '').trim();
  const cleanFullName = `${cleanFirst} ${cleanLast}`.trim();

  db.prepare(`
    UPDATE users 
    SET first_name = COALESCE(NULLIF(?, ''), first_name),
        last_name = COALESCE(NULLIF(?, ''), last_name),
        full_name = COALESCE(NULLIF(?, ''), full_name),
        niche = COALESCE(NULLIF(?, ''), niche),
        requests = COALESCE(NULLIF(?, ''), requests),
        offers = COALESCE(NULLIF(?, ''), offers),
        contact = COALESCE(NULLIF(?, ''), contact)
    WHERE id = ?
  `).run(cleanFirst, cleanLast, cleanFullName, (niche || '').trim(), (requests || '').trim(), (offers || '').trim(), (contact || '').trim(), userId);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  return res.json({ success: true, user: updated });
});
