-- Schema for Sochi Picnics TMA (PostgreSQL compatible)
CREATE SCHEMA IF NOT EXISTS picnics_mvp;
SET search_path TO picnics_mvp, public;

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    telegram_id VARCHAR(64) UNIQUE NOT NULL,
    username VARCHAR(64),
    full_name VARCHAR(128) NOT NULL,
    avatar_url TEXT,
    city VARCHAR(64) DEFAULT 'Сочи',
    niche VARCHAR(64),
    requests TEXT,
    offers TEXT,
    political_views VARCHAR(128),
    food_preferences TEXT,
    bath_preferences VARCHAR(128),
    has_car BOOLEAN DEFAULT FALSE,
    car_district VARCHAR(64),
    car_capacity INT DEFAULT 0,
    pnc_balance INT DEFAULT 500,
    xp INT DEFAULT 100,
    level VARCHAR(64) DEFAULT 'Резидент',
    is_vip BOOLEAN DEFAULT FALSE,
    attendance_streak INT DEFAULT 0,
    referred_by_id INT REFERENCES users(id) ON DELETE SET NULL,
    onboarding_completed BOOLEAN DEFAULT FALSE,
    role VARCHAR(32) DEFAULT 'user',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    title VARCHAR(128) NOT NULL,
    category VARCHAR(64) NOT NULL, -- bath, breakfast, mountain, vip
    category_name VARCHAR(64) NOT NULL,
    date_time VARCHAR(64) NOT NULL,
    location VARCHAR(128) NOT NULL,
    description TEXT,
    speaker VARCHAR(128),
    image_url TEXT,
    badge VARCHAR(64),
    features JSONB DEFAULT '[]'::jsonb,
    std_price_rub INT NOT NULL,
    std_price_pnc INT NOT NULL,
    std_seats_total INT NOT NULL,
    std_seats_taken INT DEFAULT 0,
    vip_price_rub INT NOT NULL,
    vip_price_pnc INT NOT NULL,
    vip_seats_total INT NOT NULL,
    vip_seats_taken INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ticket_type VARCHAR(32) NOT NULL, -- standard, vip
    quantity INT NOT NULL DEFAULT 1,
    amount_paid_rub INT NOT NULL,
    pnc_used INT DEFAULT 0,
    payment_status VARCHAR(32) DEFAULT 'paid', -- pending, paid, cancelled
    payment_method VARCHAR(32) DEFAULT 'card', -- card, prodamus, pnc, admin
    prodamus_order_id VARCHAR(128),
    attended BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_rides (
    id SERIAL PRIMARY KEY,
    event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    driver_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    departure_place VARCHAR(128) NOT NULL,
    departure_time VARCHAR(64) NOT NULL,
    seats_total INT NOT NULL,
    seats_available INT NOT NULL,
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_ride_passengers (
    id SERIAL PRIMARY KEY,
    ride_id INT NOT NULL REFERENCES event_rides(id) ON DELETE CASCADE,
    passenger_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(ride_id, passenger_user_id)
);

CREATE TABLE IF NOT EXISTS pnc_transactions (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount INT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    type VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS networking_matches (
    id SERIAL PRIMARY KEY,
    requester_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(32) DEFAULT 'pending', -- pending, accepted, declined
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(requester_id, receiver_id)
);

CREATE TABLE IF NOT EXISTS saved_contacts (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    contact_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, contact_user_id)
);

CREATE TABLE IF NOT EXISTS shop_items (
    id SERIAL PRIMARY KEY,
    title VARCHAR(128) NOT NULL,
    price_pnc INT NOT NULL,
    icon VARCHAR(32) NOT NULL,
    category VARCHAR(64) DEFAULT 'merch',
    description TEXT,
    image_url TEXT,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shop_orders (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id INT NOT NULL REFERENCES shop_items(id) ON DELETE CASCADE,
    price_pnc INT NOT NULL,
    status VARCHAR(32) DEFAULT 'completed',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
