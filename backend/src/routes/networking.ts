import { Router } from 'express';
import { db } from '../db/database.js';

export const networkingRouter = Router();

/**
 * Get all club residents with smart search across 5 fields
 */
networkingRouter.get('/residents', (req, res) => {
  const search = req.query.search ? String(req.query.search).trim() : '';
  const carOnly = req.query.carOnly === 'true' || req.query.hasCar === 'true';
  const podcastOnly = req.query.podcastOnly === 'true' || req.query.readyForPodcast === 'true';
  const folderId = req.query.folderId ? Number(req.query.folderId) : null;

  let query = `
    SELECT id, telegram_id, username, first_name, last_name, full_name,
           avatar_url, niche, requests, offers, contact,
           has_car, car_status, car_details, in_discipline_game, ready_for_podcast,
           bonus_balance, status_1, status_2, status_3,
           attendance_streak, total_attended_baths, role, onboarding_completed, created_at
    FROM users 
    WHERE onboarding_completed = 1 
      AND TRIM(COALESCE(requests, '')) != '' 
      AND TRIM(COALESCE(offers, '')) != ''
      AND full_name != 'Администратор'
  `;

  let params: any[] = [];

  if (carOnly) {
    query += ` AND (has_car = 1 OR car_status = 'driver')`;
  }

  if (podcastOnly) {
    query += ` AND ready_for_podcast = 1`;
  }

  if (folderId) {
    query += ` AND id IN (SELECT user_id FROM folder_members WHERE folder_id = ?)`;
    params.push(folderId);
  }

  if (search) {
    query += `
      AND (
        first_name LIKE ? OR
        last_name LIKE ? OR
        full_name LIKE ? OR
        niche LIKE ? OR
        requests LIKE ? OR
        offers LIKE ? OR
        contact LIKE ? OR
        car_details LIKE ?
      )
    `;
    const searchPattern = `%${search}%`;
    params.push(
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern
    );
  }

  query += ` ORDER BY status_3 DESC, status_2 DESC, status_1 DESC, total_attended_baths DESC, id ASC`;

  const rawResidents = db.prepare(query).all(...params) as any[];
  const residents = rawResidents.map((r: any) => ({
    ...r,
    in_discipline_game: Boolean(r.in_discipline_game),
    has_car: Boolean(r.has_car),
    ready_for_podcast: Boolean(r.ready_for_podcast),
    status_1: Boolean(r.status_1),
    status_2: Boolean(r.status_2),
    status_3: Boolean(r.status_3)
  }));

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
           has_car, car_status, car_details, in_discipline_game, ready_for_podcast,
           bonus_balance, status_1, status_2, status_3,
           attendance_streak, total_attended_baths, has_paid_visit, role, created_at
    FROM users 
    WHERE id = ?
  `).get(residentId) as any;

  if (!resident) {
    return res.status(404).json({ error: 'Резидент не найден' });
  }

  return res.json({
    resident: {
      ...resident,
      in_discipline_game: Boolean(resident.in_discipline_game),
      has_car: Boolean(resident.has_car),
      ready_for_podcast: Boolean(resident.ready_for_podcast),
      status_1: Boolean(resident.status_1),
      status_2: Boolean(resident.status_2),
      status_3: Boolean(resident.status_3)
    }
  });
});
