import { Router } from 'express';
import { db } from '../db/database.js';
import { notifyMatchRequest, notifyMatchAccepted, notifyNewChatMessage } from '../services/botService.js';

export const networkingRouter = Router();

/**
 * Get all club residents with smart search across 5 fields
 */
networkingRouter.get('/residents', (req, res) => {
  const search = req.query.search ? String(req.query.search).trim() : '';
  const carOnly = req.query.carOnly === 'true' || req.query.hasCar === 'true';
  const podcastOnly = req.query.podcastOnly === 'true' || req.query.readyForPodcast === 'true';
  const ambassadorOnly = req.query.ambassadorOnly === 'true';
  const folderId = req.query.folderId ? Number(req.query.folderId) : null;

  let query = `
    SELECT id, telegram_id, username, first_name, last_name, full_name,
           avatar_url, niche, requests, offers, contact,
           has_car, car_status, car_details, in_discipline_game, ready_for_podcast,
           ready_to_grill, ready_to_host, can_organize, ready_to_ambassador,
           open_to_networking, is_blogger,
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

  if (ambassadorOnly) {
    query += ` AND ready_to_ambassador = 1`;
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

  query += ` ORDER BY datetime(created_at) DESC, id DESC`;

  const rawResidents = db.prepare(query).all(...params) as any[];
  const residents = rawResidents.map((r: any) => ({
    ...r,
    is_blogger: Boolean(r.is_blogger),
    in_discipline_game: Boolean(r.in_discipline_game),
    has_car: Boolean(r.has_car),
    ready_for_podcast: Boolean(r.ready_for_podcast),
    ready_to_grill: Boolean(r.ready_to_grill),
    ready_to_host: Boolean(r.ready_to_host),
    can_organize: Boolean(r.can_organize),
    ready_to_ambassador: Boolean(r.ready_to_ambassador),
    open_to_networking: r.open_to_networking !== 0,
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
           ready_to_grill, ready_to_host, can_organize, ready_to_ambassador,
           open_to_networking, is_blogger,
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
      is_blogger: Boolean(resident.is_blogger),
      in_discipline_game: Boolean(resident.in_discipline_game),
      has_car: Boolean(resident.has_car),
      ready_for_podcast: Boolean(resident.ready_for_podcast),
      ready_to_grill: Boolean(resident.ready_to_grill),
      ready_to_host: Boolean(resident.ready_to_host),
      can_organize: Boolean(resident.can_organize),
      ready_to_ambassador: Boolean(resident.ready_to_ambassador),
      open_to_networking: resident.open_to_networking !== 0,
      status_1: Boolean(resident.status_1),
      status_2: Boolean(resident.status_2),
      status_3: Boolean(resident.status_3)
    }
  });
});

/**
 * GET /api/networking/status?userId=...&targetUserId=...
 * Check match/networking status between current user and target resident
 */
networkingRouter.get('/status', (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  const targetUserId = req.query.targetUserId ? Number(req.query.targetUserId) : null;

  if (!userId || !targetUserId) {
    return res.status(400).json({ error: 'Не указан userId или targetUserId' });
  }

  const targetUser = db.prepare('SELECT id, open_to_networking FROM users WHERE id = ?').get(targetUserId) as any;
  if (!targetUser) {
    return res.status(404).json({ error: 'Целевой пользователь не найден' });
  }

  const targetOpenToNetworking = targetUser.open_to_networking !== 0;

  // Check match requests in either direction
  const match = db.prepare(`
    SELECT id, sender_id, receiver_id, status, created_at, updated_at 
    FROM match_requests 
    WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
  `).get(userId, targetUserId, targetUserId, userId) as any;

  // Count unread chat messages from target
  const unreadCountRow = db.prepare(`
    SELECT count(*) as count 
    FROM chat_messages 
    WHERE sender_id = ? AND receiver_id = ? AND is_read = 0
  `).get(targetUserId, userId) as any;

  let status: 'none' | 'pending_sent' | 'pending_received' | 'accepted' | 'declined' = 'none';
  let matchId: number | null = null;
  let isMutual = false;

  if (match) {
    matchId = match.id;
    if (match.status === 'accepted') {
      status = 'accepted';
      isMutual = true;
    } else if (match.status === 'pending') {
      if (match.sender_id === userId) {
        status = 'pending_sent';
      } else {
        status = 'pending_received';
      }
    } else if (match.status === 'declined') {
      status = 'declined';
    }
  }

  return res.json({
    status,
    matchId,
    isMutual,
    targetOpenToNetworking,
    unreadCount: unreadCountRow?.count || 0
  });
});

/**
 * POST /api/networking/request
 * Send a networking/match request: "Познакомимся?"
 */
networkingRouter.post('/request', async (req, res) => {
  const { senderId, receiverId } = req.body;
  if (!senderId || !receiverId) {
    return res.status(400).json({ error: 'Не указаны senderId или receiverId' });
  }
  if (senderId === receiverId) {
    return res.status(400).json({ error: 'Нельзя знакомиться с самим собой' });
  }

  const sender = db.prepare('SELECT id, full_name, niche, telegram_id, username FROM users WHERE id = ?').get(senderId) as any;
  const receiver = db.prepare('SELECT id, full_name, niche, telegram_id, username, open_to_networking FROM users WHERE id = ?').get(receiverId) as any;

  if (!sender || !receiver) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  // Check if receiver had already sent a request to sender
  const reverseMatch = db.prepare(`
    SELECT id, status FROM match_requests WHERE sender_id = ? AND receiver_id = ?
  `).get(receiverId, senderId) as any;

  if (reverseMatch) {
    // Auto-accept mutual match!
    db.prepare(`
      UPDATE match_requests 
      SET status = 'accepted', updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(reverseMatch.id);

    // Notify both users
    notifyMatchAccepted(sender.telegram_id, receiver);
    notifyMatchAccepted(receiver.telegram_id, sender);

    return res.json({
      success: true,
      status: 'accepted',
      matchId: reverseMatch.id,
      isMutual: true
    });
  }

  // Insert or update current request
  db.prepare(`
    INSERT INTO match_requests (sender_id, receiver_id, status, updated_at)
    VALUES (?, ?, 'pending', CURRENT_TIMESTAMP)
    ON CONFLICT(sender_id, receiver_id) DO UPDATE SET
      status = 'pending',
      updated_at = CURRENT_TIMESTAMP
  `).run(senderId, receiverId);

  const newMatch = db.prepare(`
    SELECT id FROM match_requests WHERE sender_id = ? AND receiver_id = ?
  `).get(senderId, receiverId) as any;

  // Send Telegram push to receiver
  notifyMatchRequest(receiver.telegram_id, sender, newMatch?.id || 0);

  return res.json({
    success: true,
    status: 'pending_sent',
    matchId: newMatch?.id || null,
    isMutual: false
  });
});

