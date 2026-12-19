import { db } from '../db/database.js';
import fs from 'fs';
import path from 'path';
import { broadcastToRecipients } from './botService.js';
import { decodeDataUrl } from '../utils/decodeDataUrl.js';

/**
 * Автопостинг рассылок: текст, медиа, аудитория, дата/время и периодичность.
 * Время задаётся по Москве (MSK, без DST), храним в UTC ISO — сравнение корректное.
 */

const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;

export function mskWallToUtcIso(wall: string): string {
  // 'YYYY-MM-DDTHH:MM' (или с секундами) → абсолютный момент в UTC
  const normalized = wall.length === 16 ? `${wall}:00` : wall;
  return new Date(new Date(`${normalized}+03:00`).getTime()).toISOString();
}

function nextOccurrence(baseIso: string, repeat: string): string {
  const step = repeat === 'weekly' ? 7 * 24 * 3600 * 1000 : 24 * 3600 * 1000;
  return new Date(new Date(baseIso).getTime() + step).toISOString();
}

/** Те же аудитории, что и в ручной рассылке */
export function resolveAudienceTgIds(audience: string, opts: { eventDate?: string | null; folderId?: number | null } = {}): string[] {
  const verified = ` AND onboarding_completed = 1 AND TRIM(COALESCE(requests,'')) != '' AND TRIM(COALESCE(offers,'')) != '' AND full_name != 'Администратор'`;
  const by = (sql: string, params: any[] = []) =>
    (db.prepare(sql).all(...params) as any[]).map(r => r.telegram_id).filter(Boolean);

  let ids: string[] = [];
  switch (audience) {
    case 'attended':
      ids = by('SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND total_attended_baths >= 1');
      break;
    case 'not_attended':
      ids = by('SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND (total_attended_baths = 0 OR total_attended_baths IS NULL)');
      break;
    case 'date': {
      if (!opts.eventDate) return [];
      ids = by(`
        SELECT DISTINCT u.telegram_id
        FROM bookings b
        JOIN users u ON u.id = b.user_id
        JOIN events e ON e.id = b.event_id
        WHERE e.date = ? AND b.status = 'confirmed' AND u.telegram_id IS NOT NULL
      `, [opts.eventDate]);
      break;
    }
    case 'folder': {
      if (!opts.folderId) return [];
      ids = by(`
        SELECT DISTINCT u.telegram_id FROM folder_members fm
        JOIN users u ON u.id = fm.user_id
        WHERE fm.folder_id = ? AND u.telegram_id IS NOT NULL
      `, [opts.folderId]);
      break;
    }
    case 'drivers':
      ids = by(`SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND (has_car = 1 OR car_status = 'driver')${verified}`);
      break;
    case 'podcast':
      ids = by(`SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND ready_for_podcast = 1${verified}`);
      break;
    case 'no_onboarding':
      ids = by(`
        SELECT telegram_id FROM users
        WHERE telegram_id IS NOT NULL
          AND (onboarding_completed = 0 OR TRIM(COALESCE(requests,'')) = '' OR TRIM(COALESCE(offers,'')) = '')
          AND full_name != 'Администратор'
      `);
      break;
    case 'all_raw':
      ids = by('SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL');
      break;
    case 'all':
    default:
      ids = by(`SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL${verified}`);
      break;
  }

  return Array.from(new Set(ids.map(id => String(id).trim()).filter(id => id && /^\d+$/.test(id))));
}

