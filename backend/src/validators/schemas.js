import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(120);
const password = z.string().min(8, 'Password must be at least 8 characters').max(100)
  .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/\d/, 'Password must contain a number');
const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_.]{3,20}$/, 'Username: 3-20 letters, numbers, dots or underscores');
const level = z.enum(['Beginner', 'Intermediate', 'Advanced']);

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email,
  password,
  username: username.optional(),
  ref: z.string().trim().max(30).optional(),
});
export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required').max(100) });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password });
export const verifySchema = z.object({ token: z.string().min(20).max(200) });
export const googleSchema = z.object({ idToken: z.string().min(20) });
export const changePasswordSchema = z.object({ currentPassword: z.string().max(100).optional(), newPassword: password });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  username: username.optional(),
  bio: z.string().trim().max(160).optional(),
  level: level.optional(),
  email: email.optional(),
}).strict();

export const settingsSchema = z.object({
  notifications: z.object({ reminder: z.boolean(), friends: z.boolean(), rooms: z.boolean(), weekly: z.boolean() }).partial().optional(),
  sound: z.object({ effects: z.boolean(), volume: z.number().min(0).max(100) }).partial().optional(),
  language: z.object({ ui: z.string().max(30), native: z.string().max(30), accent: z.string().max(30) }).partial().optional(),
}).strict();

export const idParam = z.object({ id: objectId });
export const userIdParam = z.object({ userId: objectId });
export const codeParam = z.object({ code: z.string().trim().toUpperCase().min(4).max(12).regex(/^[A-Z0-9]+$/) });

export const topicQuery = z.object({ category: z.string().trim().max(40).optional(), kind: z.enum(['speaking', 'debate']).optional() });

export const practiceUploadBody = z.object({
  topic: z.string().trim().min(3, 'Topic is required').max(300),
  category: z.string().trim().max(40).optional(),
  durationSeconds: z.coerce.number().min(1, 'Recording is too short').max(600),
});
export const practiceAnalyzeBody = z.object({ sessionId: objectId });
export const historyQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) });

export const createRoomSchema = z.object({
  name: z.string().trim().min(3, 'Room name must be at least 3 characters').max(60),
  topic: z.string().trim().min(3).max(300),
  type: z.enum(['public', 'private']).default('public'),
  maxParticipants: z.coerce.number().int().min(2).max(8).default(6),
});
export const joinRoomSchema = z.object({ code: z.string().trim().toUpperCase().min(4).max(12) });
export const inviteSchema = z.object({ friendIds: z.array(objectId).min(1).max(10) });

export const createDebateSchema = z.object({
  topic: z.string().trim().min(5).max(300),
  category: z.string().trim().max(40).optional(),
  side: z.enum(['for', 'against']),
});
export const joinDebateSchema = z.object({ side: z.enum(['for', 'against']).optional() });
export const argumentSchema = z.object({ text: z.string().trim().min(5, 'Argument is too short').max(4000), durationSeconds: z.coerce.number().min(0).max(900).default(0) });

export const interviewQuestionsSchema = z.object({
  type: z.enum(['hr', 'technical', 'general', 'intro']),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  count: z.coerce.number().int().min(1).max(8).default(4),
});
export const interviewStartSchema = z.object({
  type: z.enum(['hr', 'technical', 'general', 'intro']),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  questions: z.array(z.string().trim().min(5).max(400)).min(1).max(8),
  questionSource: z.enum(['ai', 'bank']).default('bank'),
});
export const interviewAnswerSchema = z.object({
  questionIndex: z.coerce.number().int().min(0).max(7),
  text: z.string().trim().max(4000).optional().default(''),
  durationSeconds: z.coerce.number().min(0).max(600).default(0),
});

export const friendSearchQuery = z.object({ q: z.string().trim().min(2, 'Type at least 2 characters').max(30) });
export const friendRequestSchema = z.object({ userId: objectId.optional(), username: username.optional() }).refine((v) => v.userId || v.username, 'userId or username is required');
export const leaderboardQuery = z.object({ scope: z.enum(['global', 'weekly', 'friends']).default('global'), limit: z.coerce.number().int().min(1).max(100).default(50) });
export const rangeQuery = z.object({ range: z.enum(['weekly', 'monthly']).default('weekly') });
