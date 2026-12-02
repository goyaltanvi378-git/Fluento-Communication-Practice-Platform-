import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'path';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import sanitize from './middleware/sanitize.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { UPLOAD_ROOT } from './services/storageService.js';
import { aiMode } from './services/analysisService.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import practiceRoutes from './routes/practiceRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import debateRoutes from './routes/debateRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import { dashboardRoutes, friendRoutes, leaderboardRoutes, notificationRoutes, topicRoutes } from './routes/simpleRoutes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin: (origin, cb) => (!origin || env.clientUrls.includes(origin) ? cb(null, true) : cb(new Error('Not allowed by CORS'))),
    credentials: true,
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(sanitize);

  // Only profile pictures are public. Audio is NEVER served statically (see /api/practice/:id/audio).
  app.use('/uploads/avatars', express.static(path.join(UPLOAD_ROOT, 'avatars'), { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => res.json({
    success: true,
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    ai: aiMode(),
    time: new Date().toISOString(),
  }));

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/practice', practiceRoutes);
  app.use('/api/topics', topicRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/debates', debateRoutes);
  app.use('/api/interviews', interviewRoutes);
  app.use('/api/friends', friendRoutes);
  app.use('/api/leaderboard', leaderboardRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
