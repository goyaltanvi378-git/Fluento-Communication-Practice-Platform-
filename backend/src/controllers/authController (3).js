import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { randomToken, sha256 } from '../utils/helpers.js';
import { env } from '../config/env.js';
import { signAccessToken } from '../services/tokenService.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/emailService.js';

const ROUNDS = env.isTest ? 4 : 12;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);
const devLinks = () => !env.isProd && !env.isTest && env.email.provider === 'console';

async function uniqueUsername(base) {
  const root = (base || 'learner').toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 14) || 'learner';
  let candidate = root.length >= 3 ? root : `${root}user`;
  for (let i = 0; i < 6; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    if (!(await User.exists({ username: candidate }))) return candidate;
    candidate = `${root}${Math.floor(100 + Math.random() * 9000)}`.slice(0, 20);
  }
  return `${root}${Date.now().toString().slice(-6)}`.slice(0, 20);
}

async function issueVerification(user) {
  const token = randomToken();
  user.verifyTokenHash = sha256(token);
  user.verifyTokenExpires = new Date(Date.now() + 24 * 3600 * 1000);
  await user.save();
  const mail = await sendVerificationEmail(user, token);
  return { mail, token };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, username } = req.body;
  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists', 'EMAIL_TAKEN');
  if (username && (await User.exists({ username }))) throw ApiError.conflict('That username is already taken', 'USERNAME_TAKEN');
  const user = await User.create({
    name,
    email,
    username: username || (await uniqueUsername(email.split('@')[0])),
    passwordHash: await bcrypt.hash(password, ROUNDS),
    passwordSet: true,
  });
  const { mail, token } = await issueVerification(user);
  const fresh = await User.findById(user._id).select('+tokenVersion');
  res.status(201).json({
    success: true,
    token: signAccessToken(fresh),
    user: user.toSafeJSON(),
    verificationEmailSent: mail.delivered,
    ...(devLinks() ? { dev: { verifyUrl: `${env.clientUrls[0]}/verify-email?token=${token}` } } : {}),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) {
    if (user && !user.passwordHash) throw ApiError.unauthorized('This account uses Google sign-in. Please continue with Google.', 'USE_GOOGLE');
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }
  res.json({ success: true, token: signAccessToken(user), user: user.toSafeJSON() });
});

export const logout = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ success: true, message: 'Logged out' });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toSafeJSON() });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  let dev;
  if (user) {
    const token = randomToken();
    user.resetTokenHash = sha256(token);
    user.resetTokenExpires = new Date(Date.now() + 3600 * 1000);
    await user.save();
    await sendPasswordResetEmail(user, token);
    if (devLinks()) dev = { resetUrl: `${env.clientUrls[0]}/reset-password?token=${token}` };
  }
  // Always the same response so attackers cannot discover which emails exist
  res.json({ success: true, message: 'If an account exists for that email, a reset link has been sent.', ...(dev ? { dev } : {}) });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetTokenHash: sha256(req.body.token), resetTokenExpires: { $gt: new Date() } }).select('+resetTokenHash +resetTokenExpires +tokenVersion');
  if (!user) throw ApiError.badRequest('This reset link is invalid or has expired', 'INVALID_RESET_TOKEN');
  user.passwordHash = await bcrypt.hash(req.body.password, ROUNDS);
  user.passwordSet = true;
  user.resetTokenHash = null;
  user.resetTokenExpires = null;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ success: true, message: 'Password updated. You can now log in.' });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({ verifyTokenHash: sha256(req.body.token), verifyTokenExpires: { $gt: new Date() } }).select('+verifyTokenHash +verifyTokenExpires');
  if (!user) throw ApiError.badRequest('This verification link is invalid or has expired', 'INVALID_VERIFY_TOKEN');
  user.emailVerified = true;
  user.verifyTokenHash = null;
  user.verifyTokenExpires = null;
  await user.save();
  res.json({ success: true, message: 'Email verified. Thank you!' });
});

export const resendVerification = asyncHandler(async (req, res) => {
  if (req.user.emailVerified) return res.json({ success: true, message: 'Your email is already verified.' });
  const { mail, token } = await issueVerification(req.user);
  return res.json({ success: true, message: mail.delivered ? 'Verification email sent.' : 'Email delivery is not configured on the server.', delivered: mail.delivered, ...(devLinks() ? { dev: { verifyUrl: `${env.clientUrls[0]}/verify-email?token=${token}` } } : {}) });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');
  if (user.passwordHash) {
    if (!req.body.currentPassword || !(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw ApiError.badRequest('Current password is incorrect', 'WRONG_PASSWORD');
  }
  user.passwordHash = await bcrypt.hash(req.body.newPassword, ROUNDS);
  user.passwordSet = true;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ success: true, message: 'Password changed', token: signAccessToken(user) });
});

let googleClient;
export const googleLogin = asyncHandler(async (req, res) => {
  if (!env.googleClientId) throw new ApiError(501, 'Google sign-in is not configured on this server (GOOGLE_CLIENT_ID missing).', 'GOOGLE_NOT_CONFIGURED');
  googleClient = googleClient || new OAuth2Client(env.googleClientId);
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: req.body.idToken, audience: env.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw ApiError.unauthorized('Google sign-in could not be verified', 'GOOGLE_INVALID');
  }
  if (!payload?.email || !payload.email_verified) throw ApiError.unauthorized('Your Google email is not verified', 'GOOGLE_UNVERIFIED');
  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] }).select('+tokenVersion');
  if (!user) {
    user = await User.create({ name: payload.name || email.split('@')[0], email, username: await uniqueUsername(email.split('@')[0]), googleId: payload.sub, emailVerified: true, profileImage: payload.picture || null });
  } else if (!user.googleId) {
    user.googleId = payload.sub;
    user.emailVerified = true;
    await user.save();
  }
  res.json({ success: true, token: signAccessToken(user), user: user.toSafeJSON() });
});
