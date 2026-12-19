"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
exports.initDatabase = initDatabase;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const DB_PATH = process.env.DB_PATH || path_1.default.resolve(process.cwd(), 'picnics.db');
exports.db = new better_sqlite3_1.default(DB_PATH);
exports.db.pragma('journal_mode = WAL');
exports.db.pragma('foreign_keys = ON');
function initDatabase() {
    exports.db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT UNIQUE NOT NULL,
      username TEXT,
      first_name TEXT,
      last_name TEXT,
      full_name TEXT NOT NULL,
      avatar_url TEXT,
      niche TEXT,
      requests TEXT,
      offers TEXT,
      contact TEXT,
      bonus_balance INTEGER DEFAULT 0,
      pnc_balance INTEGER DEFAULT 0,
      status_1 INTEGER DEFAULT 0,
      status_2 INTEGER DEFAULT 0,
      status_3 INTEGER DEFAULT 0,
      attendance_streak INTEGER DEFAULT 0,
      total_attended_baths INTEGER DEFAULT 0,
      has_paid_visit INTEGER DEFAULT 0,
      is_blogger INTEGER DEFAULT 0,
      blogger_bonus_awarded INTEGER DEFAULT 0,
      onboarding_completed INTEGER DEFAULT 0,
      role TEXT DEFAULT 'user',
      referred_by_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(referred_by_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL DEFAULT 'Банный Нетворкинг',
      date TEXT NOT NULL,
      time TEXT NOT NULL DEFAULT '12:00 - 17:00',
      location TEXT NOT NULL DEFAULT 'Сочи, Район Хоста',
      description TEXT NOT NULL DEFAULT 'Пикник, баня и нетворкинг в кругу новых и старых друзей',
      capacity INTEGER DEFAULT 40,
      price_rub INTEGER DEFAULT 990,
      sbp_phone TEXT DEFAULT '89064381399',
      sbp_bank TEXT DEFAULT 'Т-Банк',
      sbp_recipient TEXT DEFAULT 'Любовь К.',
      raffle_winner_id INTEGER,
      is_archived INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(raffle_winner_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      receipt_url TEXT,
      status TEXT DEFAULT 'pending_verification',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bonus_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      reason TEXT NOT NULL,
      type TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      photo_url TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      photo_url TEXT NOT NULL,
      caption TEXT,
      is_public INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS booking_guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(booking_id, user_id),
      FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS manual_finances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      tickets_count INTEGER NOT NULL DEFAULT 1,
      amount_rub INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT DEFAULT 'Наличные / Перевод',
      description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Категории расходов/доходов, которые ведёт админ вручную
    CREATE TABLE IF NOT EXISTS finance_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL DEFAULT 'expense',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS raffle_vip_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_number INTEGER UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      referred_user_id INTEGER,
      type TEXT DEFAULT 'referral',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(referred_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    -- Покупка пакета «10 проходок за 2 990 ₽» (спецпредложение на главной)
    CREATE TABLE IF NOT EXISTS pack_purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      amount_rub INTEGER NOT NULL DEFAULT 2990,
      passes_count INTEGER NOT NULL DEFAULT 10,
      bonuses_awarded INTEGER NOT NULL DEFAULT 11000,
      receipt_url TEXT,
      status TEXT DEFAULT 'pending_verification',
      rejection_reason TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      confirmed_at TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Партнёры клуба: получают месячный пул подарочных сертификатов и свой QR.
    CREATE TABLE IF NOT EXISTS partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      name TEXT NOT NULL,
      direction TEXT,
      contact TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      monthly_quota INTEGER NOT NULL DEFAULT 0,
      used_this_month INTEGER NOT NULL DEFAULT 0,
      period_start TEXT,
      total_issued INTEGER NOT NULL DEFAULT 0,
      total_redeemed INTEGER NOT NULL DEFAULT 0,
      qr_token TEXT UNIQUE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Погашения сертификатов партнёра (кто и когда получил бесплатное посещение)
    CREATE TABLE IF NOT EXISTS partner_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      event_id INTEGER,
      booking_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(partner_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER,
      name TEXT NOT NULL,
      color TEXT DEFAULT '#D4AF37',
      is_admin INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS folder_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      folder_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(folder_id, user_id),
      FOREIGN KEY(folder_id) REFERENCES folders(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL,
      target_user_id INTEGER NOT NULL,
      note TEXT NOT NULL,
      is_admin INTEGER DEFAULT 0,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(author_id, target_user_id, is_admin)
    );

    CREATE TABLE IF NOT EXISTS app_visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      page TEXT DEFAULT 'app',
      ip TEXT,
      user_agent TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS match_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(sender_id, receiver_id),
      FOREIGN KEY(sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS broadcast_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER,
      audience TEXT NOT NULL,
      audience_title TEXT,
      event_date TEXT,
      folder_id INTEGER,
      text TEXT NOT NULL,
      media_path TEXT,
      media_type TEXT,
      repeat TEXT DEFAULT 'once',
      run_at TEXT NOT NULL,
      next_run_at TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      last_run_at TEXT,
      last_result TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(admin_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS broadcast_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      admin_id INTEGER,
      audience TEXT NOT NULL,
      audience_title TEXT NOT NULL,
      text TEXT NOT NULL,
      media_type TEXT,
      has_media INTEGER DEFAULT 0,
      total_recipients INTEGER DEFAULT 0,
      sent_count INTEGER DEFAULT 0,
      failed_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'processing',
      is_template INTEGER DEFAULT 0,
      template_name TEXT,
      FOREIGN KEY(admin_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS afisha_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_message_id INTEGER UNIQUE,
      chat_id TEXT,
      thread_id INTEGER,
      title TEXT,
      content TEXT,
      photo_url TEXT,
      event_date TEXT,
      price TEXT,
      location TEXT,
      author_name TEXT,
      telegram_link TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bot_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT UNIQUE,
      title TEXT,
      chat_type TEXT,
      last_thread_id INTEGER,
      status TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
    // Safe ALTER TABLE additions for backwards compatibility
    const safeAddColumns = [
        { table: 'users', col: 'is_blogger INTEGER DEFAULT 0' },
        { table: 'users', col: 'blogger_bonus_awarded INTEGER DEFAULT 0' },
        { table: 'users', col: "referral_source TEXT DEFAULT 'ref'" },
        { table: 'users', col: 'is_bot_blocked INTEGER DEFAULT 0' },
        { table: 'users', col: 'share_count INTEGER DEFAULT 0' },
        { table: 'users', col: 'open_to_networking INTEGER DEFAULT 1' },
        { table: 'users', col: 'phone TEXT' },
        { table: 'users', col: 'first_name TEXT' },
        { table: 'users', col: 'last_name TEXT' },
        { table: 'users', col: 'contact TEXT' },
        { table: 'users', col: 'bonus_balance INTEGER DEFAULT 0' },
        { table: 'users', col: 'status_1 INTEGER DEFAULT 0' },
        { table: 'users', col: 'status_2 INTEGER DEFAULT 0' },
        { table: 'users', col: 'status_3 INTEGER DEFAULT 0' },
        { table: 'users', col: 'status_network_master INTEGER DEFAULT 0' },
        { table: 'users', col: 'total_attended_baths INTEGER DEFAULT 0' },
        { table: 'users', col: 'has_paid_visit INTEGER DEFAULT 0' },
        { table: 'users', col: 'has_car INTEGER DEFAULT 0' },
        { table: 'users', col: 'car_status TEXT DEFAULT "none"' },
        { table: 'users', col: 'car_details TEXT' },
        { table: 'users', col: 'in_discipline_game INTEGER DEFAULT 0' },
        { table: 'users', col: 'ready_for_podcast INTEGER DEFAULT 0' },
        { table: 'users', col: 'ready_to_grill INTEGER DEFAULT 0' },
        { table: 'users', col: 'ready_to_host INTEGER DEFAULT 0' },
        { table: 'users', col: 'can_organize INTEGER DEFAULT 0' },
        { table: 'users', col: 'ready_to_ambassador INTEGER DEFAULT 0' },
        { table: 'manual_finances', col: "kind TEXT DEFAULT 'income'" },
        { table: 'manual_finances', col: 'category TEXT' },
        { table: 'users', col: 'notifications_enabled INTEGER DEFAULT 1' },
        { table: 'users', col: 'role TEXT DEFAULT "user"' },
        { table: 'events', col: 'date TEXT' },
        { table: 'events', col: 'time TEXT DEFAULT "12:00 - 17:00"' },
        { table: 'events', col: 'location TEXT DEFAULT "Хоста, СНТ Рассвет, д. 8А"' },
        { table: 'events', col: 'price_rub INTEGER DEFAULT 990' },
        { table: 'events', col: 'sbp_phone TEXT DEFAULT "89064381399"' },
        { table: 'events', col: 'sbp_bank TEXT DEFAULT "Т-Банк"' },
        { table: 'events', col: 'sbp_recipient TEXT DEFAULT "Любовь К."' },
        { table: 'events', col: 'raffle_winner_id INTEGER' },
        { table: 'events', col: 'is_archived INTEGER DEFAULT 0' },
        { table: 'events', col: 'max_seats INTEGER DEFAULT 55' },
        { table: 'bookings', col: 'receipt_url TEXT' },
        { table: 'bookings', col: 'ticket_count INTEGER DEFAULT 1' },
        { table: 'bookings', col: 'amount_rub INTEGER DEFAULT 990' },
        { table: 'bookings', col: 'second_guest_name TEXT' },
        { table: 'bookings', col: 'second_guest_user_id INTEGER' },
        { table: 'bookings', col: 'rejection_reason TEXT' },
        { table: 'afisha_posts', col: "kind TEXT DEFAULT 'event'" },
        { table: 'photos', col: "media_type TEXT DEFAULT 'photo'" },
        { table: 'photos', col: 'poster_url TEXT' },
        { table: 'photos', col: "status TEXT DEFAULT 'ready'" }
    ];
    for (const item of safeAddColumns) {
        try {
            exports.db.exec(`ALTER TABLE ${item.table} ADD COLUMN ${item.col};`);
        }
        catch {
            // Column already exists, ignore
        }
    }
    // Ensure upcoming Saturday picnic dates exist (включая субботы января 2027)
    try {
        const datesToEnsure = [
            {
                date: '2026-10-31',
                title: 'Банный Нетворкинг',
                desc: 'Пикник, баня и нетворкинг в кругу новых и старых друзей. 5 часов отдыха, парения, вкусного шашлыка и душевного общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-11-07',
                title: 'Банный Нетворкинг',
                desc: 'Отдых, сочный шашлык и правильный нетворкинг в кругу близких по духу людей. 5 часов жара, уюта и живого общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-11-14',
                title: 'Банный Нетворкинг',
                desc: 'Горячая баня, сочный шашлык и крутые знакомства в приятной компании. 5 часов полной перезагрузки, душевных разговоров и качественного отдыха. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-11-21',
                title: 'Банный Нетворкинг',
                desc: 'Атмосферный пикник, жаркая банька и полезные знакомства в кругу своих. 5 часов вкусной еды, качественного релакса и отличного настроения. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-11-28',
                title: 'Банный Нетворкинг',
                desc: 'Пикник, баня и нетворкинг в кругу новых и старых друзей. 5 часов отдыха, парения, вкусного шашлыка и душевного общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-12-05',
                title: 'Банный Нетворкинг',
                desc: 'Отдых, сочный шашлык и правильный нетворкинг в кругу близких по духу людей. 5 часов жара, уюта и живого общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-12-12',
                title: 'Банный Нетворкинг',
                desc: 'Горячая баня, сочный шашлык и крутые знакомства в приятной компании. 5 часов полной перезагрузки, душевных разговоров и качественного отдыха. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-12-19',
                title: 'Банный Нетворкинг',
                desc: 'Атмосферный пикник, жаркая банька и полезные знакомства в кругу своих. 5 часов вкусной еды, качественного релакса и отличного настроения. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2026-12-26',
                title: 'Банный Нетворкинг',
                desc: 'Предновогодний банный пикник в кругу друзей и единомышленников. 5 часов отдыха, парения, шашлыка и подведения итогов года. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2027-01-02',
                title: 'Банный Нетворкинг',
                desc: 'Пикник, баня и нетворкинг в кругу новых и старых друзей. 5 часов отдыха, парения, вкусного шашлыка и душевного общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2027-01-09',
                title: 'Банный Нетворкинг',
                desc: 'Отдых, сочный шашлык и правильный нетворкинг в кругу близких по духу людей. 5 часов жара, уюта и живого общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2027-01-16',
                title: 'Банный Нетворкинг',
                desc: 'Горячая баня, сочный шашлык и крутые знакомства в приятной компании. 5 часов полной перезагрузки, душевных разговоров и качественного отдыха. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2027-01-23',
                title: 'Банный Нетворкинг',
                desc: 'Атмосферный пикник, жаркая банька и полезные знакомства в кругу своих. 5 часов вкусной еды, качественного релакса и отличного настроения. Розыгрыш бесплатного посещения следующей бани.'
            },
            {
                date: '2027-01-30',
                title: 'Банный Нетворкинг',
                desc: 'Пикник, баня и нетворкинг в кругу новых и старых друзей. 5 часов отдыха, парения, вкусного шашлыка и душевного общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.'
            }
        ];
        const insertStmt = exports.db.prepare(`
      INSERT INTO events (
        title, date, time, location, description, capacity, price_rub,
        sbp_phone, sbp_bank, sbp_recipient, is_archived, raffle_winner_id
      ) VALUES (
        @title, @date, '12:00 - 17:00', 'Хоста, СНТ Рассвет, д. 8А',
        @desc, 55, 990, '89064381399', 'Т-Банк', 'Любовь К.', 0, NULL
      )
    `);
        for (const d of datesToEnsure) {
            const exists = exports.db.prepare('SELECT id FROM events WHERE date = ?').get(d.date);
            if (!exists) {
                insertStmt.run(d);
            }
        }
    }
    catch (err) {
        console.warn('Error ensuring upcoming dates:', err);
    }
    // Update existing event location and capacity to 55
    try {
        exports.db.exec(`
      UPDATE events 
      SET location = 'Хоста, СНТ Рассвет, д. 8А' 
      WHERE location LIKE '%Хоста%';
    `);
        exports.db.exec(`
      UPDATE events 
      SET capacity = 55 
      WHERE capacity IS NULL OR capacity < 55;
    `);
    }
    catch (err) {
        console.warn('Error updating events defaults:', err);
    }
    // Ensure unique booking per (event_id, user_id) and media_url in broadcast_history
    try {
        exports.db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_event_user ON bookings(event_id, user_id);");
    } catch (e) { console.warn("idx_bookings_event_user:", e.message); }
    try {
        const cols = exports.db.prepare("PRAGMA table_info(broadcast_history)").all().map(c => c.name);
        if (!cols.includes("media_url")) {
            exports.db.exec("ALTER TABLE broadcast_history ADD COLUMN media_url TEXT;");
        }
    } catch (e) { console.warn("broadcast_history media_url:", e.message); }
    // Auto-heal any stale broadcasts stuck in 'processing' from a previous server restart
    try {
        exports.db.exec(`UPDATE broadcast_history SET status = 'completed' WHERE status = 'processing';`);
    }
    catch { }
    // Recalculate and reset any premature Status 1 / total_attended_baths (events start from Nov 2026)
    try {
        exports.db.exec(`
      UPDATE users 
      SET status_1 = 0, 
          attendance_streak = 0, 
          total_attended_baths = (
            SELECT count(DISTINCT b.event_id) 
            FROM bookings b 
            JOIN events e ON b.event_id = e.id 
            WHERE b.user_id = users.id 
              AND b.status = 'confirmed' 
              AND date(e.date) < date('now', 'localtime')
          )
      WHERE total_attended_baths > 0 OR status_1 = 1 OR attendance_streak > 0;
    `);
    }
    catch (err) {
        console.warn('Error resetting premature bath attendance:', err);
    }
    // Ensure upload & media directories exist
    const dirs = [
        path_1.default.resolve(process.cwd(), 'uploads/receipts'),
        path_1.default.resolve(process.cwd(), 'uploads/photos'),
        path_1.default.resolve(process.cwd(), 'uploads/reviews'),
        path_1.default.resolve(process.cwd(), 'uploads/broadcast'),
        path_1.default.resolve(process.cwd(), 'media')
    ];
    for (const dir of dirs) {
        if (!fs_1.default.existsSync(dir)) {
            fs_1.default.mkdirSync(dir, { recursive: true });
        }
    }
}
