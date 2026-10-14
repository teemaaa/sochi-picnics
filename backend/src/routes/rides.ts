import { Router } from 'express';
import { db } from '../db/database.js';

export const ridesRouter = Router();

// Get rides for an event
ridesRouter.get('/', (req, res) => {
  try {
    const { eventId } = req.query;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId is required' });
    }

    const currentUserId = req.headers['x-user-id'] || 1;

    const rides = db.prepare(`
      SELECT r.*, u.full_name as driver_name, u.avatar_url as driver_avatar,
             u.username as driver_username, u.niche as driver_niche
      FROM event_rides r
      JOIN users u ON u.id = r.driver_user_id
      WHERE r.event_id = ?
      ORDER BY r.id DESC
    `).all(eventId) as any[];

    // Fetch passengers for each ride
    const formattedRides = rides.map(ride => {
      const passengers = db.prepare(`
        SELECT u.id, u.full_name, u.avatar_url, u.username
        FROM event_ride_passengers rp
        JOIN users u ON u.id = rp.passenger_user_id
        WHERE rp.ride_id = ?
      `).all(ride.id);

      const isPassenger = passengers.some((p: any) => p.id === Number(currentUserId));
      const isDriver = ride.driver_user_id === Number(currentUserId);

      return {
        ...ride,
        passengers,
        is_passenger: isPassenger,
        is_driver: isDriver,
      };
    });

    return res.json(formattedRides);
  } catch (error: any) {
    console.error('Fetch rides error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch rides' });
  }
});

// Offer a ride ("Я на машине")
ridesRouter.post('/', (req, res) => {
  try {
    const driverUserId = req.headers['x-user-id'] || req.body.userId;
    const { eventId, departurePlace, departureTime, seatsTotal, comment } = req.body;

    if (!eventId || !departurePlace || !departureTime || !seatsTotal) {
      return res.status(400).json({ error: 'Missing required ride parameters' });
    }

    const insert = db.prepare(`
      INSERT INTO event_rides (
        event_id, driver_user_id, departure_place, departure_time,
        seats_total, seats_available, comment
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventId,
      driverUserId,
      departurePlace,
      departureTime,
      seatsTotal,
      seatsTotal,
      comment || ''
    );

    // Also update user's profile with car details
    db.prepare(`
      UPDATE users SET has_car = 1, car_district = ?, car_capacity = ?
      WHERE id = ?
    `).run(departurePlace, seatsTotal, driverUserId);

    return res.json({
      success: true,
      rideId: insert.lastInsertRowid,
      message: 'Маршрут успешно создан! Другие участники смогут присоединиться.'
    });
  } catch (error: any) {
    console.error('Create ride error:', error);
    return res.status(500).json({ error: error.message || 'Failed to create ride' });
  }
});

// Join a ride as passenger ("Поехать вместе")
ridesRouter.post('/:id/join', (req, res) => {
  try {
    const rideId = req.params.id;
    const passengerUserId = req.headers['x-user-id'] || req.body.userId;

    const ride = db.prepare('SELECT * FROM event_rides WHERE id = ?').get(rideId) as any;
    if (!ride) {
      return res.status(404).json({ error: 'Ride not found' });
    }

    if (ride.driver_user_id === Number(passengerUserId)) {
      return res.status(400).json({ error: 'You are the driver of this ride' });
    }

    if (ride.seats_available <= 0) {
      return res.status(400).json({ error: 'No seats left in this car' });
    }

    // Check if already joined
    const existing = db.prepare(`
      SELECT * FROM event_ride_passengers 
      WHERE ride_id = ? AND passenger_user_id = ?
    `).get(rideId, passengerUserId);

    if (existing) {
      return res.status(400).json({ error: 'You have already joined this ride' });
    }

    db.transaction(() => {
      db.prepare(`
        INSERT INTO event_ride_passengers (ride_id, passenger_user_id)
        VALUES (?, ?)
      `).run(rideId, passengerUserId);

      db.prepare(`
        UPDATE event_rides SET seats_available = seats_available - 1
        WHERE id = ?
      `).run(rideId);
    })();

    const driver = db.prepare('SELECT telegram_id, username, full_name FROM users WHERE id = ?').get(ride.driver_user_id) as any;
    const passenger = db.prepare('SELECT telegram_id, username, full_name FROM users WHERE id = ?').get(passengerUserId) as any;
    const event = db.prepare('SELECT title FROM events WHERE id = ?').get(ride.event_id) as any;

    if (driver && driver.telegram_id && passenger) {
      import('../services/botService.js').then(({ sendRideNotification }) => {
        sendRideNotification(
          driver.telegram_id,
          event?.title || 'Банный пикник',
          passenger.full_name,
          passenger.username,
          ride.seats_available - 1
        );
      });
    }

    return res.json({
      success: true,
      message: 'Вы успешно записались в экипаж!',
      driver: {
        fullName: driver.full_name,
        username: driver.username,
        tgLink: driver.username ? `https://t.me/${driver.username}` : null
      }
    });
  } catch (error: any) {
    console.error('Join ride error:', error);
    return res.status(500).json({ error: error.message || 'Failed to join ride' });
  }
});
