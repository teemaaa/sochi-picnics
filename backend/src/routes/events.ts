import { Router } from 'express';
import { db } from '../db/database.js';

export const eventsRouter = Router();

// Get list of events with category filter
eventsRouter.get('/', (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM events WHERE is_active = 1';
    const params: any[] = [];

    if (category && category !== 'all') {
      query += ' AND category = ?';
      params.push(category);
    }

    query += ' ORDER BY id ASC';

    const events = db.prepare(query).all(...params) as any[];

    const formatted = events.map(e => {
      const stdRemaining = Math.max(0, e.std_seats_total - e.std_seats_taken);
      const vipRemaining = Math.max(0, e.vip_seats_total - e.vip_seats_taken);
      const totalSeats = e.std_seats_total + e.vip_seats_total;
      const totalRemaining = stdRemaining + vipRemaining;

      return {
        ...e,
        features: JSON.parse(e.features || '[]'),
        std_seats_remaining: stdRemaining,
        vip_seats_remaining: vipRemaining,
        total_seats: totalSeats,
        total_remaining: totalRemaining,
        badge: e.badge || `ОСТАЛОСЬ: ${totalRemaining} ИЗ ${totalSeats} МЕСТ`
      };
    });

    return res.json(formatted);
  } catch (error: any) {
    console.error('Events list error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch events' });
  }
});

// Get single event details
eventsRouter.get('/:id', (req, res) => {
  try {
    const eventId = req.params.id;
    const currentUserId = req.headers['x-user-id'] || 1;

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const stdRemaining = Math.max(0, event.std_seats_total - event.std_seats_taken);
    const vipRemaining = Math.max(0, event.vip_seats_total - event.vip_seats_taken);
    const totalRemaining = stdRemaining + vipRemaining;

    // Check if current user has booked this event
    const userBooking = db.prepare(`
      SELECT * FROM bookings 
      WHERE event_id = ? AND user_id = ? AND payment_status = 'paid'
    `).get(eventId, currentUserId) as any;

    const isBooked = !!userBooking;

    // Get attendees for this event
    const attendees = db.prepare(`
      SELECT u.id, u.full_name, u.niche, u.avatar_url, u.food_preferences, u.has_car, u.car_district, b.ticket_type
      FROM bookings b
      JOIN users u ON u.id = b.user_id
      WHERE b.event_id = ? AND b.payment_status = 'paid'
    `).all(eventId) as any[];

    // Compute dietary summary for organizer
    const dietaryCounts: Record<string, number> = {};
    attendees.forEach(a => {
      try {
        const prefs = JSON.parse(a.food_preferences || '[]');
        if (Array.isArray(prefs)) {
          prefs.forEach(p => {
            dietaryCounts[p] = (dietaryCounts[p] || 0) + 1;
          });
        }
      } catch (e) {
        // ignore
      }
    });

    return res.json({
      ...event,
      features: JSON.parse(event.features || '[]'),
      std_seats_remaining: stdRemaining,
      vip_seats_remaining: vipRemaining,
      total_remaining: totalRemaining,
      is_booked: isBooked,
      user_booking: userBooking || null,
      attendees: attendees.map(a => ({
        id: a.id,
        full_name: a.full_name,
        niche: a.niche,
        avatar_url: a.avatar_url,
        ticket_type: a.ticket_type,
        has_car: !!a.has_car,
        car_district: a.car_district
      })),
      dietary_summary: dietaryCounts
    });
  } catch (error: any) {
    console.error('Event details error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch event details' });
  }
});
