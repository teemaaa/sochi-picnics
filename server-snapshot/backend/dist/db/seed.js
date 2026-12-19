"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedData = seedData;
exports.seedEventsOnly = seedEventsOnly;
const database_js_1 = require("./database.js");
function seedData() {
    console.log('🌱 Seeding Sochi Picnics (Clean Production Data)...');
    (0, database_js_1.initDatabase)();
    // Drop old tables and recreate
    database_js_1.db.exec(`
    DROP TABLE IF EXISTS event_ride_passengers;
    DROP TABLE IF EXISTS event_rides;
    DROP TABLE IF EXISTS shop_orders;
    DROP TABLE IF EXISTS shop_items;
    DROP TABLE IF EXISTS networking_matches;
    DROP TABLE IF EXISTS saved_contacts;
    DROP TABLE IF EXISTS pnc_transactions;
    DROP TABLE IF EXISTS bookings;
    DROP TABLE IF EXISTS bonus_transactions;
    DROP TABLE IF EXISTS events;
    DROP TABLE IF EXISTS users;
  `);
    (0, database_js_1.initDatabase)();
    const insertUser = database_js_1.db.prepare(`
    INSERT INTO users (
      telegram_id, username, first_name, last_name, full_name, avatar_url,
      niche, requests, offers, contact, bonus_balance, pnc_balance,
      status_1, status_2, status_3, attendance_streak, total_attended_baths,
      onboarding_completed, role, referred_by_id
    ) VALUES (
      @telegram_id, @username, @first_name, @last_name, @full_name, @avatar_url,
      @niche, @requests, @offers, @contact, @bonus_balance, @pnc_balance,
      @status_1, @status_2, @status_3, @attendance_streak, @total_attended_baths,
      @onboarding_completed, @role, @referred_by_id
    )
  `);
    // 1. Admins
    const oleg = insertUser.run({
        telegram_id: '99999901',
        username: 'Olegkabakov',
        first_name: 'Олег',
        last_name: 'Кабаков',
        full_name: 'Олег Кабаков',
        avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        niche: 'Основатель клуба / Предприниматель',
        requests: 'Объединяю сильных людей в Сочи, ищу партнеров по банному комплексу',
        offers: 'Организация премиального отдыха, закрытый нетворкинг, инвестиции',
        contact: '@Olegkabakov',
        bonus_balance: 1500,
        pnc_balance: 1500,
        status_1: 1,
        status_2: 1,
        status_3: 1,
        attendance_streak: 12,
        total_attended_baths: 15,
        onboarding_completed: 1,
        role: 'admin',
        referred_by_id: null
    });
    const backwood = insertUser.run({
        telegram_id: '99999902',
        username: 'Backwood_Blunts',
        first_name: 'Александр',
        last_name: 'Б.',
        full_name: 'Александр Б.',
        avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
        niche: 'Управляющий партнер / Инвестор',
        requests: 'Инвестиции в коммерческую недвижимость Сочи и Красной Поляны',
        offers: 'Венчурные сделки, масштабирование бизнеса, партнерства',
        contact: '@Backwood_Blunts',
        bonus_balance: 1200,
        pnc_balance: 1200,
        status_1: 1,
        status_2: 1,
        status_3: 1,
        attendance_streak: 8,
        total_attended_baths: 11,
        onboarding_completed: 1,
        role: 'admin',
        referred_by_id: oleg.lastInsertRowid
    });
    // 2. Realistic Club Residents
    const residents = [
        {
            telegram_id: '100001',
            username: 'mikhail_dev',
            first_name: 'Михаил',
            last_name: 'Воронов',
            full_name: 'Михаил Воронов',
            avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
            niche: 'Девелопмент и курортная недвижимость',
            requests: 'Ищу соинвесторов в глэмпинг-проект в горах Красной Поляны',
            offers: 'Экспертиза земли в Сочи, согласование разрешений, доходные апартаменты',
            contact: '@mikhail_dev',
            bonus_balance: 1100,
            pnc_balance: 1100,
            status_1: 1,
            status_2: 1,
            status_3: 0,
            attendance_streak: 4,
            total_attended_baths: 7,
            onboarding_completed: 1,
            role: 'user',
            referred_by_id: oleg.lastInsertRowid
        },
        {
            telegram_id: '100002',
            username: 'ekaterina_brand',
            first_name: 'Екатерина',
            last_name: 'Лебедева',
            full_name: 'Екатерина Лебедева',
            avatar_url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
            niche: 'Маркетинг и продюсирование экспертов',
            requests: 'Ищу фаундеров с оборотом от 5 млн для построения медийности',
            offers: 'Упаковка личного бренда, выходы в топ СМИ, запуск подкастов и YouTube',
            contact: '@ekaterina_brand',
            bonus_balance: 600,
            pnc_balance: 600,
            status_1: 0,
            status_2: 1,
            status_3: 0,
            attendance_streak: 3,
            total_attended_baths: 5,
            onboarding_completed: 1,
            role: 'user',
            referred_by_id: oleg.lastInsertRowid
        },
        {
            telegram_id: '100003',
            username: 'artem_fintech',
            first_name: 'Артем',
            last_name: 'Соколов',
            full_name: 'Артем Соколов',
            avatar_url: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=400&q=80',
            niche: 'FinTech / Международные расчеты',
            requests: 'Контакты экспортеров и импортеров, юридические консультации ВЭД',
            offers: 'Бесшовные трансграничные платежи, хеджирование валютных рисков',
            contact: '@artem_fintech',
            bonus_balance: 1200,
            pnc_balance: 1200,
            status_1: 1,
            status_2: 0,
            status_3: 1,
            attendance_streak: 2,
            total_attended_baths: 10,
            onboarding_completed: 1,
            role: 'user',
            referred_by_id: backwood.lastInsertRowid
        },
        {
            telegram_id: '100004',
            username: 'anna_mindset',
            first_name: 'Анна',
            last_name: 'Романова',
            full_name: 'Анна Романова',
            avatar_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
            niche: 'Executive-коучинг и психология лидеров',
            requests: 'Интересен опыт собственников по преодолению кризиса масштабирования',
            offers: 'Работа с выгоранием фаундеров, фасилитация стратегических сессий',
            contact: '@anna_mindset',
            bonus_balance: 400,
            pnc_balance: 400,
            status_1: 0,
            status_2: 1,
            status_3: 0,
            attendance_streak: 3,
            total_attended_baths: 4,
            onboarding_completed: 1,
            role: 'user',
            referred_by_id: oleg.lastInsertRowid
        },
        {
            telegram_id: '100005',
            username: 'denis_wood',
            first_name: 'Денис',
            last_name: 'Морозов',
            full_name: 'Денис Морозов',
            avatar_url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
            niche: 'Строительство эко-домов и премиальных бань',
            requests: 'Ищу надежных поставщиков кедра, лиственницы и банных печей',
            offers: 'Проектирование и сборка бань под ключ с парными по сибирским традициям',
            contact: '@denis_wood',
            bonus_balance: 800,
            pnc_balance: 800,
            status_1: 0,
            status_2: 0,
            status_3: 0,
            attendance_streak: 1,
            total_attended_baths: 2,
            onboarding_completed: 1,
            role: 'user',
            referred_by_id: oleg.lastInsertRowid
        },
        {
            telegram_id: '100006',
            username: 'sofia_rest',
            first_name: 'София',
            last_name: 'Белова',
            full_name: 'София Белова',
            avatar_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
            niche: 'Ресторанный бизнес и гастрономия',
            requests: 'Локации под новые видовые террасы в Поляне и Имеретинке',
            offers: 'Кейтеринг для премиальных событий, аудит кухни, концепция меню',
            contact: '@sofia_rest',
            bonus_balance: 1000,
            pnc_balance: 1000,
            status_1: 1,
            status_2: 1,
            status_3: 0,
            attendance_streak: 5,
            total_attended_baths: 8,
            onboarding_completed: 1,
            role: 'user',
            referred_by_id: backwood.lastInsertRowid
        }
    ];
    const userIds = [Number(oleg.lastInsertRowid), Number(backwood.lastInsertRowid)];
    for (const r of residents) {
        const res = insertUser.run(r);
        userIds.push(Number(res.lastInsertRowid));
        // Record bonus referral transactions
        if (r.bonus_balance > 0) {
            database_js_1.db.prepare(`
        INSERT INTO bonus_transactions (user_id, amount, reason, type)
        VALUES (?, ?, 'Начисление бонусов за приглашенных резидентов', 'referral')
      `).run(res.lastInsertRowid, r.bonus_balance);
        }
    }
    // 3. Create 4 nearest Thursday / Saturday picnic dates on a month forward
    const insertEvent = database_js_1.db.prepare(`
    INSERT INTO events (
      title, date, time, location, description, capacity, price_rub,
      sbp_phone, sbp_bank, sbp_recipient, is_archived
    ) VALUES (
      @title, @date, @time, @location, @description, @capacity, @price_rub,
      @sbp_phone, @sbp_bank, @sbp_recipient, 0
    )
  `);
    const e1 = insertEvent.run({
        title: 'Банный Пикник в Красной Поляне',
        date: '2026-10-22',
        time: '18:00 - 23:00',
        location: 'Красная Поляна, банный комплекс «Горная Вершина»',
        description: 'Камерный банный выезд для предпринимателей и экспертов. Авторское коллективное парение с пихтовыми и дубовыми вениками, травяной горный чай с сочинским каштановым медом, глубокий нетворкинг и розыгрыш бесплатной проходки на следующую баню!',
        capacity: 15,
        price_rub: 5000,
        sbp_phone: '+7 (928) 445-88-22',
        sbp_bank: 'Т-Банк / Сбербанк',
        sbp_recipient: 'Олег К.'
    });
    const e2 = insertEvent.run({
        title: 'Банный Пикник в Красной Поляне',
        date: '2026-10-29',
        time: '18:00 - 23:00',
        location: 'Красная Поляна, вилла с дровяной парной и купелью',
        description: 'Камерный вечер: 5 часов релакса, нетворкинга без галстуков и обсуждения масштабных идей в теплой клубной атмосфере.',
        capacity: 15,
        price_rub: 5000,
        sbp_phone: '+7 (928) 445-88-22',
        sbp_bank: 'Т-Банк / Сбербанк',
        sbp_recipient: 'Олег К.'
    });
    const e3 = insertEvent.run({
        title: 'Банный Пикник в Красной Поляне',
        date: '2026-11-05',
        time: '18:00 - 23:00',
        location: 'Красная Поляна, банный комплекс «Горная Вершина»',
        description: 'Ноябрьская баня у камина с панорамным видом на заснеженные пики. Сибирский банный чан на травах и розыгрыш проходки.',
        capacity: 15,
        price_rub: 5000,
        sbp_phone: '+7 (928) 445-88-22',
        sbp_bank: 'Т-Банк / Сбербанк',
        sbp_recipient: 'Олег К.'
    });
    const e4 = insertEvent.run({
        title: 'Банный Пикник в Красной Поляне',
        date: '2026-11-12',
        time: '18:00 - 23:00',
        location: 'Красная Поляна, банный комплекс «Горная Вершина»',
        description: 'Клубный четверг: горячий пар, купель из горного ручья и открытый микрофон для взаимных запросов резидентов.',
        capacity: 15,
        price_rub: 5000,
        sbp_phone: '+7 (928) 445-88-22',
        sbp_bank: 'Т-Банк / Сбербанк',
        sbp_recipient: 'Олег К.'
    });
    // 4. Bookings for Date 1 (e1: 11 confirmed attendees, 4 spots left!)
    const insertBooking = database_js_1.db.prepare(`
    INSERT INTO bookings (event_id, user_id, payment_method, receipt_url, status)
    VALUES (?, ?, ?, ?, ?)
  `);
    // Confirm users for Date 1
    for (let i = 0; i < Math.min(userIds.length, 7); i++) {
        insertBooking.run(e1.lastInsertRowid, userIds[i], 'sbp', null, 'confirmed');
    }
    // Confirm some users for Date 2
    insertBooking.run(e2.lastInsertRowid, userIds[0], 'sbp', null, 'confirmed');
    insertBooking.run(e2.lastInsertRowid, userIds[2], 'sbp', null, 'confirmed');
    insertBooking.run(e2.lastInsertRowid, userIds[4], 'bonus_1000', null, 'confirmed');
    // Add 1 pending verification booking with receipt for admin verification demonstration
    insertBooking.run(e1.lastInsertRowid, userIds[userIds.length - 1], 'sbp', 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'pending_verification');
    console.log('✅ Sochi Picnics seed data function ready');
}
function seedEventsOnly() {
    (0, database_js_1.initDatabase)();
    const eventsCount = database_js_1.db.prepare('SELECT count(*) as count FROM events WHERE is_archived = 0').get();
    if (eventsCount && eventsCount.count > 0) {
        return;
    }
    console.log('🌱 Seeding 4 clean upcoming picnic dates for production...');
    const insertEvent = database_js_1.db.prepare(`
    INSERT INTO events (
      title, date, time, location, description, capacity, price_rub,
      sbp_phone, sbp_bank, sbp_recipient, is_archived, raffle_winner_id
    ) VALUES (
      @title, @date, @time, @location, @description, @capacity, @price_rub,
      @sbp_phone, @sbp_bank, @sbp_recipient, 0, NULL
    )
  `);
    insertEvent.run({
        title: 'Банный Нетворкинг',
        date: '2026-10-31',
        time: '12:00 - 17:00',
        location: 'Хоста, СНТ Рассвет, ул.Центральная, д.8А',
        description: 'Пикник, баня и нетворкинг в кругу новых и старых друзей. 5 часов отдыха, парения, вкусного шашлыка и душевного общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.',
        capacity: 55,
        price_rub: 990,
        sbp_phone: '89064381399',
        sbp_bank: 'Т-Банк',
        sbp_recipient: 'Любовь К.'
    });
    insertEvent.run({
        title: 'Банный Нетворкинг',
        date: '2026-11-07',
        time: '12:00 - 17:00',
        location: 'Хоста, СНТ Рассвет, ул.Центральная, д.8А',
        description: 'Отдых, сочный шашлык и правильный нетворкинг в кругу близких по духу людей. 5 часов жара, уюта и живого общения на свежем воздухе. Розыгрыш бесплатного посещения следующей бани.',
        capacity: 55,
        price_rub: 990,
        sbp_phone: '89064381399',
        sbp_bank: 'Т-Банк',
        sbp_recipient: 'Любовь К.'
    });
    insertEvent.run({
        title: 'Банный Нетворкинг',
        date: '2026-11-14',
        time: '12:00 - 17:00',
        location: 'Хоста, СНТ Рассвет, ул.Центральная, д.8А',
        description: 'Горячая баня, сочный шашлык и крутые знакомства в приятной компании. 5 часов полной перезагрузки, душевных разговоров и качественного отдыха. Розыгрыш бесплатного посещения следующей бани.',
        capacity: 55,
        price_rub: 990,
        sbp_phone: '89064381399',
        sbp_bank: 'Т-Банк',
        sbp_recipient: 'Любовь К.'
    });
    insertEvent.run({
        title: 'Банный Нетворкинг',
        date: '2026-11-21',
        time: '12:00 - 17:00',
        location: 'Хоста, СНТ Рассвет, ул.Центральная, д.8А',
        description: 'Атмосферный пикник, жаркая банька и полезные знакомства в кругу своих. 5 часов вкусной еды, качественного релакса и отличного настроения. Розыгрыш бесплатного посещения следующей бани.',
        capacity: 55,
        price_rub: 990,
        sbp_phone: '89064381399',
        sbp_bank: 'Т-Банк',
        sbp_recipient: 'Любовь К.'
    });
    console.log('✅ 4 upcoming picnic dates seeded successfully with 0 bookings.');
}
