import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest,
    message: { success: false, error: { code: 'RATE_LIMITED', message } },
  });

export const apiLimiter = make(15 * 60 * 1000, 600, 'Too many requests. Please slow down and try again shortly.');
export const authLimiter = make(15 * 60 * 1000, 30, 'Too many attempts. Please try again in a few minutes.');
export const aiLimiter = make(60 * 60 * 1000, 40, 'AI analysis limit reached for this hour. Please try again later.');
export const uploadLimiter = make(60 * 60 * 1000, 80, 'Upload limit reached. Please try again later.');
