import { Router } from 'express';
import crypto from 'crypto';
import { db } from '../db/database.js';
import {
  notifyAdminsPartnerApply,
  notifyAdminsPartnerRedeem,
  notifyAdminsPartnerExhausted,
  notifyPartnerOwner,
} from '../services/botService.js';

export const partnersRouter = Router();
export const partnersAdminRouter = Router();

const curMonth = () =>
  (db.prepare(`SELECT strftime('%Y-%m','now','localtime') as m`).get() as any).m as string;

const newToken = () => crypto.randomBytes(6).toString('hex');

// Lazy monthly reset: if the accounting period rolled over, zero the used counter.
function syncPeriod(partner: any): any {
  const m = curMonth();
  if (partner.period_start !== m) {
    db.prepare(`UPDATE partners SET used_this_month = 0, period_start = ?, updated_at = datetime('now','localtime') WHERE id = ?`)
      .run(m, partner.id);
    partner.used_this_month = 0;
    partner.period_start = m;
  }
  return partner;
}

function withRemaining(partner: any) {
  const p = syncPeriod(partner);
  const remaining = Math.max(0, (p.monthly_quota || 0) - (p.used_this_month || 0));
  return { ...p, remaining };
}

// Lightweight admin guard (partnersAdminRouter is mounted separately from adminRouter).
function requireAdmin(req: any, res: any, next: any) {
  const adminUsernames = (process.env.ADMIN_USERNAMES || 'Olegkabakov,Backwood_Blunts,alexander_b')
    .split(',').map(u => u.trim().replace(/^@/, '').toLowerCase()).filter(Boolean);
  const username = req.headers['x-username'] || req.query.adminUsername || req.body?.adminUsername;
  if (username && adminUsernames.includes(String(username).toLowerCase().replace(/^@/, ''))) return next();
  const userId = req.headers['x-user-id'] || req.query.adminId || req.body?.adminId;
  if (userId) {
    const user = db.prepare('SELECT role, username FROM users WHERE id = ?').get(userId) as any;
    if (user && (user.role === 'admin' || (user.username && adminUsernames.includes(user.username.toLowerCase())))) return next();
  }
  if (req.headers['x-admin-pass'] === 'admin_secret') return next();
  return res.status(403).json({ error: 'Только для администраторов клуба' });
}
partnersAdminRouter.use(requireAdmin);

/**
 * Public: look up a partner by QR token (for the scan landing / confirmation banner).
 * Returns only safe display fields.
 */
partnersRouter.get('/lookup/:token', (req, res) => {
  const p = db.prepare(`SELECT * FROM partners WHERE qr_token = ? AND status = 'active'`).get(req.params.token) as any;
  if (!p) return res.status(404).json({ error: 'Партнёр не найден или неактивен' });
  const full = withRemaining(p);
  return res.json({
    ok: true,
    partner: { name: full.name, direction: full.direction, has_certificates: full.remaining > 0 },
  });
});

/**
 * Public: request to become a partner (admin approves and allocates certificates).
 */
partnersRouter.post('/apply', (req, res) => {
  const { userId, name, direction, contact } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Укажите название партнёра (компанию/мастерскую)' });
  }
  const info = db.prepare(`
    INSERT INTO partners (user_id, name, direction, contact, status, monthly_quota, used_this_month, period_start, qr_token)
    VALUES (?, ?, ?, ?, 'pending', 0, 0, NULL, NULL)
  `).run(userId ? Number(userId) : null, String(name).trim(), direction ? String(direction).trim() : null, contact ? String(contact).trim() : null);
  const partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(info.lastInsertRowid) as any;
  notifyAdminsPartnerApply(partner).catch(() => {});
  return res.json({ success: true, id: partner.id, status: 'pending', message: 'Заявка отправлена. Администратор подтвердит её и выдаст сертификаты.' });
});

/**
 * Public: partners owned by this user (their dashboard: QR + balance).
 */
partnersRouter.get('/my', (req, res) => {
  const userId = Number(req.query.userId);
  if (!userId) return res.json({ partners: [] });
  const rows = db.prepare(`SELECT * FROM partners WHERE user_id = ? ORDER BY id DESC`).all(userId) as any[];
  return res.json({ partners: rows.map(withRemaining) });
});

/**
 * Admin: list all partners.
 */
partnersAdminRouter.get('/', (_req, res) => {
  const rows = db.prepare(`SELECT * FROM partners ORDER BY (status='active') DESC, id DESC`).all() as any[];
  return res.json({ partners: rows.map(withRemaining) });
});

/**
 * Admin: create an active partner with a monthly quota (fast path for onboarding partners).
 */
partnersAdminRouter.post('/', (req, res) => {
  const { userId, name, direction, contact, monthlyQuota } = req.body || {};
  if (!name || String(name).trim().length < 2) return res.status(400).json({ error: 'Нужно название партнёра' });
  const quota = Math.max(0, Number(monthlyQuota) || 0);
  const token = newToken();
  const info = db.prepare(`
    INSERT INTO partners (user_id, name, direction, contact, status, monthly_quota, used_this_month, period_start, total_issued, qr_token)
    VALUES (?, ?, ?, ?, 'active', ?, 0, ?, ?, ?)
  `).run(userId ? Number(userId) : null, String(name).trim(), direction ? String(direction).trim() : null, contact ? String(contact).trim() : null, quota, curMonth(), quota, token);
  const partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(info.lastInsertRowid) as any;
  if (partner.user_id) {
    const owner = db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(partner.user_id) as any;
    notifyPartnerOwner(owner?.telegram_id,
      `🤝 <b>Вас добавили партнёром клуба!</b>\n\n🏷 ${partner.name}\n🎫 Выделено сертификатов на месяц: <b>${partner.monthly_quota}</b>\n\nДарите QR-код клиентам — при регистрации по нему они получают бесплатное посещение, а ваш счётчик уменьшается.`);
  }
  return res.json({ success: true, partner: withRemaining(partner) });
});

