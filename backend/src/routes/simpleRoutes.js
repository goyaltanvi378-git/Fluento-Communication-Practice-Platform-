import { Router } from 'express';
import * as friends from '../controllers/friendController.js';
import * as lb from '../controllers/leaderboardController.js';
import * as notif from '../controllers/notificationController.js';
import * as topics from '../controllers/topicController.js';
import * as dash from '../controllers/dashboardController.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { friendRequestSchema, friendSearchQuery, idParam, leaderboardQuery, topicQuery, userIdParam } from '../validators/schemas.js';
import { z } from 'zod';

export const friendRoutes = Router();
friendRoutes.use(protect);
friendRoutes.get('/', friends.list);
friendRoutes.get('/requests', friends.requests);
friendRoutes.get('/search', validate(friendSearchQuery, 'query'), friends.search);
friendRoutes.get('/invite-link', friends.inviteLink);
friendRoutes.post('/request', validate(friendRequestSchema), friends.sendRequest);
friendRoutes.post('/requests/:id/accept', validate(idParam, 'params'), friends.accept);
friendRoutes.post('/requests/:id/reject', validate(idParam, 'params'), friends.reject);
friendRoutes.delete('/requests/:id', validate(idParam, 'params'), friends.cancel);
friendRoutes.delete('/:userId', validate(userIdParam, 'params'), friends.remove);

export const leaderboardRoutes = Router();
leaderboardRoutes.get('/', protect, validate(leaderboardQuery, 'query'), lb.leaderboard);

export const notificationRoutes = Router();
notificationRoutes.use(protect);
notificationRoutes.get('/', notif.list);
notificationRoutes.post('/read-all', notif.markAllRead);
notificationRoutes.patch('/:id/read', validate(idParam, 'params'), notif.markRead);

export const topicRoutes = Router();
topicRoutes.get('/random', protect, validate(topicQuery, 'query'), topics.randomTopic);
topicRoutes.get('/', protect, validate(topicQuery, 'query'), topics.listTopics);
topicRoutes.post('/', protect, requireRole('admin'), validate(z.object({ kind: z.enum(['speaking', 'debate']), category: z.string().min(2).max(40), text: z.string().min(5).max(300) })), topics.createTopic);

export const dashboardRoutes = Router();
dashboardRoutes.use(protect);
dashboardRoutes.get('/', dash.summary);
dashboardRoutes.get('/progress', dash.progress);
