"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
const database_js_1 = require("./db/database.js");
const seed_js_1 = require("./db/seed.js");
const auth_js_1 = require("./routes/auth.js");
const onboarding_js_1 = require("./routes/onboarding.js");
const events_js_1 = require("./routes/events.js");
const bookings_js_1 = require("./routes/bookings.js");
const networking_js_1 = require("./routes/networking.js");
const profile_js_1 = require("./routes/profile.js");
const admin_js_1 = require("./routes/admin.js");
const reviewsPhotos_js_1 = require("./routes/reviewsPhotos.js");
const folders_js_1 = require("./routes/folders.js");
const raffle_js_1 = require("./routes/raffle.js");
const partners_js_1 = require("./routes/partners.js");
const botService_js_1 = require("./services/botService.js");
const broadcastScheduler_js_1 = require("./services/broadcastScheduler.js");
const disciplineGameService_js_1 = require("./services/disciplineGameService.js");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 4100;
// Initialize Database & upload folders
(0, database_js_1.initDatabase)();
// Auto-seed only default upcoming picnic dates if empty
const eventsCount = database_js_1.db.prepare('SELECT count(*) as count FROM events WHERE is_archived = 0').get();
if (!eventsCount || eventsCount.count === 0) {
    console.log('Database has no picnic dates, initializing 4 upcoming dates...');
    (0, seed_js_1.seedEventsOnly)();
}
app.use((0, cors_1.default)());
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
// Serve Uploaded Files & Media Statically
const uploadsDir = path_1.default.resolve(process.cwd(), 'uploads');
if (!fs_1.default.existsSync(uploadsDir)) {
    fs_1.default.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express_1.default.static(uploadsDir));
const mediaDir = path_1.default.resolve(process.cwd(), 'media');
if (!fs_1.default.existsSync(mediaDir)) {
    fs_1.default.mkdirSync(mediaDir, { recursive: true });
}
app.use('/media', express_1.default.static(mediaDir));
// Health check
app.get('/api/health', (_req, res) => {
    res.json({
        status: 'ok',
        project: 'picnics-sochi-production',
        timestamp: new Date().toISOString()
    });
});
// Mount Routes
app.use('/api/auth', auth_js_1.authRouter);
app.use('/api/onboarding', onboarding_js_1.onboardingRouter);
app.use('/api/events', events_js_1.eventsRouter);
app.use('/api/bookings', bookings_js_1.bookingsRouter);
app.use('/api/networking', networking_js_1.networkingRouter);
app.use('/api/profile', profile_js_1.profileRouter);
app.use('/api/admin', admin_js_1.adminRouter);
app.use('/api', reviewsPhotos_js_1.reviewsPhotosRouter);
app.use('/api/folders', folders_js_1.foldersRouter);
app.use('/api/raffle', raffle_js_1.raffleRouter);
app.use('/api/partners', partners_js_1.partnersRouter);
app.use('/api/admin/partners', partners_js_1.partnersAdminRouter);
// Serve Frontend dist if built
const frontendDist = path_1.default.resolve(process.cwd(), '../frontend/dist');
const localDist = path_1.default.resolve(process.cwd(), 'frontend/dist');
const distPath = fs_1.default.existsSync(frontendDist) ? frontendDist : fs_1.default.existsSync(localDist) ? localDist : null;
if (distPath) {
    console.log(`Serving static frontend build from: ${distPath}`);
    app.use(express_1.default.static(distPath));
    app.get('*', (_req, res) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.sendFile(path_1.default.join(distPath, 'index.html'));
    });
}
// Start Server and Telegram Bot
app.listen(PORT, async () => {
    console.log(`=================================================`);
    console.log(`🚀 Sochi Picnics Production Backend running on port ${PORT}`);
    console.log(`🌐 API Endpoint: http://localhost:${PORT}/api/health`);
    console.log(`=================================================`);
    // Start Bot in background
    (0, botService_js_1.initTelegramBot)().catch(err => {
        console.error('Bot startup error:', err);
    });
    // Автопостинг рассылок (проверка заданий каждые 60 секунд)
    (0, broadcastScheduler_js_1.startBroadcastScheduler)();
    // Sync game status for all residents
    (0, disciplineGameService_js_1.syncAllResidentsDisciplineGameStatus)().catch(err => {
        console.error('Initial game status sync error:', err);
    });
});
