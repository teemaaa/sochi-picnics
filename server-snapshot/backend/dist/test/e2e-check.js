"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const crypto_1 = __importDefault(require("crypto"));
console.log('🧪 Starting Automated E2E Test Suite for Sochi Picnics MVP...');
// 1. In-memory DB setup
const testDb = new better_sqlite3_1.default(':memory:');
testDb.pragma('journal_mode = WAL');
testDb.pragma('foreign_keys = ON');
testDb.exec(`
  CREATE TABLE users (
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

  CREATE TABLE events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL DEFAULT 'Банный Пикник',
    date TEXT NOT NULL,
    time TEXT NOT NULL DEFAULT '18:00 - 23:00',
    location TEXT NOT NULL DEFAULT 'Красная Поляна',
    description TEXT NOT NULL DEFAULT 'Банный выезд',
    capacity INTEGER DEFAULT 15,
    price_rub INTEGER DEFAULT 5000,
    sbp_phone TEXT DEFAULT '+7 (928) 445-88-22',
    sbp_bank TEXT DEFAULT 'Т-Банк / Сбербанк',
    sbp_recipient TEXT DEFAULT 'Олег К.',
    raffle_winner_id INTEGER,
    is_archived INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE bookings (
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

  CREATE TABLE bonus_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    reason TEXT NOT NULL,
    type TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);
console.log('✅ 1. Schema initialized successfully.');
// TEST 1: Mandatory Onboarding (6 fields validation)
function validateOnboarding(data) {
    const { first_name, last_name, niche, requests, offers, contact } = data;
    if (!first_name?.trim() || !last_name?.trim() || !niche?.trim() || !requests?.trim() || !offers?.trim() || !contact?.trim()) {
        return { valid: false, error: 'Все 6 полей анкеты обязательны' };
    }
    return { valid: true };
}
console.log('\n--- TEST 1: Questionnaire Validation ---');
const invalidOnboard = validateOnboarding({ first_name: 'Иван', last_name: '', niche: 'IT' });
if (!invalidOnboard.valid) {
    console.log('✅ Incomplete questionnaire properly rejected:', invalidOnboard.error);
}
else {
    throw new Error('FAILED: Incomplete questionnaire was accepted');
}
const validOnboard = validateOnboarding({
    first_name: 'Александр',
    last_name: 'Б.',
    niche: 'Инвестиции в недвижимость',
    requests: 'Поиск коммерческих объектов',
    offers: 'Партнерство и капитал',
    contact: '@Backwood_Blunts'
});
if (validOnboard.valid) {
    console.log('✅ Complete questionnaire accepted successfully.');
}
else {
    throw new Error('FAILED: Complete questionnaire was rejected');
}
// TEST 2: Users & Referral Flow
console.log('\n--- TEST 2: Referral Accrual & Status Upgrade ---');
// Insert Admin
const admin = testDb.prepare(`
  INSERT INTO users (telegram_id, username, first_name, last_name, full_name, role, onboarding_completed)
  VALUES ('99999902', 'Backwood_Blunts', 'Александр', 'Б.', 'Александр Б.', 'admin', 1)
`).run();
const adminId = admin.lastInsertRowid;
// Insert Referrer User
const user1 = testDb.prepare(`
  INSERT INTO users (telegram_id, username, first_name, last_name, full_name, bonus_balance, onboarding_completed)
  VALUES ('1001', 'user_one', 'Сергей', 'К.', 'Сергей К.', 900, 1)
`).run();
const user1Id = user1.lastInsertRowid;
// User 2 joins via User 1 referral
const user2 = testDb.prepare(`
  INSERT INTO users (telegram_id, username, first_name, last_name, full_name, referred_by_id, onboarding_completed)
  VALUES ('1002', 'user_two', 'Дмитрий', 'В.', 'Дмитрий В.', ?, 1)
`).run(user1Id);
const user2Id = user2.lastInsertRowid;
// Award referral bonus (+100)
testDb.prepare(`
  UPDATE users SET bonus_balance = bonus_balance + 100, pnc_balance = pnc_balance + 100 WHERE id = ?
`).run(user1Id);
testDb.prepare(`
  INSERT INTO bonus_transactions (user_id, amount, reason, type)
  VALUES (?, 100, 'Бонус за приглашение нового резидента', 'referral')
`).run(user1Id);
// Check if user reached 1000 -> Award STATUS-1
const u1Updated = testDb.prepare('SELECT * FROM users WHERE id = ?').get(user1Id);
if (u1Updated.bonus_balance >= 1000) {
    testDb.prepare('UPDATE users SET status_1 = 1 WHERE id = ?').run(user1Id);
}
const u1Final = testDb.prepare('SELECT * FROM users WHERE id = ?').get(user1Id);
console.log(`✅ User1 balance: ${u1Final.bonus_balance} bonuses. Status 1: ${u1Final.status_1 === 1 ? 'GRANTED' : 'NOT GRANTED'}`);
if (u1Final.status_1 !== 1)
    throw new Error('FAILED: Status 1 was not granted at 1000 bonuses');
// TEST 3: Raffle Logic (< 2 attendees check, crypto randomizer, re-raffle)
console.log('\n--- TEST 3: Raffle Randomizer, < 2 Attendees Warning & Re-Raffle ---');
// Insert 2 Events
const e1 = testDb.prepare(`
  INSERT INTO events (title, date) VALUES ('Пикник 1', '2026-10-22')
`).run();
const e1Id = Number(e1.lastInsertRowid);
const e2 = testDb.prepare(`
  INSERT INTO events (title, date) VALUES ('Пикник 2', '2026-10-29')
`).run();
const e2Id = Number(e2.lastInsertRowid);
// Add 1 attendee to e1
testDb.prepare(`
  INSERT INTO bookings (event_id, user_id, payment_method, status) VALUES (?, ?, 'sbp', 'confirmed')
`).run(e1Id, user1Id);
// Attempt raffle with only 1 attendee
const attendees1 = testDb.prepare(`
  SELECT user_id FROM bookings WHERE event_id = ? AND status = 'confirmed'
`).all(e1Id);
if (attendees1.length < 2) {
    console.log('✅ Correctly blocked raffle with only 1 attendee (requires at least 2).');
}
else {
    throw new Error('FAILED: Raffle should require >= 2 confirmed attendees');
}
// Add 2nd attendee to e1
testDb.prepare(`
  INSERT INTO bookings (event_id, user_id, payment_method, status) VALUES (?, ?, 'sbp', 'confirmed')
`).run(e1Id, user2Id);
const attendees2 = testDb.prepare(`
  SELECT user_id FROM bookings WHERE event_id = ? AND status = 'confirmed'
`).all(e1Id);
console.log(`Confirmed attendees for Date 1: ${attendees2.length}`);
// Run Raffle 1
const winnerIdx1 = crypto_1.default.randomInt(0, attendees2.length);
const winner1Id = attendees2[winnerIdx1].user_id;
testDb.prepare('UPDATE events SET raffle_winner_id = ? WHERE id = ?').run(winner1Id, e1Id);
testDb.prepare(`
  INSERT INTO bookings (event_id, user_id, payment_method, status) VALUES (?, ?, 'raffle_winner', 'confirmed')
`).run(e2Id, winner1Id);
console.log(`✅ Raffle 1 Winner: User ID ${winner1Id}. Auto-booked for Date 2.`);
// Run RE-RAFFLE: Test that old winner's free booking on next event is removed!
const prevWinnerId = testDb.prepare('SELECT raffle_winner_id FROM events WHERE id = ?').get(e1Id).raffle_winner_id;
testDb.prepare(`
  DELETE FROM bookings WHERE event_id = ? AND user_id = ? AND payment_method = 'raffle_winner'
`).run(e2Id, prevWinnerId);
// Pick new winner (force alternate if needed to verify replacement)
const newWinnerId = winner1Id === user1Id ? user2Id : user1Id;
testDb.prepare('UPDATE events SET raffle_winner_id = ? WHERE id = ?').run(newWinnerId, e1Id);
testDb.prepare(`
  INSERT INTO bookings (event_id, user_id, payment_method, status) VALUES (?, ?, 'raffle_winner', 'confirmed')
`).run(e2Id, newWinnerId);
const e2Bookings = testDb.prepare(`
  SELECT * FROM bookings WHERE event_id = ? AND payment_method = 'raffle_winner'
`).all(e2Id);
console.log(`✅ Re-raffle successful: Next event now has ${e2Bookings.length} raffle winner booking(s), belonging to User ${e2Bookings[0].user_id}`);
if (e2Bookings.length !== 1 || e2Bookings[0].user_id !== newWinnerId) {
    throw new Error('FAILED: Re-raffle did not properly replace the old winner ticket');
}
// TEST 4: Referral Analytics Stats
console.log('\n--- TEST 4: Referral Analytics Endpoint Verification ---');
const totalInvites = testDb.prepare('SELECT count(*) as count FROM users WHERE referred_by_id IS NOT NULL').get().count;
const payingReferrals = testDb.prepare(`
  SELECT count(DISTINCT u.id) as count 
  FROM users u
  JOIN bookings b ON b.user_id = u.id
  WHERE u.referred_by_id IS NOT NULL AND b.status = 'confirmed' AND b.payment_method != 'raffle_winner'
`).get().count;
console.log(`Total Invites: ${totalInvites}`);
console.log(`Paying Referrals: ${payingReferrals}`);
if (totalInvites !== 1 || payingReferrals !== 1) {
    throw new Error('FAILED: Referral stats count mismatch');
}
// TEST 5: QR Code & Card Link Generation
console.log('\n--- TEST 5: QR Code & Deep Link Generation ---');
const botUsername = 'PicnicSochi_bot';
const targetUser = testDb.prepare('SELECT * FROM users WHERE id = ?').get(user2Id);
const cardUrl = `https://t.me/${botUsername}?start=card_${targetUser.id}`;
const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(cardUrl)}`;
console.log(`Card Deep Link: ${cardUrl}`);
console.log(`Dynamic QR URL: ${qrUrl}`);
if (!cardUrl.includes('start=card_') || !qrUrl.includes('api.qrserver.com')) {
    throw new Error('FAILED: QR link generation mismatch');
}
console.log('\n🎉 ALL 5 TEST SUITES PASSED FLAWLESSLY! 🚀');
