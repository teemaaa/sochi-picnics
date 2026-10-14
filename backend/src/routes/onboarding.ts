import { Router } from 'express';
import { db } from '../db/database.js';

export const onboardingRouter = Router();

onboardingRouter.post('/complete', (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || req.body.userId;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const {
      fullName,
      city,
      niche,
      requests,
      offers,
      politicalViews,
      foodPreferences,
      bathPreferences,
      hasCar,
      carDistrict,
      carCapacity,
      filledOptionalPart
    } = req.body;

    // Validate required fields
    if (!fullName || !niche || !requests || !offers) {
      return res.status(400).json({ error: 'Please complete all required fields in step 1' });
    }

    const foodPrefStr = Array.isArray(foodPreferences) 
      ? JSON.stringify(foodPreferences) 
      : (foodPreferences || '[]');

    const bonusPnc = filledOptionalPart ? 100 : 0;

    db.prepare(`
      UPDATE users SET
        full_name = ?,
        city = COALESCE(?, 'Сочи'),
        niche = ?,
        requests = ?,
        offers = ?,
        political_views = ?,
        food_preferences = ?,
        bath_preferences = ?,
        has_car = ?,
        car_district = ?,
        car_capacity = ?,
        onboarding_completed = 1,
        pnc_balance = pnc_balance + ?,
        xp = xp + 50
      WHERE id = ?
    `).run(
      fullName,
      city,
      niche,
      requests,
      offers,
      politicalViews || 'Гармония и открытое общение',
      foodPrefStr,
      bathPreferences || 'Мягкий пар и чан',
      hasCar ? 1 : 0,
      carDistrict || null,
      carCapacity || 0,
      bonusPnc,
      userId
    );

    if (bonusPnc > 0) {
      db.prepare(`
        INSERT INTO pnc_transactions (user_id, amount, reason, type)
        VALUES (?, ?, '+100 (Бонус за заполнение анкеты)', 'onboarding')
      `).run(userId, bonusPnc);
    }

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    return res.json({
      success: true,
      user: updatedUser,
      bonusAwarded: bonusPnc
    });
  } catch (error: any) {
    console.error('Onboarding save error:', error);
    return res.status(500).json({ error: error.message || 'Failed to complete onboarding' });
  }
});
