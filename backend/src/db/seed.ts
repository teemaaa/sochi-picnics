import { db, initDatabase } from './database.js';

export function seedData() {
  initDatabase();

  console.log('🌱 Seeding Sochi Picnics database...');

  // Clear existing demo tables (safe for MVP DB)
  db.exec(`
    DELETE FROM saved_contacts;
    DELETE FROM networking_matches;
    DELETE FROM pnc_transactions;
    DELETE FROM event_ride_passengers;
    DELETE FROM event_rides;
    DELETE FROM bookings;
    DELETE FROM events;
    DELETE FROM shop_orders;
    DELETE FROM shop_items;
    DELETE FROM users;
  `);

  // Insert Users
  const insertUser = db.prepare(`
    INSERT INTO users (
      telegram_id, username, full_name, avatar_url, city, niche,
      requests, offers, political_views, food_preferences, bath_preferences,
      has_car, car_district, car_capacity, pnc_balance, xp, level,
      is_vip, attendance_streak, onboarding_completed, role
    ) VALUES (
      @telegram_id, @username, @full_name, @avatar_url, @city, @niche,
      @requests, @offers, @political_views, @food_preferences, @bath_preferences,
      @has_car, @car_district, @car_capacity, @pnc_balance, @xp, @level,
      @is_vip, @attendance_streak, @onboarding_completed, @role
    )
  `);

  // 1. Main Admin / Demo User (Алексей П.)
  const user1 = insertUser.run({
    telegram_id: '100001',
    username: 'alexey_it',
    full_name: 'Алексей П.',
    avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    city: 'Сочи',
    niche: 'IT-стартапы',
    requests: 'Ищу инвестиции, обмен опытом, сильных партнеров',
    offers: 'Технический аудит, MVP за 2 недели, масштабирование',
    political_views: 'Созидание, предпринимательская свобода',
    food_preferences: JSON.stringify(['Ем всё', 'Шашлык из баранины', 'Травяной горный чай']),
    bath_preferences: 'Люблю жесткий пар с пихтовыми вениками',
    has_car: 1,
    car_district: 'Центр Сочи',
    car_capacity: 3,
    pnc_balance: 1200,
    xp: 320,
    level: 'Амбассадор',
    is_vip: 1,
    attendance_streak: 3,
    onboarding_completed: 1,
    role: 'admin',
  });

  const userId1 = user1.lastInsertRowid;

  // 2. Елена В. (Маркетинг ПР)
  const user2 = insertUser.run({
    telegram_id: '100002',
    username: 'elena_pr',
    full_name: 'Елена В.',
    avatar_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
    city: 'Сочи',
    niche: 'Маркетинг ПР',
    requests: 'Ищу сильных партнеров в IT и e-commerce',
    offers: 'PR-стратегии, медиа-охваты, работа с блогерами и СМИ',
    political_views: 'Экологичность, гармония, открытость новому',
    food_preferences: JSON.stringify(['Не ем свинину', 'Форель на углях', 'Свежие овощи']),
    bath_preferences: 'Мягкое парение и подогреваемый чан с травами',
    has_car: 0,
    car_district: 'Центр Сочи',
    car_capacity: 0,
    pnc_balance: 850,
    xp: 410,
    level: 'Амбассадор',
    is_vip: 1,
    attendance_streak: 4,
    onboarding_completed: 1,
    role: 'user',
  });
  const userId2 = user2.lastInsertRowid;

  // 3. Платон К. (IT & Финтех)
  const user3 = insertUser.run({
    telegram_id: '100003',
    username: 'platon_fintech',
    full_name: 'Платон К.',
    avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    city: 'Адлер',
    niche: 'IT & Финтех',
    requests: 'Интересны pre-seed раунды и web3 инфраструктура',
    offers: 'Финтех архитектура, платежные шлюзы, блокчейн',
    political_views: 'Технооптимизм, децентрализация',
    food_preferences: JSON.stringify(['Халяль', 'Овощи на гриле']),
    bath_preferences: 'Только чан и душевное общение',
    has_car: 1,
    car_district: 'Адлер',
    car_capacity: 2,
    pnc_balance: 600,
    xp: 190,
    level: 'Резидент',
    is_vip: 0,
    attendance_streak: 2,
    onboarding_completed: 1,
    role: 'user',
  });
  const userId3 = user3.lastInsertRowid;

  // 4. Михаил С. (Недвижимость)
  const user4 = insertUser.run({
    telegram_id: '100004',
    username: 'mikhail_realty',
    full_name: 'Михаил С.',
    avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    city: 'Красная Поляна',
    niche: 'Недвижимость',
    requests: 'Инвесторы в премиальные виллы и шале Красной Поляны',
    offers: 'Эксклюзивные закрытые лоты, девелоперские разрешения',
    political_views: 'Традиционные ценности, надежность',
    food_preferences: JSON.stringify(['Ем всё', 'Стейки рибай']),
    bath_preferences: 'Жесткое парение с контрастным ледяным купелем',
    has_car: 1,
    car_district: 'Красная Поляна',
    car_capacity: 3,
    pnc_balance: 1400,
    xp: 480,
    level: 'Амбассадор',
    is_vip: 1,
    attendance_streak: 5,
    onboarding_completed: 1,
    role: 'user',
  });

  // 5. Дарья М. (E-Commerce)
  const user5 = insertUser.run({
    telegram_id: '100005',
    username: 'daria_ecom',
    full_name: 'Дарья М.',
    avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    city: 'Сириус',
    niche: 'E-commerce & Селлеры',
    requests: 'Упаковка франшиз, привлечение инвестиций в склад',
    offers: 'Опыт оборота 100M+ на маркетплейсах, прямые фабрики Китая',
    political_views: 'Лидерство, развитие женского предпринимательства',
    food_preferences: JSON.stringify(['Вегетарианка', 'Без лактозы']),
    bath_preferences: 'Ароматерапия, цитрусовые припарки',
    has_car: 0,
    car_district: 'Сириус',
    car_capacity: 0,
    pnc_balance: 700,
    xp: 220,
    level: 'Резидент',
    is_vip: 0,
    attendance_streak: 1,
    onboarding_completed: 1,
    role: 'user',
  });

  // Insert Events
  const insertEvent = db.prepare(`
    INSERT INTO events (
      title, category, category_name, date_time, location, description,
      speaker, image_url, badge, features,
      std_price_rub, std_price_pnc, std_seats_total, std_seats_taken,
      vip_price_rub, vip_price_pnc, vip_seats_total, vip_seats_taken,
      is_active
    ) VALUES (
      @title, @category, @category_name, @date_time, @location, @description,
      @speaker, @image_url, @badge, @features,
      @std_price_rub, @std_price_pnc, @std_seats_total, @std_seats_taken,
      @vip_price_rub, @vip_price_pnc, @vip_seats_total, @vip_seats_taken,
      @is_active
    )
  `);

  // Event 1: Люксовый банный пикник (ЧТ) — EXACT MATCH TO SCREENSHOTS!
  const event1 = insertEvent.run({
    title: 'Люксовый банный пикник (ЧТ)',
    category: 'bath',
    category_name: 'Банные пикники',
    date_time: '23 МАР | 18:00',
    location: 'Сочи, Красная Поляна',
    description: 'Камерный клубный выезд в видовую горную баню. 5 часов глубокого парения с пармейстерами, теплый чан с видом на хребет Аибга, закрытый нетворкинг и ужин от бренд-шефа.',
    speaker: 'Алексей П.',
    image_url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=80',
    badge: 'ОСТАЛОСЬ: 3 ИЗ 12 МЕСТ',
    features: JSON.stringify([
      '5 часов парения с пармейстером',
      'Вечерний авторский ужин',
      'ПРОГРАММА ВЫЕЗДА И ЛОГИСТИКА',
      'Спикер: АЛЕКСЕЙ П.'
    ]),
    std_price_rub: 7500,
    std_price_pnc: 7500,
    std_seats_total: 8,
    std_seats_taken: 6, // 2 standard left
    vip_price_rub: 15000,
    vip_price_pnc: 15000,
    vip_seats_total: 4,
    vip_seats_taken: 3, // 1 vip left (Total left: 3 out of 12!)
    is_active: 1
  });
  const eventId1 = event1.lastInsertRowid;

  // Event 2: Бизнес-завтрак: Инвестиции и AI
  insertEvent.run({
    title: 'Бизнес-завтрак: Инвестиции и AI',
    category: 'breakfast',
    category_name: 'Бизнес-завтраки',
    date_time: '27 МАР | 10:00',
    location: 'Сочи, Морпорт (Ресторан D.O.M)',
    description: 'Разбор трендов применения нейросетей в бизнесе, привлечение частных синдикатов и инвестиций в 2026 году.',
    speaker: 'Платон К.',
    image_url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80',
    badge: 'СВОБОДНО 5 МЕСТ',
    features: JSON.stringify([
      'Завтрак a la carte',
      'Разбор кейсов резидентов',
      'Питч-сессия стартапов',
      'Спикер: Платон К.'
    ]),
    std_price_rub: 3500,
    std_price_pnc: 3500,
    std_seats_total: 15,
    std_seats_taken: 10,
    vip_price_rub: 7000,
    vip_price_pnc: 7000,
    vip_seats_total: 5,
    vip_seats_taken: 3,
    is_active: 1
  });

  // Event 3: Горный выезд на закат
  insertEvent.run({
    title: 'Горный выезд на закат (Хребет Аибга)',
    category: 'mountain',
    category_name: 'Горные выезды',
    date_time: '30 МАР | 15:00',
    location: 'Роза Хутор, 2320м',
    description: 'Подъем на пик, чайная церемония в облаках, панорамная фотосессия и стратегическая сессия в неформальной обстановке.',
    speaker: 'Елена В.',
    image_url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80',
    badge: 'СВОБОДНО 4 МЕСТА',
    features: JSON.stringify([
      'Трансфер на джипах',
      'Чайная церемония',
      'Фото/видео контент для резидентов'
    ]),
    std_price_rub: 6000,
    std_price_pnc: 6000,
    std_seats_total: 10,
    std_seats_taken: 6,
    vip_price_rub: 12000,
    vip_price_pnc: 12000,
    vip_seats_total: 4,
    vip_seats_taken: 2,
    is_active: 1
  });

  // Event 4: VIP Закрытый ужин резидентов
  insertEvent.run({
    title: 'VIP Закрытый ужин клуба',
    category: 'vip',
    category_name: 'VIP-встречи',
    date_time: '05 АПР | 19:30',
    location: 'Красная Поляна, Шале Brunello',
    description: 'Только для резидентов статуса VIP и Амбассадор. 12 персон, обсуждение крупных совместных проектов и партнерств.',
    speaker: 'Михаил С.',
    image_url: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=1000&q=80',
    badge: 'ТОЛЬКО VIP',
    features: JSON.stringify([
      'Дегустационный сет от шефа',
      'Сигарная и винная комната',
      'Закрытый протокол конфиденциальности'
    ]),
    std_price_rub: 20000,
    std_price_pnc: 20000,
    std_seats_total: 6,
    std_seats_taken: 4,
    vip_price_rub: 35000,
    vip_price_pnc: 35000,
    vip_seats_total: 6,
    vip_seats_taken: 5,
    is_active: 1
  });

  // Bookings for Event 1 (demonstrating paid status for residents)
  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      event_id, user_id, ticket_type, quantity, amount_paid_rub, pnc_used,
      payment_status, payment_method, attended
    ) VALUES (
      @event_id, @user_id, @ticket_type, @quantity, @amount_paid_rub, @pnc_used,
      @payment_status, @payment_method, @attended
    )
  `);

  insertBooking.run({
    event_id: eventId1,
    user_id: userId1,
    ticket_type: 'vip',
    quantity: 1,
    amount_paid_rub: 15000,
    pnc_used: 0,
    payment_status: 'paid',
    payment_method: 'card',
    attended: 1
  });

  insertBooking.run({
    event_id: eventId1,
    user_id: userId2,
    ticket_type: 'standard',
    quantity: 1,
    amount_paid_rub: 7500,
    pnc_used: 500,
    payment_status: 'paid',
    payment_method: 'card',
    attended: 0
  });

  insertBooking.run({
    event_id: eventId1,
    user_id: userId3,
    ticket_type: 'standard',
    quantity: 1,
    amount_paid_rub: 7500,
    pnc_used: 0,
    payment_status: 'paid',
    payment_method: 'card',
    attended: 0
  });

  // Event Rides (Carpooling for Event 1)
  const insertRide = db.prepare(`
    INSERT INTO event_rides (
      event_id, driver_user_id, departure_place, departure_time,
      seats_total, seats_available, comment
    ) VALUES (
      @event_id, @driver_user_id, @departure_place, @departure_time,
      @seats_total, @seats_available, @comment
    )
  `);

  const ride1 = insertRide.run({
    event_id: eventId1,
    driver_user_id: userId1,
    departure_place: 'Центр Сочи (Морпорт)',
    departure_time: '17:00',
    seats_total: 3,
    seats_available: 2,
    comment: 'Еду на просторном авто, могу забрать от Ривьеры или Плазы. Возьму двоих!'
  });

  const ride2 = insertRide.run({
    event_id: eventId1,
    driver_user_id: userId3,
    departure_place: 'Адлер (Ж/Д вокзал / Сириус)',
    departure_time: '17:20',
    seats_total: 2,
    seats_available: 2,
    comment: 'Стартую из Адлера, комфортный салон, хорошая музыка 🎶'
  });

  // Add passenger Elena to ride 1
  db.prepare(`
    INSERT INTO event_ride_passengers (ride_id, passenger_user_id)
    VALUES (?, ?)
  `).run(ride1.lastInsertRowid, userId2);

  // PNC Transactions (Matching Screenshot 4)
  const insertPncTx = db.prepare(`
    INSERT INTO pnc_transactions (user_id, amount, reason, type)
    VALUES (?, ?, ?, ?)
  `);

  insertPncTx.run(userId1, 500, '+500 (Реферал)', 'referral');
  insertPncTx.run(userId1, 200, '+200 (Отзыв / Анкета)', 'review');
  insertPncTx.run(userId1, -100, '-100 (Мерч)', 'merch');
  insertPncTx.run(userId1, 600, '+600 (Стрик 3 посещения)', 'streak_bonus');

  // Networking matches
  db.prepare(`
    INSERT INTO networking_matches (requester_id, receiver_id, status)
    VALUES (?, ?, 'accepted')
  `).run(userId1, userId2);

  // 6. Admin User Oleg (@Olegkabakov)
  insertUser.run({
    telegram_id: '700001',
    username: 'Olegkabakov',
    full_name: 'Олег Кабаков',
    avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    city: 'Сочи',
    niche: 'Основатель / Управление клубом',
    requests: 'Масштабирование сообщества, партнерства с премиальными локациями',
    offers: 'Организация банных пикников, инвестиции, клубный нетворкинг',
    political_views: 'Лидерство, созидание, развитие',
    food_preferences: JSON.stringify(['Ем всё', 'Шашлык из баранины']),
    bath_preferences: 'Люблю жесткий пар с пихтовыми вениками',
    has_car: 1,
    car_district: 'Красная Поляна',
    car_capacity: 4,
    pnc_balance: 5000,
    xp: 850,
    level: 'Бог Дисциплины',
    is_vip: 1,
    attendance_streak: 8,
    onboarding_completed: 1,
    role: 'admin',
  });

  // 7. Admin User Backwood (@Backwood_Blunts)
  insertUser.run({
    telegram_id: '700002',
    username: 'Backwood_Blunts',
    full_name: 'Admin Backwood',
    avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    city: 'Красная Поляна',
    niche: 'Организатор / Координатор',
    requests: 'Качественные резиденты, синергия проектов',
    offers: 'Логистика, банные ритуалы, закрытые локации',
    political_views: 'Свобода, баланс и здоровье',
    food_preferences: JSON.stringify(['Халяль', 'Мясо на углях']),
    bath_preferences: 'Контрастный пар и чан',
    has_car: 1,
    car_district: 'Центр Сочи',
    car_capacity: 3,
    pnc_balance: 5000,
    xp: 900,
    level: 'Бог Дисциплины',
    is_vip: 1,
    attendance_streak: 10,
    onboarding_completed: 1,
    role: 'admin',
  });

  // Insert Shop Items
  const insertShopItem = db.prepare(`
    INSERT INTO shop_items (title, price_pnc, icon, category, description, is_available)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  insertShopItem.run(
    '🏷 Мерч-брелок клуба',
    100,
    '🏷',
    'merch',
    'Металлический клубный брелок-пропуск с лазерной гравировкой символики Сочи'
  );

  insertShopItem.run(
    '🧢 Фирменная кепка',
    5000,
    '🧢',
    'merch',
    'Премиальный черный хлопок с вышитым золотым логотипом «Пикники Сочи»'
  );

  insertShopItem.run(
    '☕ Термос клуба',
    4500,
    '☕',
    'merch',
    'Матовый черный термос с вакуумной изоляцией и индикатором температуры'
  );

  insertShopItem.run(
    '🎟 Бесплатный проход',
    15000,
    '🎟',
    'ticket',
    'Эксклюзивный билет на любой оффлайн-выезд или банный пикник клуба'
  );

  console.log('✅ Sochi Picnics database seeded successfully with Shop and Admins!');
}

// Execute if run directly
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seedData();
}
