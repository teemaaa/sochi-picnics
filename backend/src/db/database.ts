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
      title TEXT NOT NULL DEFAULT 'Банный Пикник',
      date TEXT NOT NULL,
      time TEXT NOT NULL DEFAULT '18:00 - 23:00',
      location TEXT NOT NULL DEFAULT 'Красная Поляна, банный комплекс',
      description TEXT NOT NULL DEFAULT 'Камерный банный выезд для предпринимателей и экспертов',
      capacity INTEGER DEFAULT 15,
      price_rub INTEGER DEFAULT 5000,
      sbp_phone TEXT DEFAULT '+7 (999) 000-00-00',
      sbp_bank TEXT DEFAULT 'Т-Банк / Сбербанк',
      sbp_recipient TEXT DEFAULT 'Олег К.',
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
  `);

  // Safe ALTER TABLE additions for backwards compatibility
  const safeAddColumns = [
    { table: 'users', col: 'first_name TEXT' },
    { table: 'users', col: 'last_name TEXT' },
    { table: 'users', col: 'contact TEXT' },
    { table: 'users', col: 'bonus_balance INTEGER DEFAULT 0' },
    { table: 'users', col: 'status_1 INTEGER DEFAULT 0' },
    { table: 'users', col: 'status_2 INTEGER DEFAULT 0' },
    { table: 'users', col: 'status_3 INTEGER DEFAULT 0' },
    { table: 'users', col: 'total_attended_baths INTEGER DEFAULT 0' },
    { table: 'users', col: 'has_paid_visit INTEGER DEFAULT 0' },
    { table: 'events', col: 'date TEXT' },
    { table: 'events', col: 'time TEXT' },
    { table: 'events', col: 'price_rub INTEGER DEFAULT 5000' },
    { table: 'events', col: 'sbp_phone TEXT DEFAULT "+7 (999) 000-00-00"' },
    { table: 'events', col: 'sbp_bank TEXT DEFAULT "Т-Банк / Сбербанк"' },
    { table: 'events', col: 'sbp_recipient TEXT DEFAULT "Олег К."' },
    { table: 'events', col: 'raffle_winner_id INTEGER' },
    { table: 'events', col: 'is_archived INTEGER DEFAULT 0' },
    { table: 'bookings', col: 'receipt_url TEXT' }
  ];

  for (const item of safeAddColumns) {
    try {
      db.exec(`ALTER TABLE ${item.table} ADD COLUMN ${item.col};`);
    } catch {
      // Column already exists, ignore
    }
  }

  // Ensure uploads directory exists
  const uploadsDir = path.resolve(process.cwd(), 'uploads/receipts');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
}
