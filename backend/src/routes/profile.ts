import { Router } from 'express';
import { db } from '../db/database.js';

export const profileRouter = Router();

// Get club profile details
profileRouter.get('/details', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || 1;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUserId) as any;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const transactions = db.prepare(`
      SELECT * FROM pnc_transactions 
      WHERE user_id = ? 
      ORDER BY id DESC 
      LIMIT 20
    `).all(currentUserId);

    const botUsername = process.env.BOT_USERNAME || 'PicnicsSochiBot';
    const referralLink = `https://t.me/${botUsername}?start=ref_${user.id}`;

    // Level progression
    const xpNeededForNext = user.level === 'Резидент' ? 300 : user.level === 'Амбассадор' ? 500 : 1000;
    const nextLevelName = user.level === 'Резидент' ? 'Амбассадор' : user.level === 'Амбассадор' ? 'Бог Дисциплины' : 'Максимальный';

    return res.json({
      user,
      card: {
        type: user.is_vip ? 'VIP ЗОЛОТАЯ' : 'КЛУБНАЯ КАРТА: ЗОЛОТАЯ',
        holderName: user.full_name,
        validThru: '12/26',
        pncBalance: user.pnc_balance,
      },
      transactions,
      referral: {
        link: referralLink,
        bonusPerFriend: 500
      },
      progress: {
        currentXp: user.xp,
        neededXp: xpNeededForNext,
        level: user.level,
        nextLevel: nextLevelName,
        streak: user.attendance_streak
      }
    });
  } catch (error: any) {
    console.error('Profile details error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch profile' });
  }
});

// Update profile preferences
profileRouter.put('/update', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || req.body.userId;
    const {
      fullName,
      niche,
      requests,
      offers,
      politicalViews,
      foodPreferences,
      bathPreferences,
      hasCar,
      carDistrict,
      carCapacity
    } = req.body;

    const foodPrefStr = Array.isArray(foodPreferences) 
      ? JSON.stringify(foodPreferences) 
      : (foodPreferences || '[]');

    db.prepare(`
      UPDATE users SET
        full_name = COALESCE(?, full_name),
        niche = COALESCE(?, niche),
        requests = COALESCE(?, requests),
        offers = COALESCE(?, offers),
        political_views = COALESCE(?, political_views),
        food_preferences = COALESCE(?, food_preferences),
        bath_preferences = COALESCE(?, bath_preferences),
        has_car = COALESCE(?, has_car),
        car_district = COALESCE(?, car_district),
        car_capacity = COALESCE(?, car_capacity)
      WHERE id = ?
    `).run(
      fullName,
      niche,
      requests,
      offers,
      politicalViews,
      foodPrefStr,
      bathPreferences,
      hasCar !== undefined ? (hasCar ? 1 : 0) : null,
      carDistrict,
      carCapacity,
      currentUserId
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUserId);
    return res.json({ success: true, user: updated });
  } catch (error: any) {
    console.error('Profile update error:', error);
    return res.status(500).json({ error: error.message || 'Failed to update profile' });
  }
});
