import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { initDatabase, db } from './db/database.js';
import { seedEventsOnly } from './db/seed.js';
import { authRouter } from './routes/auth.js';
import { onboardingRouter } from './routes/onboarding.js';
import { eventsRouter } from './routes/events.js';
import { bookingsRouter } from './routes/bookings.js';
import { networkingRouter } from './routes/networking.js';
import { profileRouter } from './routes/profile.js';
import { adminRouter } from './routes/admin.js';
import { initTelegramBot } from './services/botService.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4100;

// Initialize Database & upload folders
initDatabase();

// Auto-seed only default upcoming picnic dates if empty
const eventsCount = db.prepare('SELECT count(*) as count FROM events WHERE is_archived = 0').get() as any;
if (!eventsCount || eventsCount.count === 0) {
  console.log('Database has no picnic dates, initializing 4 upcoming dates...');
  seedEventsOnly();
}

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Serve Uploaded Receipts Statically
const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    project: 'picnics-sochi-production',
    timestamp: new Date().toISOString()
  });
});

// Mount Routes
app.use('/api/auth', authRouter);
app.use('/api/onboarding', onboardingRouter);
app.use('/api/events', eventsRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/networking', networkingRouter);
app.use('/api/profile', profileRouter);
app.use('/api/admin', adminRouter);

// Serve Frontend dist if built
const frontendDist = path.resolve(process.cwd(), '../frontend/dist');
const localDist = path.resolve(process.cwd(), 'frontend/dist');
const distPath = fs.existsSync(frontendDist) ? frontendDist : fs.existsSync(localDist) ? localDist : null;

if (distPath) {
  console.log(`Serving static frontend build from: ${distPath}`);
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Start Server and Telegram Bot
app.listen(PORT, async () => {
  console.log(`=================================================`);
  console.log(`🚀 Sochi Picnics Production Backend running on port ${PORT}`);
  console.log(`🌐 API Endpoint: http://localhost:${PORT}/api/health`);
  console.log(`=================================================`);

  // Start Bot in background
  initTelegramBot().catch(err => {
    console.error('Bot startup error:', err);
  });
});