/**
 * Admin: approve a pending partner and allocate quota.
 */
partnersAdminRouter.post('/:id/approve', (req, res) => {
  const id = Number(req.params.id);
  const partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(id) as any;
  if (!partner) return res.status(404).json({ error: 'Партнёр не найден' });
  const quota = req.body?.monthlyQuota != null ? Math.max(0, Number(req.body.monthlyQuota) || 0) : (partner.monthly_quota || 0);
  const token = partner.qr_token || newToken();
  db.prepare(`UPDATE partners SET status='active', monthly_quota=?, used_this_month=0, period_start=?, total_issued=?, qr_token=?, updated_at=datetime('now','localtime') WHERE id=?`)
    .run(quota, curMonth(), quota, token, id);
  const updated = db.prepare('SELECT * FROM partners WHERE id = ?').get(id) as any;
  if (updated.user_id) {
    const owner = db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(updated.user_id) as any;
    notifyPartnerOwner(owner?.telegram_id,
      `✅ <b>Заявка партнёра подтверждена</b>\n\n🏷 ${updated.name}\n🎫 Сертификатов на месяц: <b>${updated.monthly_quota}</b>\nЗабирайте QR-код в разделе «Партнёры».`);
  }
  return res.json({ success: true, partner: withRemaining(updated) });
});

/**
 * Admin: update partner fields / quota / status. Increasing quota adds to the current month's remaining.
 */
partnersAdminRouter.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  const partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(id) as any;
  if (!partner) return res.status(404).json({ error: 'Партнёр не найден' });
  syncPeriod(partner);
  const { name, direction, contact, monthlyQuota, status } = req.body || {};
  let newQuota = partner.monthly_quota;
  if (monthlyQuota != null) {
    const q = Math.max(0, Number(monthlyQuota) || 0);
    // treat as absolute monthly quota; keep used as-is so remaining = q - used
    newQuota = q;
  }
  db.prepare(`
    UPDATE partners SET
      name = COALESCE(?, name),
      direction = COALESCE(?, direction),
      contact = COALESCE(?, contact),
      status = COALESCE(?, status),
      monthly_quota = ?,
      total_issued = total_issued + ?,
      updated_at = datetime('now','localtime')
    WHERE id = ?
  `).run(
    name ? String(name).trim() : null,
    direction != null ? String(direction).trim() : null,
    contact != null ? String(contact).trim() : null,
    status ? String(status) : null,
    newQuota,
    Math.max(0, newQuota - partner.monthly_quota),
    id
  );
  const updated = db.prepare('SELECT * FROM partners WHERE id = ?').get(id) as any;
  return res.json({ success: true, partner: withRemaining(updated) });
});

/**
 * Admin: delete a partner.
 */
partnersAdminRouter.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM partner_redemptions WHERE partner_id = ?').run(id);
  db.prepare('DELETE FROM partners WHERE id = ?').run(id);
  return res.json({ success: true });
});

/**
 * Core: redeem one partner certificate for a freshly-registered user.
 * Called from onboarding completion when a partner token is present.
 */
export function redeemPartnerCertificate(partnerToken: string, userId: number):
  { ok: boolean; reason?: string; partnerName?: string; eventLabel?: string; bookingId?: number } {
  const partner = db.prepare(`SELECT * FROM partners WHERE qr_token = ? AND status = 'active'`).get(partnerToken) as any;
  if (!partner) return { ok: false, reason: 'notfound' };

  const full = syncPeriod(partner);
  const remaining = Math.max(0, (full.monthly_quota || 0) - (full.used_this_month || 0));
  if (remaining <= 0) {
    notifyAdminsPartnerExhausted(full).catch(() => {});
    return { ok: false, reason: 'exhausted', partnerName: full.name };
  }

  // One free partner visit per user, lifetime.
  const already = db.prepare('SELECT 1 FROM partner_redemptions WHERE user_id = ? LIMIT 1').get(userId) as any;
  if (already) return { ok: false, reason: 'already', partnerName: full.name };

  const ev = db.prepare(`SELECT * FROM events WHERE date >= date('now','localtime') ORDER BY date ASC LIMIT 1`).get() as any;
  if (!ev) return { ok: false, reason: 'noevent', partnerName: full.name };

  const b = db.prepare(`
    INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status, ticket_count, amount_rub)
    VALUES (?, ?, 'partner_certificate', NULL, 'confirmed', 1, 0)
  `).run(ev.id, userId);
  const bookingId = Number(b.lastInsertRowid);

  db.prepare('INSERT INTO partner_redemptions (partner_id, user_id, event_id, booking_id) VALUES (?, ?, ?, ?)')
    .run(full.id, userId, ev.id, bookingId);
  db.prepare(`UPDATE partners SET used_this_month = used_this_month + 1, total_redeemed = total_redeemed + 1, updated_at = datetime('now','localtime') WHERE id = ?`)
    .run(full.id);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  const newRemaining = Math.max(0, (full.monthly_quota || 0) - (full.used_this_month + 1));
  const eventLabel = `${ev.date}${ev.title ? ' · ' + ev.title : ''}`;
  notifyAdminsPartnerRedeem(full, user, eventLabel, newRemaining).catch(() => {});

  return { ok: true, partnerName: full.name, eventLabel, bookingId };
}
