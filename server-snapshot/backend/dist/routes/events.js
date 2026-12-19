"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.eventsRouter = void 0;
const express_1 = require("express");
const database_js_1 = require("../db/database.js");
exports.eventsRouter = (0, express_1.Router)();
/**
 * Get live Afisha posts synchronized from Telegram channel/forum
 */
exports.eventsRouter.get('/afisha', (req, res) => {
    try {
        const kind = req.query.kind ? String(req.query.kind) : null;
        const posts = kind
            ? database_js_1.db.prepare(`
          SELECT * FROM afisha_posts
          WHERE COALESCE(kind, 'event') = ?
          ORDER BY datetime(created_at) DESC LIMIT 50
        `).all(kind)
            : database_js_1.db.prepare(`
          SELECT * FROM afisha_posts
          WHERE COALESCE(kind, 'event') <> 'news'
          ORDER BY datetime(created_at) DESC LIMIT 50
        `).all();
        return res.json({ posts });
    }
    catch (err) {
        return res.status(500).json({ error: 'Failed to fetch afisha posts', posts: [] });
    }
});
/**
 * Get 4 nearest active picnic dates with attendee lists and booking states
 */
exports.eventsRouter.get('/upcoming', (req, res) => {
    const userId = req.query.userId ? Number(req.query.userId) : null;
    const events = database_js_1.db.prepare(`
    SELECT * FROM events 
    WHERE is_archived = 0 
    ORDER BY date ASC 
    LIMIT 20
  `).all();
    const result = events.map(event => {
        // Confirmed bookings
        const confirmedBookings = database_js_1.db.prepare(`
      SELECT b.id as booking_id, b.status, b.payment_method, b.second_guest_user_id, b.second_guest_name,
             u.id as user_id, u.id, u.first_name, u.last_name, u.full_name,
             u.avatar_url, u.niche, u.requests, u.offers, u.onboarding_completed, u.bonus_balance,
             u.status_1, u.status_2, u.status_3, u.is_blogger,
             u.username, u.contact, u.has_car, u.car_status, u.car_details, u.in_discipline_game, u.ready_for_podcast,
             u.ready_to_grill, u.ready_to_host, u.can_organize, u.ready_to_ambassador
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      WHERE b.event_id = ? AND b.status = 'confirmed'
      ORDER BY b.created_at ASC
    `).all(event.id);
        const confirmedAttendees = [];
        const seenAttendeeIds = new Set();
        for (const b of confirmedBookings) {
            const buyerUid = b.id || b.user_id;
            if (!seenAttendeeIds.has(buyerUid)) {
                seenAttendeeIds.add(buyerUid);
                confirmedAttendees.push({
                ...b,
                id: b.id || b.user_id,
                is_blogger: Boolean(b.is_blogger),
                in_discipline_game: Boolean(b.in_discipline_game),
                has_car: Boolean(b.has_car),
                ready_for_podcast: Boolean(b.ready_for_podcast),
                ready_to_grill: Boolean(b.ready_to_grill),
                ready_to_host: Boolean(b.ready_to_host),
                can_organize: Boolean(b.can_organize),
                ready_to_ambassador: Boolean(b.ready_to_ambassador),
                status_1: Boolean(b.status_1),
                status_2: Boolean(b.status_2),
                status_3: Boolean(b.status_3)
            });
            }
            // все, кого записали по этой броне (старая одиночная колонка + таблица гостей)
            const pushGuestById = (guestUserId) => {
                if (!guestUserId)
                    return;
                if (confirmedAttendees.some(a => a.id === guestUserId))
                    return;
                const guestUser = database_js_1.db.prepare(`
          SELECT id as user_id, id, first_name, last_name, full_name, avatar_url, niche,
                 requests, offers, onboarding_completed, bonus_balance,
                 status_1, status_2, status_3, is_blogger, username, contact, has_car, car_status,
                 car_details, in_discipline_game, ready_for_podcast, ready_to_grill, ready_to_host, can_organize, ready_to_ambassador
          FROM users WHERE id = ?
        `).get(guestUserId);
                if (!guestUser)
                    return;
                confirmedAttendees.push({
                    booking_id: b.booking_id,
                    status: 'confirmed',
                    payment_method: b.payment_method,
                    ...guestUser,
                    id: guestUser.id || guestUser.user_id,
                    is_blogger: Boolean(guestUser.is_blogger),
                    in_discipline_game: Boolean(guestUser.in_discipline_game),
                    has_car: Boolean(guestUser.has_car),
                    ready_for_podcast: Boolean(guestUser.ready_for_podcast),
                    ready_to_grill: Boolean(guestUser.ready_to_grill),
                    ready_to_host: Boolean(guestUser.ready_to_host),
                    can_organize: Boolean(guestUser.can_organize),
                    ready_to_ambassador: Boolean(guestUser.ready_to_ambassador),
                    status_1: Boolean(guestUser.status_1),
                    status_2: Boolean(guestUser.status_2),
                    status_3: Boolean(guestUser.status_3)
                });
            };
            pushGuestById(b.second_guest_user_id);
            for (const row of database_js_1.db.prepare('SELECT user_id FROM booking_guests WHERE booking_id = ?').all(b.booking_id)) {
                pushGuestById(row.user_id);
            }
        }
        const confirmedCount = confirmedAttendees.length;
        const capacity = event.capacity || 55;
        const seatsAvailable = Math.max(0, capacity - confirmedCount);
        // User's booking status for this date
        let userBookingStatus = null;
        if (userId) {
            const userBooking = database_js_1.db.prepare(`
        SELECT b.status FROM bookings b
        WHERE b.event_id = ?
          AND (b.user_id = ? OR b.second_guest_user_id = ?
               OR EXISTS (SELECT 1 FROM booking_guests bg WHERE bg.booking_id = b.id AND bg.user_id = ?))
        ORDER BY b.id DESC LIMIT 1
      `).get(event.id, userId, userId, userId);
            if (userBooking) {
                userBookingStatus = userBooking.status; // 'confirmed' | 'pending_verification' | 'rejected'
            }
        }
        // Raffle Winner info if selected
        let raffleWinner = null;
        if (event.raffle_winner_id) {
            const winnerUser = database_js_1.db.prepare(`
        SELECT id, full_name, first_name, last_name, avatar_url, niche 
        FROM users WHERE id = ?
      `).get(event.raffle_winner_id);
            if (winnerUser) {
                const nextEv = database_js_1.db.prepare(`
          SELECT date, title FROM events 
          WHERE date > ? AND is_archived = 0 
          ORDER BY date ASC 
          LIMIT 1
        `).get(event.date);
                raffleWinner = {
                    ...winnerUser,
                    next_event_date: nextEv ? nextEv.date : null,
                    next_event_title: nextEv ? nextEv.title : null
                };
            }
        }
        return {
            ...event,
            location: event.location || 'Хоста, СНТ Рассвет, д. 8А',
            capacity,
            display_capacity: 40,
            confirmed_count: confirmedCount,
            seats_available: seatsAvailable,
            user_booking_status: userBookingStatus,
            is_user_booked: userBookingStatus === 'confirmed',
            attendees: confirmedAttendees,
            raffle_winner: raffleWinner
        };
    });
    return res.json({ events: result });
});
/**
 * Get single event by ID with attendees
 */
exports.eventsRouter.get('/:id', (req, res) => {
    const eventId = Number(req.params.id);
    const event = database_js_1.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    if (!event) {
        return res.status(404).json({ error: 'Пикник не найден' });
    }
    const attendees = database_js_1.db.prepare(`
    SELECT b.id as booking_id, b.status, b.payment_method,
           u.id as user_id, u.first_name, u.last_name, u.full_name,
           u.avatar_url, u.niche, u.status_1, u.status_2, u.status_3,
           u.username, u.contact, u.has_car, u.car_status, u.car_details, u.in_discipline_game
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    WHERE b.event_id = ? AND b.status = 'confirmed'
    ORDER BY b.created_at ASC
  `).all(eventId);
    return res.json({
        event: {
            ...event,
            confirmed_count: attendees.length,
            seats_available: Math.max(0, (event.capacity || 15) - attendees.length),
            attendees
        }
    });
});
