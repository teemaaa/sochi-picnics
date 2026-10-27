import { Router } from 'express';
import { db } from '../db/database.js';

export const eventsRouter = Router();

/**
 * Get 4 nearest active picnic dates with attendee lists and booking states
 */
eventsRouter.get('/upcoming', (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;

  const events = db.prepare(`
    SELECT * FROM events 
    WHERE is_archived = 0 
    ORDER BY date ASC 
    LIMIT 4
  `).all() as any[];

  const result = events.map(event => {
    // Confirmed bookings
    const confirmedBookings = db.prepare(`
      SELECT b.id as booking_id, b.status, b.payment_method, b.second_guest_user_id, b.second_guest_name,
             u.id as user_id, u.first_name, u.last_name, u.full_name,
             u.avatar_url, u.niche, u.status_1, u.status_2, u.status_3,
             u.username, u.contact, u.has_car, u.car_status, u.car_details, u.in_discipline_game, u.ready_for_podcast
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      WHERE b.event_id = ? AND b.status = 'confirmed'
      ORDER BY b.created_at ASC
    `).all(event.id) as any[];

    const confirmedAttendees: any[] = [];
    for (const b of confirmedBookings) {
      confirmedAttendees.push({
        ...b,
        in_discipline_game: Boolean(b.in_discipline_game),
        has_car: Boolean(b.has_car),
        ready_for_podcast: Boolean(b.ready_for_podcast),
        status_1: Boolean(b.status_1),
        status_2: Boolean(b.status_2),
        status_3: Boolean(b.status_3)
      });
      if (b.second_guest_user_id) {
        const guestUser = db.prepare(`
          SELECT id as user_id, first_name, last_name, full_name, avatar_url, niche,
                 status_1, status_2, status_3, username, contact, has_car, car_status,
                 car_details, in_discipline_game, ready_for_podcast
          FROM users WHERE id = ?
        `).get(b.second_guest_user_id) as any;
        if (guestUser) {
          confirmedAttendees.push({
            booking_id: b.booking_id,
            status: 'confirmed',
            payment_method: b.payment_method,
            ...guestUser,
            in_discipline_game: Boolean(guestUser.in_discipline_game),
            has_car: Boolean(guestUser.has_car),
            ready_for_podcast: Boolean(guestUser.ready_for_podcast),
            status_1: Boolean(guestUser.status_1),
            status_2: Boolean(guestUser.status_2),
            status_3: Boolean(guestUser.status_3)
          });
        }
      }
    }

    const confirmedCount = confirmedAttendees.length;
    const capacity = event.capacity || 55;
    const seatsAvailable = Math.max(0, capacity - confirmedCount);

    // User's booking status for this date
    let userBookingStatus: string | null = null;
    if (userId) {
      const userBooking = db.prepare(`
        SELECT status FROM bookings 
        WHERE event_id = ? AND (user_id = ? OR second_guest_user_id = ?) 
        ORDER BY id DESC LIMIT 1
      `).get(event.id, userId, userId) as any;
      if (userBooking) {
        userBookingStatus = userBooking.status; // 'confirmed' | 'pending_verification' | 'rejected'
      }
    }

    // Raffle Winner info if selected
    let raffleWinner = null;
    if (event.raffle_winner_id) {
      const winnerUser = db.prepare(`
        SELECT id, full_name, first_name, last_name, avatar_url, niche 
        FROM users WHERE id = ?
      `).get(event.raffle_winner_id) as any;

      if (winnerUser) {
        const nextEv = db.prepare(`
          SELECT date, title FROM events 
          WHERE date > ? AND is_archived = 0 
          ORDER BY date ASC 
          LIMIT 1
        `).get(event.date) as any;

        raffleWinner = {
          ...winnerUser,
          next_event_date: nextEv ? nextEv.date : null,
          next_event_title: nextEv ? nextEv.title : null
        };
      }
    }

    return {
      ...event,
      location: event.location || 'Хоста, СНТ Рассвет, ул.Центральная, д.8А',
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
eventsRouter.get('/:id', (req, res) => {
  const eventId = Number(req.params.id);
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;

  if (!event) {
    return res.status(404).json({ error: 'Пикник не найден' });
  }

  const attendees = db.prepare(`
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
