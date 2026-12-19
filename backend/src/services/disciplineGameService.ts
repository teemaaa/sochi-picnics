import { execFile } from 'child_process';
import { promisify } from 'util';
import { db } from '../db/database.js';

const execFileAsync = promisify(execFile);

/**
 * Read-Only Service to check if a Telegram user is registered in the game "Бог Дисциплины" (taskquest)
 * CRITICAL SAFETY: Only SELECT queries are executed via read-only docker psql execution.
 */
export async function checkUserInDisciplineGame(
  telegramId?: string | number | null,
  username?: string | null,
  fullName?: string | null,
  firstName?: string | null
): Promise<boolean | null> {
  const cleanTgId = (telegramId || '').toString().trim();
  const cleanUsername = (username || '').replace(/^@/, '').trim().toLowerCase();
  const cleanFirstName = (firstName || fullName?.split(' ')[0] || '').trim().toLowerCase();
  const cleanLastName = (fullName?.split(' ').slice(1).join(' ') || '').trim().toLowerCase();

  const conditions: string[] = [];

  if (cleanTgId) {
    const safeTgId = cleanTgId.replace(/'/g, "''");
    conditions.push(`CAST(telegram_id AS TEXT) = '${safeTgId}'`);
  }

  if (cleanUsername) {
    const safeUser = cleanUsername.replace(/'/g, "''");
    conditions.push(`LOWER(REPLACE(username, '@', '')) = '${safeUser}'`);
  }

  if (cleanFirstName && cleanFirstName.length >= 3) {
    const safeFirst = cleanFirstName.replace(/'/g, "''");
    conditions.push(`LOWER(nickname) ILIKE '%${safeFirst}%'`);
  }

  if (cleanLastName && cleanLastName.length >= 3) {
    const safeLast = cleanLastName.replace(/'/g, "''");
    conditions.push(`LOWER(nickname) ILIKE '%${safeLast}%'`);
    conditions.push(`LOWER(username) ILIKE '%${safeLast}%'`);
  }

  if (conditions.length === 0) return false;

  const sql = `SELECT 1 FROM users WHERE (${conditions.join(' OR ')}) LIMIT 1;`;
  const containerCandidates = ['taskquest-db', 'telegramprofilesync_db_1'];
  let sawDatabase = false;

  for (const container of containerCandidates) {
    try {
      const { stdout } = await execFileAsync('docker', [
        'exec',
        container,
        'psql',
        '-U',
        'postgres',
        '-d',
        'taskquest',
        '-t',
        '-A',
        '-c',
        sql
      ], { timeout: 4000 });

      sawDatabase = true;
      return stdout.trim() === '1';
    } catch (err) {
      // Try next container. A missing container must not be treated as "not in game".
    }
  }

  if (!sawDatabase) {
    console.warn('Discipline game database is unreachable. Existing in_discipline_game flags are kept.');
    return null;
  }

  return false;
}

/**
 * Synchronize game participation status for a specific user in picnics.db
 */
export async function syncUserDisciplineGameStatus(userId: number): Promise<boolean | null> {
  const user = db.prepare('SELECT id, telegram_id, username, full_name, first_name, in_discipline_game FROM users WHERE id = ?').get(userId) as any;
  if (!user) return false;

  const inGame = await checkUserInDisciplineGame(user.telegram_id, user.username, user.full_name, user.first_name);
  if (inGame === null) {
    return null;
  }

  const inGameInt = inGame ? 1 : 0;

  if (user.in_discipline_game !== inGameInt) {
    db.prepare('UPDATE users SET in_discipline_game = ? WHERE id = ?').run(inGameInt, userId);
  }

  return inGame;
}

/**
 * Synchronize all residents in picnics.db
 */
export async function syncAllResidentsDisciplineGameStatus(): Promise<void> {
  try {
    const probe = await checkUserInDisciplineGame('0');
    if (probe === null) {
      console.warn('Skip full discipline sync: game database is unreachable, flags stay as they are.');
      return;
    }

    const residents = db.prepare('SELECT id, telegram_id, username, full_name, first_name FROM users').all() as any[];
    for (const r of residents) {
      try {
        const inGame = await checkUserInDisciplineGame(r.telegram_id, r.username, r.full_name, r.first_name);
        if (inGame === null) {
          console.warn(`Stop discipline sync at user ${r.id}: database became unreachable.`);
          return;
        }
        db.prepare('UPDATE users SET in_discipline_game = ? WHERE id = ?').run(inGame ? 1 : 0, r.id);
      } catch (e) {
        console.warn(`Sync error for user ${r.id}, flag left unchanged:`, e);
      }
    }
  } catch (err) {
    console.error('Failed to sync all residents discipline game status:', err);
  }
}
