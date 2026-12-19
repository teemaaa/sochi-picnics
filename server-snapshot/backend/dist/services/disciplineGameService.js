"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkUserInDisciplineGame = checkUserInDisciplineGame;
exports.syncUserDisciplineGameStatus = syncUserDisciplineGameStatus;
exports.syncAllResidentsDisciplineGameStatus = syncAllResidentsDisciplineGameStatus;
const child_process_1 = require("child_process");
const util_1 = require("util");
const database_js_1 = require("../db/database.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
/**
 * Read-Only Service to check if a Telegram user is registered in the game "Бог Дисциплины" (taskquest)
 * CRITICAL SAFETY: Only SELECT queries are executed via read-only docker psql execution.
 */
async function checkUserInDisciplineGame(telegramId, username, fullName, firstName) {
    const cleanTgId = (telegramId || '').toString().trim();
    const cleanUsername = (username || '').replace(/^@/, '').trim().toLowerCase();
    const cleanFirstName = (firstName || fullName?.split(' ')[0] || '').trim().toLowerCase();
    const cleanLastName = (fullName?.split(' ').slice(1).join(' ') || '').trim().toLowerCase();
    const conditions = [];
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
    if (conditions.length === 0)
        return false;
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
        }
        catch (err) {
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
async function syncUserDisciplineGameStatus(userId) {
    const user = database_js_1.db.prepare('SELECT id, telegram_id, username, full_name, first_name, in_discipline_game FROM users WHERE id = ?').get(userId);
    if (!user)
        return false;
    const inGame = await checkUserInDisciplineGame(user.telegram_id, user.username, user.full_name, user.first_name);
    if (inGame === null) {
        return null;
    }
    const inGameInt = inGame ? 1 : 0;
    if (user.in_discipline_game !== inGameInt) {
        database_js_1.db.prepare('UPDATE users SET in_discipline_game = ? WHERE id = ?').run(inGameInt, userId);
    }
    return inGame;
}
/**
 * Synchronize all residents in picnics.db
 */
async function syncAllResidentsDisciplineGameStatus() {
    try {
        const probe = await checkUserInDisciplineGame('0');
        if (probe === null) {
            console.warn('Skip full discipline sync: game database is unreachable, flags stay as they are.');
            return;
        }
        const residents = database_js_1.db.prepare('SELECT id, telegram_id, username, full_name, first_name FROM users').all();
        for (const r of residents) {
            try {
                const inGame = await checkUserInDisciplineGame(r.telegram_id, r.username, r.full_name, r.first_name);
                if (inGame === null) {
                    console.warn(`Stop discipline sync at user ${r.id}: database became unreachable.`);
                    return;
                }
                database_js_1.db.prepare('UPDATE users SET in_discipline_game = ? WHERE id = ?').run(inGame ? 1 : 0, r.id);
            }
            catch (e) {
                console.warn(`Sync error for user ${r.id}, flag left unchanged:`, e);
            }
        }
    }
    catch (err) {
        console.error('Failed to sync all residents discipline game status:', err);
    }
}
