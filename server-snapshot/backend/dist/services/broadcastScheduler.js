"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mskWallToUtcIso = mskWallToUtcIso;
exports.resolveAudienceTgIds = resolveAudienceTgIds;
exports.createBroadcastSchedule = createBroadcastSchedule;
exports.startBroadcastScheduler = startBroadcastScheduler;
exports.getMskNowWall = getMskNowWall;
const database_js_1 = require("../db/database.js");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const botService_js_1 = require("./botService.js");
const decodeDataUrl_js_1 = require("../utils/decodeDataUrl.js");
/**
 * Автопостинг рассылок: текст, медиа, аудитория, дата/время и периодичность.
 * Время задаётся по Москве (MSK, без DST), храним в UTC ISO — сравнение корректное.
 */
const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
function mskWallToUtcIso(wall) {
    // 'YYYY-MM-DDTHH:MM' (или с секундами) → абсолютный момент в UTC
    const normalized = wall.length === 16 ? `${wall}:00` : wall;
    return new Date(new Date(`${normalized}+03:00`).getTime()).toISOString();
}
function nextOccurrence(baseIso, repeat) {
    const step = repeat === 'weekly' ? 7 * 24 * 3600 * 1000 : 24 * 3600 * 1000;
    return new Date(new Date(baseIso).getTime() + step).toISOString();
}
/** Те же аудитории, что и в ручной рассылке */
function resolveAudienceTgIds(audience, opts = {}) {
    const verified = ` AND onboarding_completed = 1 AND TRIM(COALESCE(requests,'')) != '' AND TRIM(COALESCE(offers,'')) != '' AND full_name != 'Администратор'`;
    const by = (sql, params = []) => database_js_1.db.prepare(sql).all(...params).map(r => r.telegram_id).filter(Boolean);
    let ids = [];
    switch (audience) {
        case 'attended':
            ids = by('SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND total_attended_baths >= 1');
            break;
        case 'not_attended':
            ids = by('SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND (total_attended_baths = 0 OR total_attended_baths IS NULL)');
            break;
        case 'date': {
            if (!opts.eventDate)
                return [];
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
            if (!opts.folderId)
                return [];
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
        case 'ambassadors':
            ids = by(`SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND ready_to_ambassador = 1 AND onboarding_completed = 1 AND full_name != 'Администратор'`);
            break;
        case 'ingame':
            ids = by(`SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND in_discipline_game = 1 AND onboarding_completed = 1 AND full_name != 'Администратор'`);
            break;
        case 'partner_attended':
            ids = by(`
                SELECT DISTINCT u.telegram_id FROM users u
                WHERE u.telegram_id IS NOT NULL
                  AND (u.referral_source = 'partner' OR EXISTS (SELECT 1 FROM partner_redemptions pr WHERE pr.user_id = u.id))
                  AND (
                    COALESCE(u.total_attended_baths, 0) >= 1
                    OR EXISTS (
                      SELECT 1 FROM bookings b JOIN events e ON e.id = b.event_id
                      WHERE b.status = 'confirmed' AND date(e.date) < date('now', 'localtime')
                        AND (b.user_id = u.id OR b.second_guest_user_id = u.id OR EXISTS (SELECT 1 FROM booking_guests bg WHERE bg.booking_id = b.id AND bg.user_id = u.id))
                    )
                  )
            `);
            break;
        case 'partner_not_attended':
            ids = by(`
                SELECT DISTINCT u.telegram_id FROM users u
                WHERE u.telegram_id IS NOT NULL
                  AND (u.referral_source = 'partner' OR EXISTS (SELECT 1 FROM partner_redemptions pr WHERE pr.user_id = u.id))
                  AND COALESCE(u.total_attended_baths, 0) = 0
                  AND NOT EXISTS (
                    SELECT 1 FROM bookings b JOIN events e ON e.id = b.event_id
                    WHERE b.status = 'confirmed' AND date(e.date) < date('now', 'localtime')
                      AND (b.user_id = u.id OR b.second_guest_user_id = u.id OR EXISTS (SELECT 1 FROM booking_guests bg WHERE bg.booking_id = b.id AND bg.user_id = u.id))
                  )
            `);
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
function createBroadcastSchedule(input) {
    const nextRun = mskWallToUtcIso(input.runAtWall);
    let mediaPath = input.mediaFilePath && fs_1.default.existsSync(input.mediaFilePath) ? input.mediaFilePath : null;
    if (!mediaPath && input.mediaBase64) {
        const dir = path_1.default.resolve(process.cwd(), 'uploads/broadcast_media');
        if (!fs_1.default.existsSync(dir))
            fs_1.default.mkdirSync(dir, { recursive: true });
        const { buffer, mime } = (0, decodeDataUrl_js_1.decodeDataUrl)(input.mediaBase64);
        const ext = mime.includes('mp4') || mime.includes('video') ? 'mp4' : mime.includes('png') ? 'png' : 'jpg';
        mediaPath = path_1.default.join(dir, `sched_${Date.now()}.${ext}`);
        fs_1.default.writeFileSync(mediaPath, buffer);
    }
    const ins = database_js_1.db.prepare(`
    INSERT INTO broadcast_schedules
      (admin_id, audience, audience_title, event_date, folder_id, text, media_path, media_type,
       repeat, run_at, next_run_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `).run(input.adminId ?? null, input.audience, input.audienceTitle || input.audience, input.eventDate || null, input.folderId || null, input.text, mediaPath, input.mediaType || null, input.repeat, nextRun, nextRun);
    return Number(ins.lastInsertRowid);
}
async function runSchedule(schedule) {
    const ids = resolveAudienceTgIds(schedule.audience, {
        eventDate: schedule.event_date,
        folderId: schedule.folder_id
    });
    let result = 'no recipients';
    let sent = 0;
    let failed = 0;
    let total = ids.length;
    if (ids.length > 0) {
        let mediaBuffer;
        if (schedule.media_path && fs_1.default.existsSync(schedule.media_path)) {
            try {
                mediaBuffer = fs_1.default.readFileSync(schedule.media_path);
            }
            catch { /* без медиа */ }
        }
        const res = await (0, botService_js_1.broadcastToRecipients)(ids, schedule.text, mediaBuffer, schedule.media_type || undefined);
        sent = res.sent;
        failed = res.failed;
        total = res.total;
        result = `sent ${sent}, failed ${failed}`;
        // В архив — чтобы авто-рассылка была видна в истории наравне с ручной
        database_js_1.db.prepare(`
      INSERT INTO broadcast_history
        (admin_id, audience, audience_title, text, media_type, has_media,
         total_recipients, sent_count, failed_count, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')
    `).run(schedule.admin_id, schedule.audience, `🕒 Авто: ${schedule.audience_title || schedule.audience}`, schedule.text, schedule.media_type, schedule.media_path ? 1 : 0, total, sent, failed);
    }
    const nowIso = new Date().toISOString();
    if (schedule.repeat === 'once') {
        database_js_1.db.prepare(`
      UPDATE broadcast_schedules
      SET status = 'done', last_run_at = ?, last_result = ?, next_run_at = ?
      WHERE id = ?
    `).run(nowIso, result, schedule.next_run_at, schedule.id);
    }
    else {
        database_js_1.db.prepare(`
      UPDATE broadcast_schedules
      SET last_run_at = ?, last_result = ?, next_run_at = ?
      WHERE id = ?
    `).run(nowIso, result, nextOccurrence(schedule.next_run_at, schedule.repeat), schedule.id);
    }
    console.log(`🕒 Auto-broadcast #${schedule.id} executed: ${result}`);
}
let timer = null;
function startBroadcastScheduler() {
    if (timer)
        return;
    const tick = async () => {
        try {
            const due = database_js_1.db.prepare("SELECT * FROM broadcast_schedules WHERE status = 'active' AND next_run_at <= ?").all(new Date().toISOString());
            for (const s of due) {
                try {
                    await runSchedule(s);
                }
                catch (err) {
                    console.error(`Auto-broadcast #${s.id} failed:`, err);
                    database_js_1.db.prepare("UPDATE broadcast_schedules SET last_result = 'error' WHERE id = ?").run(s.id);
                }
            }
        }
        catch (err) {
            console.error('Broadcast scheduler tick error:', err);
        }
    };
    tick();
    timer = setInterval(tick, 60000);
    console.log('🕒 Broadcast scheduler started (every 60s, MSK-based schedule)');
}
function getMskNowWall() {
    const d = new Date(Date.now() + MSK_OFFSET_MS);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