/**
 * POST /api/networking/respond
 * Respond to a match request: "accept" | "decline"
 */
networkingRouter.post('/respond', async (req, res) => {
  const { matchId, action, userId } = req.body;
  if (!matchId || !action || !userId) {
    return res.status(400).json({ error: 'Не указаны matchId, action или userId' });
  }

  const match = db.prepare('SELECT * FROM match_requests WHERE id = ?').get(matchId) as any;
  if (!match) {
    return res.status(404).json({ error: 'Запрос на знакомство не найден' });
  }

  // Verify that current user is the receiver
  if (match.receiver_id !== userId) {
    return res.status(403).json({ error: 'Вы не являетесь получателем этого запроса' });
  }

  const newStatus = action === 'accept' ? 'accepted' : 'declined';
  db.prepare(`
    UPDATE match_requests 
    SET status = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(newStatus, matchId);

  if (newStatus === 'accepted') {
    const sender = db.prepare('SELECT telegram_id, full_name, username FROM users WHERE id = ?').get(match.sender_id) as any;
    const receiver = db.prepare('SELECT full_name, niche, username FROM users WHERE id = ?').get(match.receiver_id) as any;
    if (sender && receiver) {
      notifyMatchAccepted(sender.telegram_id, receiver);
    }
  }

  return res.json({
    success: true,
    status: newStatus
  });
});

/**
 * GET /api/networking/dialogs?userId=...
 * Get list of active dialogues and matches
 */
networkingRouter.get('/dialogs', (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (!userId) {
    return res.status(400).json({ error: 'Не указан userId' });
  }

  // Find all partner IDs with accepted match or with chat messages or incoming pending request
  const partnerIdsRows = db.prepare(`
    SELECT DISTINCT partner_id FROM (
      SELECT CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS partner_id
      FROM match_requests
      WHERE (sender_id = ? OR receiver_id = ?) AND status IN ('accepted', 'pending')
      UNION
      SELECT CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS partner_id
      FROM chat_messages
      WHERE sender_id = ? OR receiver_id = ?
    ) WHERE partner_id != ?
  `).all(userId, userId, userId, userId, userId, userId, userId) as any[];

  const dialogs: any[] = [];

  for (const row of partnerIdsRows) {
    const partnerId = row.partner_id;
    const partner = db.prepare(`
      SELECT id, full_name, first_name, last_name, avatar_url, niche, username, contact, open_to_networking, is_blogger, status_1, status_2, status_3
      FROM users WHERE id = ?
    `).get(partnerId) as any;

    if (!partner) continue;

    // Check match status
    const match = db.prepare(`
      SELECT id, sender_id, receiver_id, status FROM match_requests
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
    `).get(userId, partnerId, partnerId, userId) as any;

    let matchStatus: string = 'none';
    let matchId: number | null = null;
    if (match) {
      matchId = match.id;
      if (match.status === 'accepted') matchStatus = 'accepted';
      else if (match.status === 'pending') {
        matchStatus = match.sender_id === userId ? 'pending_sent' : 'pending_received';
      } else matchStatus = match.status;
    }

    // Get last message
    const lastMsg = db.prepare(`
      SELECT id, sender_id, receiver_id, text, is_read, created_at 
      FROM chat_messages 
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
      ORDER BY id DESC LIMIT 1
    `).get(userId, partnerId, partnerId, userId) as any;

    // Count unread
    const unread = db.prepare(`
      SELECT count(*) as count 
      FROM chat_messages 
      WHERE sender_id = ? AND receiver_id = ? AND is_read = 0
    `).get(partnerId, userId) as any;

    dialogs.push({
      partner: {
        ...partner,
        is_blogger: Boolean(partner.is_blogger),
        open_to_networking: partner.open_to_networking !== 0,
        status_1: Boolean(partner.status_1),
        status_2: Boolean(partner.status_2),
        status_3: Boolean(partner.status_3)
      },
      matchId,
      matchStatus,
      lastMessage: lastMsg || null,
      unreadCount: unread?.count || 0,
      timestamp: lastMsg?.created_at || (match ? match.created_at : '')
    });
  }

  // Sort: highest unread first, then by timestamp DESC
  dialogs.sort((a, b) => {
    if (a.unreadCount > 0 && b.unreadCount === 0) return -1;
    if (b.unreadCount > 0 && a.unreadCount === 0) return 1;
    return (b.timestamp || '').localeCompare(a.timestamp || '');
  });

  return res.json({ dialogs });
});

/**
 * GET /api/networking/messages?userId=...&partnerId=...
 * Get conversation history and mark incoming as read
 */
networkingRouter.get('/messages', (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  const partnerId = req.query.partnerId ? Number(req.query.partnerId) : null;

  if (!userId || !partnerId) {
    return res.status(400).json({ error: 'Не указан userId или partnerId' });
  }

  const messages = db.prepare(`
    SELECT id, sender_id, receiver_id, text, is_read, created_at
    FROM chat_messages
    WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
    ORDER BY id ASC
  `).all(userId, partnerId, partnerId, userId) as any[];

  // Mark incoming messages as read
  db.prepare(`
    UPDATE chat_messages 
    SET is_read = 1 
    WHERE sender_id = ? AND receiver_id = ? AND is_read = 0
  `).run(partnerId, userId);

  return res.json({ messages });
});

/**
 * POST /api/networking/messages
 * Send message in chat
 */
networkingRouter.post('/messages', async (req, res) => {
  const { senderId, receiverId, text } = req.body;
  if (!senderId || !receiverId || !text || !String(text).trim()) {
    return res.status(400).json({ error: 'Не указаны senderId, receiverId или text' });
  }

  const cleanText = String(text).trim();
  const sender = db.prepare('SELECT id, full_name, telegram_id, username FROM users WHERE id = ?').get(senderId) as any;
  const receiver = db.prepare('SELECT id, full_name, telegram_id, username FROM users WHERE id = ?').get(receiverId) as any;

  if (!sender || !receiver) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  const insert = db.prepare(`
    INSERT INTO chat_messages (sender_id, receiver_id, text, is_read, created_at)
    VALUES (?, ?, ?, 0, CURRENT_TIMESTAMP)
  `).run(senderId, receiverId, cleanText);

  const message = db.prepare(`
    SELECT id, sender_id, receiver_id, text, is_read, created_at
    FROM chat_messages WHERE id = ?
  `).get(insert.lastInsertRowid);

  // Send Telegram notification push to receiver
  notifyNewChatMessage(receiver.telegram_id, sender, cleanText);

  return res.json({ success: true, message });
});

/**
 * GET /api/networking/unread-count?userId=...
 * Total unread messages + pending match requests
 */
networkingRouter.get('/unread-count', (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (!userId) {
    return res.status(400).json({ error: 'Не указан userId' });
  }

  const unreadMessages = (db.prepare(`
    SELECT count(*) as count FROM chat_messages WHERE receiver_id = ? AND is_read = 0
  `).get(userId) as any)?.count || 0;

  const pendingRequests = (db.prepare(`
    SELECT count(*) as count FROM match_requests WHERE receiver_id = ? AND status = 'pending'
  `).get(userId) as any)?.count || 0;

  return res.json({
    unreadMessages,
    pendingRequests,
    total: unreadMessages + pendingRequests
  });
});