export function createBroadcastSchedule(input: {
  adminId?: number | null;
  audience: string;
  audienceTitle?: string;
  eventDate?: string | null;
  folderId?: number | null;
  text: string;
  mediaBase64?: string | null;
  mediaFilePath?: string | null;
  mediaType?: 'photo' | 'video' | null;
  repeat: 'once' | 'daily' | 'weekly';
  runAtWall: string; // 'YYYY-MM-DDTHH:MM' по Москве
}) {
  const nextRun = mskWallToUtcIso(input.runAtWall);

  let mediaPath: string | null = input.mediaFilePath && fs.existsSync(input.mediaFilePath) ? input.mediaFilePath : null;
  if (!mediaPath && input.mediaBase64) {
    const dir = path.resolve(process.cwd(), 'uploads/broadcast_media');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const { buffer, mime } = decodeDataUrl(input.mediaBase64);
    const ext = mime.includes('mp4') || mime.includes('video') ? 'mp4' : mime.includes('png') ? 'png' : 'jpg';
    mediaPath = path.join(dir, `sched_${Date.now()}.${ext}`);
    fs.writeFileSync(mediaPath, buffer);
  }

  const ins = db.prepare(`
    INSERT INTO broadcast_schedules
      (admin_id, audience, audience_title, event_date, folder_id, text, media_path, media_type,
       repeat, run_at, next_run_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `).run(
    input.adminId ?? null,
    input.audience,
    input.audienceTitle || input.audience,
    input.eventDate || null,
    input.folderId || null,
    input.text,
    mediaPath,
    input.mediaType || null,
    input.repeat,
    nextRun,
    nextRun
  );

  return Number(ins.lastInsertRowid);
}

async function runSchedule(schedule: any) {
  const ids = resolveAudienceTgIds(schedule.audience, {
    eventDate: schedule.event_date,
    folderId: schedule.folder_id
  });

  let result = 'no recipients';
  let sent = 0;
  let failed = 0;
  let total = ids.length;

  if (ids.length > 0) {
    let mediaBuffer: Buffer | undefined;
    if (schedule.media_path && fs.existsSync(schedule.media_path)) {
      try { mediaBuffer = fs.readFileSync(schedule.media_path); } catch { /* без медиа */ }
    }

    const res = await broadcastToRecipients(
      ids,
      schedule.text,
      mediaBuffer,
      (schedule.media_type as any) || undefined
    );
    sent = res.sent;
    failed = res.failed;
    total = res.total;
    result = `sent ${sent}, failed ${failed}`;

    // В архив — чтобы авто-рассылка была видна в истории наравне с ручной
    db.prepare(`
      INSERT INTO broadcast_history
        (admin_id, audience, audience_title, text, media_type, has_media,
         total_recipients, sent_count, failed_count, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')
    `).run(
      schedule.admin_id,
      schedule.audience,
      `🕒 Авто: ${schedule.audience_title || schedule.audience}`,
      schedule.text,
      schedule.media_type,
      schedule.media_path ? 1 : 0,
      total,
      sent,
      failed
    );
  }

  const nowIso = new Date().toISOString();
  if (schedule.repeat === 'once') {
    db.prepare(`
      UPDATE broadcast_schedules
      SET status = 'done', last_run_at = ?, last_result = ?, next_run_at = ?
      WHERE id = ?
    `).run(nowIso, result, schedule.next_run_at, schedule.id);
  } else {
    db.prepare(`
      UPDATE broadcast_schedules
      SET last_run_at = ?, last_result = ?, next_run_at = ?
      WHERE id = ?
    `).run(nowIso, result, nextOccurrence(schedule.next_run_at, schedule.repeat), schedule.id);
  }

  console.log(`🕒 Auto-broadcast #${schedule.id} executed: ${result}`);
}

let timer: NodeJS.Timeout | null = null;

export function startBroadcastScheduler() {
  if (timer) return;
  const tick = async () => {
    try {
      const due = db.prepare(
        "SELECT * FROM broadcast_schedules WHERE status = 'active' AND next_run_at <= ?"
      ).all(new Date().toISOString()) as any[];
      for (const s of due) {
        try {
          await runSchedule(s);
        } catch (err) {
          console.error(`Auto-broadcast #${s.id} failed:`, err);
          db.prepare("UPDATE broadcast_schedules SET last_result = 'error' WHERE id = ?").run(s.id);
        }
      }
    } catch (err) {
      console.error('Broadcast scheduler tick error:', err);
    }
  };

  tick();
  timer = setInterval(tick, 60000);
  console.log('🕒 Broadcast scheduler started (every 60s, MSK-based schedule)');
}

export function getMskNowWall(): string {
  const d = new Date(Date.now() + MSK_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
