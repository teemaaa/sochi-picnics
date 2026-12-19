"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.foldersRouter = void 0;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
exports.foldersRouter = (0, express_1.Router)();
/**
 * 1. Get folders for user (personal + admin folders if admin)
 */
exports.foldersRouter.get('/', (req, res) => {
    const userId = req.query.userId ? Number(req.query.userId) : null;
    const user = userId ? database_js_1.db.prepare('SELECT role FROM users WHERE id = ?').get(userId) : null;
    const isAdmin = user?.role === 'admin';
    let personalFolders = [];
    if (userId) {
        personalFolders = database_js_1.db.prepare(`
      SELECT f.id, f.owner_user_id, f.name, f.color, f.is_admin, f.created_at,
             COUNT(fm.id) as member_count
      FROM folders f
      LEFT JOIN folder_members fm ON fm.folder_id = f.id
      WHERE f.owner_user_id = ? AND f.is_admin = 0
      GROUP BY f.id
      ORDER BY f.id ASC
    `).all(userId);
    }
    const adminFolders = database_js_1.db.prepare(`
    SELECT f.id, f.owner_user_id, f.name, f.color, f.is_admin, f.created_at,
           COUNT(fm.id) as member_count
    FROM folders f
    LEFT JOIN folder_members fm ON fm.folder_id = f.id
    WHERE f.is_admin = 1
    GROUP BY f.id
    ORDER BY f.id ASC
  `).all();
    return res.json({
        personalFolders,
        adminFolders: isAdmin ? adminFolders : []
    });
});
/**
 * 2. Create new folder (personal or admin)
 */
exports.foldersRouter.post('/', (req, res) => {
    const { userId, name, color, is_admin } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ error: 'Название папки должно быть не менее 2 символов' });
    }
    const isAdminFolder = Boolean(is_admin);
    if (isAdminFolder) {
        const user = userId ? database_js_1.db.prepare('SELECT role FROM users WHERE id = ?').get(userId) : null;
        if (user?.role !== 'admin') {
            return res.status(403).json({ error: 'Создавать админ-папки могут только администраторы' });
        }
    }
    const ins = database_js_1.db.prepare(`
    INSERT INTO folders (owner_user_id, name, color, is_admin)
    VALUES (?, ?, ?, ?)
  `).run(isAdminFolder ? null : userId, name.trim(), color || '#D4AF37', isAdminFolder ? 1 : 0);
    const folder = database_js_1.db.prepare('SELECT * FROM folders WHERE id = ?').get(ins.lastInsertRowid);
    return res.json({ success: true, folder });
});
/**
 * 3. Delete folder
 */
exports.foldersRouter.delete('/:id', (req, res) => {
    const folderId = Number(req.params.id);
    const userId = req.headers['x-user-id'] ? Number(req.headers['x-user-id']) : req.body.userId;
    const folder = database_js_1.db.prepare('SELECT * FROM folders WHERE id = ?').get(folderId);
    if (!folder)
        return res.status(404).json({ error: 'Папка не найдена' });
    const user = userId ? database_js_1.db.prepare('SELECT role FROM users WHERE id = ?').get(userId) : null;
    const isAdmin = user?.role === 'admin';
    const isOwner = folder.owner_user_id && Number(folder.owner_user_id) === Number(userId);
    if (!isAdmin && !isOwner) {
        return res.status(403).json({ error: 'Нет прав на удаление этой папки' });
    }
    database_js_1.db.prepare('DELETE FROM folder_members WHERE folder_id = ?').run(folderId);
    database_js_1.db.prepare('DELETE FROM folders WHERE id = ?').run(folderId);
    return res.json({ success: true, message: 'Папка удалена' });
});
/**
 * 4. Get members of a specific folder
 */
