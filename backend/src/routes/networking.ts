import { Router } from 'express';
import { db } from '../db/database.js';

export const networkingRouter = Router();

/**
 * Get all club residents with smart search across 5 fields
 */
networkingRouter.get('/residents', (req, res) => {
  const search = req.query.search ? String(req.query.search).trim() : '';

  let query = `
    SELECT id, telegram_id, username, first_name, last_name, full_name,
           avatar_url, niche, requests, offers, contact,
           bonus_balance, status_1, status_2, status_3,
           attendance_streak, total_attended_baths, role, created_at
    FROM users 
    WHERE onboarding_completed = 1
  `;

  let params: any[] = [];

  if (search) {
    query += `
      AND (
        first_name LIKE ? OR
        last_name LIKE ? OR
        full_name LIKE ? OR
        niche LIKE ? OR
        requests LIKE ? OR
        offers LIKE ? OR
        contact LIKE ?
      )
    `;
    const searchPattern = `%${search}%`;
    params = [
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern
    ];
  }

  query += ` ORDER BY status_3 DESC, status_2 DESC, status_1 DESC, total_attended_baths DESC, id ASC`;

  const residents = db.prepare(query).all(...params);

  return res.json({ residents });
});

/**
 * Get single resident by ID
 */
networkingRouter.get('/resident/:id', (req, res) => {
  const residentId = Number(req.params.id);
  const resident = db.prepare(`
    SELECT id, telegram_id, username, first_name, last_name, full_name,
           avatar_url, niche, requests, offers, contact,
           bonus_balance, status_1, status_2, status_3,
           attendance_streak, total_attended_baths, has_paid_visit, role, created_at
    FROM users 
    WHERE id = ?
  `).get(residentId);

  if (!resident) {
    return res.status(404).json({ error: 'Резидент не найден' });
  }

  return res.json({ resident });
});
