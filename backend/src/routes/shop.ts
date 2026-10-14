import { Router } from 'express';
import { db } from '../db/database.js';
import { sendMerchOrderNotification } from '../services/botService.js';

export const shopRouter = Router();

// Get shop items
shopRouter.get('/items', (_req, res) => {
  try {
    const items = db.prepare('SELECT * FROM shop_items WHERE is_available = 1 ORDER BY price_pnc ASC').all();
    return res.json(items);
  } catch (error: any) {
    console.error('Fetch shop items error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch items' });
  }
});

// Purchase item with PNC
shopRouter.post('/purchase', (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || req.body.userId;
    const { itemId } = req.body;

    if (!itemId) {
      return res.status(400).json({ error: 'itemId is required' });
    }

    const item = db.prepare('SELECT * FROM shop_items WHERE id = ?').get(itemId) as any;
    if (!item) {
      return res.status(404).json({ error: 'Shop item not found' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.pnc_balance < item.price_pnc) {
      return res.status(400).json({
        error: `Недостаточно баллов PNC. Требуется: ${item.price_pnc} PNC, на балансе: ${user.pnc_balance} PNC`,
      });
    }

    db.transaction(() => {
      // 1. Deduct PNC and add XP
      db.prepare('UPDATE users SET pnc_balance = pnc_balance - ?, xp = xp + 50 WHERE id = ?').run(
        item.price_pnc,
        userId
      );

      // 2. Add transaction record
      db.prepare(`
        INSERT INTO pnc_transactions (user_id, amount, reason, type)
        VALUES (?, ?, ?, 'merch')
      `).run(userId, -item.price_pnc, `-${item.price_pnc} (Мерч: ${item.title})`);

      // 3. Create shop order
      db.prepare(`
        INSERT INTO shop_orders (user_id, item_id, price_pnc, status)
        VALUES (?, ?, ?, 'completed')
      `).run(userId, itemId, item.price_pnc);
    })();

    // 4. Send bot notification to admins (@Olegkabakov, @Backwood_Blunts)
    sendMerchOrderNotification(
      item.title,
      item.price_pnc,
      user.full_name,
      user.username
    );

    const updatedUser = db.prepare('SELECT pnc_balance, xp FROM users WHERE id = ?').get(userId) as any;

    return res.json({
      success: true,
      message: `Вы успешно приобрели «${item.title}» за ${item.price_pnc} PNC! Заявка передана координаторам клуба.`,
      newBalance: updatedUser.pnc_balance,
      xp: updatedUser.xp,
    });
  } catch (error: any) {
    console.error('Shop purchase error:', error);
    return res.status(500).json({ error: error.message || 'Purchase failed' });
  }
});

// Gamification & Achievements stats
shopRouter.get('/gamification', (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || 1;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;

    const streak = user?.attendance_streak || 3;
    const matchesCount = (db.prepare('SELECT count(*) as count FROM networking_matches WHERE requester_id = ? OR receiver_id = ?').get(userId, userId) as any).count || 12;

    const achievements = [
      {
        id: 'bath_king',
        title: 'Король парилки (5 пикников)',
        icon: '👑',
        condition: 'Посетите 5 банных пикников клуба',
        current: Math.min(5, streak),
        target: 5,
        isCompleted: streak >= 5,
        reward: '+500 PNC и клубная шапка',
      },
      {
        id: 'mountain_expert',
        title: 'Горный эксперт',
        icon: '🏔',
        condition: 'Пройдите 3 горных похода с клубом',
        current: 1,
        target: 3,
        isCompleted: false,
        reward: '+750 PNC и термос клуба',
      },
      {
        id: 'network_master',
        title: 'Мастер связей',
        icon: '🤝',
        condition: 'Проведите 20 деловых мэтчингов',
        current: Math.min(20, matchesCount),
        target: 20,
        isCompleted: matchesCount >= 20,
        reward: '+1000 PNC и VIP-статус на 1 мес',
      },
      {
        id: 'soul_company',
        title: 'Душа компании',
        icon: '📸',
        condition: 'Особое секретное достижение: подвезти участников на 3 выезда',
        current: user?.has_car ? 2 : 0,
        target: 3,
        isCompleted: false,
        isSecret: true,
        reward: '+1500 PNC & Клубный значок',
      },
    ];

    return res.json({
      xp: user?.xp || 320,
      nextLevelXp: 500,
      level: user?.level || 'Амбассадор',
      streak,
      achievements,
      earlyBirdActive: true,
      earlyBirdDiscountPct: 10,
    });
  } catch (error: any) {
    console.error('Gamification stats error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch gamification' });
  }
});