exports.foldersRouter.get('/:id/members', (req, res) => {
    const folderId = Number(req.params.id);
    const members = database_js_1.db.prepare(`
    SELECT fm.id as membership_id, fm.folder_id, fm.note, fm.created_at,
           u.id as user_id, u.full_name, u.avatar_url, u.niche, u.contact, u.username,
           u.status_1, u.status_2, u.status_3, u.in_discipline_game, u.has_car, u.car_status
    FROM folder_members fm
    JOIN users u ON fm.user_id = u.id
    WHERE fm.folder_id = ?
    ORDER BY fm.created_at DESC
  `).all(folderId);
    return res.json({ members });
});
/**
 * 5. Add / Update member in folder with note
 */
exports.foldersRouter.post('/member', (req, res) => {
    const { folderId, targetUserId, note } = req.body;
    if (!folderId || !targetUserId) {
        return res.status(400).json({ error: 'folderId и targetUserId обязательны' });
    }
    // Check if already in folder
    const existing = database_js_1.db.prepare(`
    SELECT id FROM folder_members WHERE folder_id = ? AND user_id = ?
  `).get(folderId, targetUserId);
    if (existing) {
        if (note !== undefined) {
            database_js_1.db.prepare('UPDATE folder_members SET note = ? WHERE id = ?').run(note, existing.id);
        }
        return res.json({ success: true, message: 'Данные участника в папке обновлены' });
    }
    database_js_1.db.prepare(`
    INSERT INTO folder_members (folder_id, user_id, note)
    VALUES (?, ?, ?)
  `).run(folderId, targetUserId, note || null);
    return res.json({ success: true, message: 'Участник добавлен в папку' });
});
/**
 * 6. Remove member from folder
 */
exports.foldersRouter.delete('/member', (req, res) => {
    const { folderId, targetUserId } = req.body;
    database_js_1.db.prepare('DELETE FROM folder_members WHERE folder_id = ? AND user_id = ?').run(folderId, targetUserId);
    return res.json({ success: true, message: 'Участник удален из папки' });
});
/**
 * 7. Get memberships & personal notes for a resident
 */
exports.foldersRouter.get('/user-memberships', (req, res) => {
    const userId = Number(req.query.userId);
    const targetUserId = Number(req.query.targetUserId);
    if (!userId || !targetUserId) {
        return res.status(400).json({ error: 'Не указаны userId и targetUserId' });
    }
    const memberships = database_js_1.db.prepare(`
    SELECT fm.folder_id, fm.note, f.name as folder_name, f.color as folder_color, f.is_admin
    FROM folder_members fm
    JOIN folders f ON fm.folder_id = f.id
    WHERE fm.user_id = ? AND (f.owner_user_id = ? OR f.is_admin = 1)
  `).all(targetUserId, userId);
    const personalNote = database_js_1.db.prepare(`
    SELECT note FROM user_notes WHERE author_id = ? AND target_user_id = ? AND is_admin = 0
  `).get(userId, targetUserId);
    return res.json({
        memberships,
        personalNote: personalNote?.note || ''
    });
});
/**
 * 8. Save personal note for target user
 */
exports.foldersRouter.post('/user-note', (req, res) => {
    const { authorId, targetUserId, note, is_admin } = req.body;
    if (!authorId || !targetUserId) {
        return res.status(400).json({ error: 'authorId и targetUserId обязательны' });
    }
    const isAdmin = Boolean(is_admin) ? 1 : 0;
    const existing = database_js_1.db.prepare(`
    SELECT id FROM user_notes WHERE author_id = ? AND target_user_id = ? AND is_admin = ?
  `).get(authorId, targetUserId, isAdmin);
    if (existing) {
        database_js_1.db.prepare('UPDATE user_notes SET note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(note || '', existing.id);
    }
    else {
        database_js_1.db.prepare(`
      INSERT INTO user_notes (author_id, target_user_id, note, is_admin)
      VALUES (?, ?, ?, ?)
    `).run(authorId, targetUserId, note || '', isAdmin);
    }
    return res.json({ success: true, note });
});
