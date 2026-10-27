import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'picnics.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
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
  `);

  // Safe ALTER TABLE additions for backwards compatibility
  const safeAddColumns = [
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
    { table: 'users', col: 'notifications_enabled INTEGER DEFAULT 1' },
    { table: 'users', col: 'role TEXT DEFAULT "user"' },
    { table: 'events', col: 'date TEXT' },
    { table: 'events', col: 'time TEXT DEFAULT "12:00 - 17:00"' },
    { table: 'events', col: 'location TEXT DEFAULT "Хоста, СНТ Рассвет, ул.Центральная, д.8А"' },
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
    { table: 'bookings', col: 'rejection_reason TEXT' }
  ];

  for (const item of safeAddColumns) {
    try {
      db.exec(`ALTER TABLE ${item.table} ADD COLUMN ${item.col};`);
    } catch {
      // Column already exists, ignore
    }
  }

  // Update existing event location and capacity to 55
  try {
    db.exec(`
      UPDATE events 
      SET location = 'Хоста, СНТ Рассвет, ул.Центральная, д.8А' 
      WHERE location LIKE '%Хоста%';
    `);
    db.exec(`
      UPDATE events 
      SET capacity = 55 
      WHERE capacity IS NULL OR capacity < 55;
    `);
  } catch (err) {
    console.warn('Error updating events defaults:', err);
  }

  // Ensure upload & media directories exist
  const dirs = [
    path.resolve(process.cwd(), 'uploads/receipts'),
    path.resolve(process.cwd(), 'uploads/photos'),
    path.resolve(process.cwd(), 'uploads/reviews'),
    path.resolve(process.cwd(), 'uploads/broadcast'),
    path.resolve(process.cwd(), 'media')
  ];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}
