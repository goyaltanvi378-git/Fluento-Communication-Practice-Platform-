import { Router } from 'express';
import * as c from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { changePasswordSchema, forgotSchema, googleSchema, loginSchema, registerSchema, resetSchema, verifySchema } from '../validators/schemas.js';

const r = Router();
r.post('/register', authLimiter, validate(registerSchema), c.register);
r.post('/login', authLimiter, validate(loginSchema), c.login);
r.post('/logout', protect, c.logout);
r.get('/me', protect, c.me);
r.post('/forgot-password', authLimiter, validate(forgotSchema), c.forgotPassword);
r.post('/reset-password', authLimiter, validate(resetSchema), c.resetPassword);
r.post('/verify-email', authLimiter, validate(verifySchema), c.verifyEmail);
r.post('/resend-verification', protect, authLimiter, c.resendVerification);
r.patch('/password', protect, authLimiter, validate(changePasswordSchema), c.changePassword);
r.post('/google', authLimiter, validate(googleSchema), c.googleLogin);
export default r;
