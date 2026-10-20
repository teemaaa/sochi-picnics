import { Router } from 'express';
import { db } from '../db/database.js';

export const onboardingRouter = Router();

onboardingRouter.post('/complete', (req, res) => {
  const { userId, first_name, last_name, niche, requests, offers, contact } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'Не указан ID пользователя' });
  }

  // Strict Validation for all 6 required fields
  const errors: Record<string, string> = {};

  if (!first_name || typeof first_name !== 'string' || !first_name.trim()) {
    errors.first_name = 'Поле «Имя» обязательно для заполнения';
  }
  if (!last_name || typeof last_name !== 'string' || !last_name.trim()) {
    errors.last_name = 'Поле «Фамилия» обязательно для заполнения';
  }
  if (!niche || typeof niche !== 'string' || !niche.trim()) {
    errors.niche = 'Поле «Сфера деятельности / Ниша» обязательно для заполнения';
  }
  if (!requests || typeof requests !== 'string' || !requests.trim()) {
    errors.requests = 'Поле «Мой запрос» обязательно для заполнения';
  }
  if (!offers || typeof offers !== 'string' || !offers.trim()) {
    errors.offers = 'Поле «Мое предложение / Чем полезен» обязательно для заполнения';
  }
  if (!contact || typeof contact !== 'string' || !contact.trim()) {
    errors.contact = 'Поле «Контакт (Telegram или телефон)» обязательно для заполнения';
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      error: 'Заполните все обязательные поля анкеты',
      details: errors
    });
  }

  const cleanFirstName = first_name.trim();
  const cleanLastName = last_name.trim();
  const cleanFullName = `${cleanFirstName} ${cleanLastName}`;
  const cleanNiche = niche.trim();
  const cleanRequests = requests.trim();
  const cleanOffers = offers.trim();
  const cleanContact = contact.trim();

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  db.prepare(`
    UPDATE users 
    SET first_name = ?,
        last_name = ?,
        full_name = ?,
        niche = ?,
        requests = ?,
        offers = ?,
        contact = ?,
        onboarding_completed = 1
    WHERE id = ?
  `).run(
    cleanFirstName,
    cleanLastName,
    cleanFullName,
    cleanNiche,
    cleanRequests,
    cleanOffers,
    cleanContact,
    userId
  );

  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  return res.json({ success: true, user: updatedUser });
});
