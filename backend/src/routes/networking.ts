import { Router } from 'express';
import { db } from '../db/database.js';
import { computeAiMatches } from '../services/aiMatchingService.js';

export const networkingRouter = Router();

// Get resident catalog
networkingRouter.get('/residents', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || 1;
    const { search, niche, location, filter } = req.query;

    let query = 'SELECT * FROM users WHERE id != ?';
    const params: any[] = [currentUserId];

    if (search) {
      query += ` AND (full_name LIKE ? OR niche LIKE ? OR requests LIKE ? OR offers LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    if (niche && niche !== 'all') {
      query += ` AND niche LIKE ?`;
      params.push(`%${niche}%`);
    }

    if (location && location !== 'all') {
      query += ` AND (city LIKE ? OR car_district LIKE ?)`;
      params.push(`%${location}%`, `%${location}%`);
    }

    const residents = db.prepare(query).all(...params) as any[];

    // Check saved contacts and matches status
    const savedContacts = db.prepare('SELECT contact_user_id FROM saved_contacts WHERE user_id = ?').all(currentUserId) as any[];
    const savedSet = new Set(savedContacts.map(s => s.contact_user_id));

    const matches = db.prepare(`
      SELECT receiver_id, status FROM networking_matches WHERE requester_id = ?
    `).all(currentUserId) as any[];
    const matchStatusMap = new Map(matches.map(m => [m.receiver_id, m.status]));

    const currentUser = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUserId);
    const aiMatches = computeAiMatches(currentUser, residents);
    const scoreMap = new Map(aiMatches.map(m => [m.userId, m]));

    const formatted = residents.map(r => {
      const matchData = scoreMap.get(r.id);
      return {
        id: r.id,
        telegram_id: r.telegram_id,
        username: r.username,
        full_name: r.full_name,
        avatar_url: r.avatar_url,
        city: r.city,
        niche: r.niche,
        requests: r.requests,
        offers: r.offers,
        level: r.level,
        is_vip: !!r.is_vip,
        has_car: !!r.has_car,
        car_district: r.car_district,
        is_saved: savedSet.has(r.id),
        match_status: matchStatusMap.get(r.id) || null,
        ai_score: matchData ? matchData.score : 70,
        match_reasons: matchData ? matchData.matchReasons : ['Общие бизнес-интересы'],
        is_online: true
      };
    });

    if (filter === 'smart') {
      formatted.sort((a, b) => b.ai_score - a.ai_score);
    }

    return res.json(formatted);
  } catch (error: any) {
    console.error('Fetch residents error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch residents' });
  }
});

// AI Matches for banner and recommendations widget
networkingRouter.get('/ai-matches', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || 1;
    const currentUser = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUserId);
    if (!currentUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const otherUsers = db.prepare('SELECT * FROM users WHERE id != ?').all(currentUserId);
    const matches = computeAiMatches(currentUser, otherUsers).slice(0, 4);

    return res.json(matches);
  } catch (error: any) {
    console.error('AI matches error:', error);
    return res.status(500).json({ error: error.message || 'Failed to compute matches' });
  }
});

// Send meeting match request ("Запросить встречу")
networkingRouter.post('/match-request', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || req.body.userId;
    const { targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required' });
    }

    const existing = db.prepare(`
      SELECT * FROM networking_matches 
      WHERE (requester_id = ? AND receiver_id = ?) 
         OR (requester_id = ? AND receiver_id = ?)
    `).get(currentUserId, targetUserId, targetUserId, currentUserId) as any;

    if (existing) {
      return res.json({
        success: true,
        status: existing.status,
        message: 'Запрос на встречу уже отправлен!'
      });
    }

    db.prepare(`
      INSERT INTO networking_matches (requester_id, receiver_id, status)
      VALUES (?, ?, 'pending')
    `).run(currentUserId, targetUserId);

    // Award +50 XP for networking activity
    db.prepare('UPDATE users SET xp = xp + 50 WHERE id = ?').run(currentUserId);

    // Bot push notification
    const requester = db.prepare('SELECT full_name, niche, requests, username FROM users WHERE id = ?').get(currentUserId) as any;
    const receiver = db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(targetUserId) as any;

    if (receiver && receiver.telegram_id && requester) {
      import('../services/botService.js').then(({ sendMatchNotification }) => {
        sendMatchNotification(
          receiver.telegram_id,
          requester.full_name,
          requester.niche || 'Резидент клуба',
          requester.requests || 'Обмен опытом и нетворкинг',
          requester.username
        );
      });
    }

    return res.json({
      success: true,
      status: 'pending',
      message: 'Запрос на встречу успешно отправлен резиденту!'
    });
  } catch (error: any) {
    console.error('Match request error:', error);
    return res.status(500).json({ error: error.message || 'Failed to send match request' });
  }
});

// Save contact ("Сохранить визитку")
networkingRouter.post('/save-contact', (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || req.body.userId;
    const { targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required' });
    }

    const existing = db.prepare(`
      SELECT * FROM saved_contacts WHERE user_id = ? AND contact_user_id = ?
    `).get(currentUserId, targetUserId);

    if (existing) {
      db.prepare(`
        DELETE FROM saved_contacts WHERE user_id = ? AND contact_user_id = ?
      `).run(currentUserId, targetUserId);
      return res.json({ success: true, saved: false, message: 'Визитка удалена из сохраненных' });
    } else {
      db.prepare(`
        INSERT INTO saved_contacts (user_id, contact_user_id)
        VALUES (?, ?)
      `).run(currentUserId, targetUserId);
      return res.json({ success: true, saved: true, message: 'Визитка резидента сохранена!' });
    }
  } catch (error: any) {
    console.error('Save contact error:', error);
    return res.status(500).json({ error: error.message || 'Failed to toggle saved contact' });
  }
});
