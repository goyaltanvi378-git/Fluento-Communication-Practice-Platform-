import User from '../models/User.js';
import Achievement from '../models/Achievement.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { publicUser, randomToken, sha256 } from '../utils/helpers.js';
import { imageExt, looksLikeImage } from '../middleware/upload.js';
import { removeAvatar, saveAvatar } from '../services/storageService.js';
import { sendVerificationEmail } from '../services/emailService.js';

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+verifyTokenHash +verifyTokenExpires');
  const { name, username, bio, level, email } = req.body;
  if (username && username !== user.username) {
    if (await User.exists({ username, _id: { $ne: user._id } })) throw ApiError.conflict('That username is already taken', 'USERNAME_TAKEN');
    user.username = username;
  }
  if (email && email !== user.email) {
    if (await User.exists({ email, _id: { $ne: user._id } })) throw ApiError.conflict('That email is already in use', 'EMAIL_TAKEN');
    user.email = email;
    user.emailVerified = false;
    const token = randomToken();
    user.verifyTokenHash = sha256(token);
    user.verifyTokenExpires = new Date(Date.now() + 24 * 3600 * 1000);
    sendVerificationEmail(user, token).catch(() => {});
  }
  if (name !== undefined) user.name = name;
  if (bio !== undefined) user.bio = bio;
  if (level !== undefined) user.level = level;
  await user.save();
  res.json({ success: true, user: user.toSafeJSON() });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  for (const group of ['notifications', 'sound', 'language']) {
    if (req.body[group]) {
      for (const [k, v] of Object.entries(req.body[group])) user.set(`settings.${group}.${k}`, v);
    }
  }
  await user.save();
  res.json({ success: true, user: user.toSafeJSON() });
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please choose an image to upload', 'NO_FILE');
  if (!looksLikeImage(req.file.buffer)) throw ApiError.badRequest('The file is not a valid image', 'INVALID_IMAGE');
  const user = await User.findById(req.user._id);
  const old = user.profileImage;
  user.profileImage = await saveAvatar(req.file.buffer, imageExt(req.file.mimetype));
  await user.save();
  if (old) removeAvatar(old);
  res.json({ success: true, user: user.toSafeJSON() });
});

export const removeAvatarCtrl = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (user.profileImage) removeAvatar(user.profileImage);
  user.profileImage = null;
  await user.save();
  res.json({ success: true, user: user.toSafeJSON() });
});

export const getPublicProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('name username profileImage level xp streak bio totalSessions createdAt');
  if (!user) throw ApiError.notFound('User not found');
  const achievements = await Achievement.find({ user: user._id }).sort({ earnedAt: -1 }).lean();
  res.json({ success: true, user: { ...publicUser(user), bio: user.bio, totalSessions: user.totalSessions, joinedAt: user.createdAt }, achievements });
});
