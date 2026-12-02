import Friend from '../models/Friend.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { escapeRegex, publicUser } from '../utils/helpers.js';
import { isOnline } from '../utils/presence.js';
import { notify } from '../services/notificationService.js';
import { checkAchievements } from '../services/xpService.js';
import { env } from '../config/env.js';

const withOnline = (u) => ({ ...publicUser(u), bio: u.bio, online: isOnline(u._id) });

export const list = asyncHandler(async (req, res) => {
  const users = await User.find({ _id: { $in: req.user.friends } }).select('name username profileImage level xp streak bio');
  res.json({ success: true, friends: users.map(withOnline) });
});

export const requests = asyncHandler(async (req, res) => {
  const [incoming, outgoing] = await Promise.all([
    Friend.find({ receiver: req.user._id, status: 'pending' }).populate('sender', 'name username profileImage level xp streak').sort({ createdAt: -1 }),
    Friend.find({ sender: req.user._id, status: 'pending' }).populate('receiver', 'name username profileImage level xp streak').sort({ createdAt: -1 }),
  ]);
  res.json({
    success: true,
    incoming: incoming.filter((r) => r.sender).map((r) => ({ id: String(r._id), user: publicUser(r.sender), createdAt: r.createdAt })),
    outgoing: outgoing.filter((r) => r.receiver).map((r) => ({ id: String(r._id), user: publicUser(r.receiver), createdAt: r.createdAt })),
  });
});

export const search = asyncHandler(async (req, res) => {
  const re = new RegExp(escapeRegex(req.query.q), 'i');
  const users = await User.find({ _id: { $ne: req.user._id }, $or: [{ username: re }, { name: re }] }).select('name username profileImage level xp streak').limit(10);
  const ids = users.map((u) => u._id);
  const rels = await Friend.find({ $or: [{ sender: req.user._id, receiver: { $in: ids } }, { receiver: req.user._id, sender: { $in: ids } }], status: 'pending' });
  const friendSet = new Set(req.user.friends.map(String));
  res.json({
    success: true,
    users: users.map((u) => {
      let relation = 'none';
      if (friendSet.has(String(u._id))) relation = 'friend';
      else {
        const rel = rels.find((r) => String(r.sender) === String(u._id) || String(r.receiver) === String(u._id));
        if (rel) relation = String(rel.sender) === String(req.user._id) ? 'pending_sent' : 'pending_received';
      }
      return { ...publicUser(u), relation };
    }),
  });
});

async function makeFriends(a, b) {
  await Promise.all([User.updateOne({ _id: a }, { $addToSet: { friends: b } }), User.updateOne({ _id: b }, { $addToSet: { friends: a } })]);
  const [ua, ub] = await Promise.all([User.findById(a), User.findById(b)]);
  await Promise.all([checkAchievements(ua), checkAchievements(ub)]);
}

export const sendRequest = asyncHandler(async (req, res) => {
  const target = req.body.userId ? await User.findById(req.body.userId) : await User.findOne({ username: req.body.username });
  if (!target) throw ApiError.notFound('No user found with that username', 'USER_NOT_FOUND');
  if (String(target._id) === String(req.user._id)) throw ApiError.badRequest('You cannot add yourself as a friend', 'SELF_REQUEST');
  if (req.user.friends.some((f) => String(f) === String(target._id))) throw ApiError.conflict('You are already friends', 'ALREADY_FRIENDS');

  const reverse = await Friend.findOne({ sender: target._id, receiver: req.user._id });
  if (reverse && reverse.status === 'pending') {
    reverse.status = 'accepted';
    await reverse.save();
    await makeFriends(req.user._id, target._id);
    await notify(target._id, { type: 'friend_accepted', title: 'Friend request accepted', message: `${req.user.name} is now your friend`, data: { userId: String(req.user._id) } });
    return res.json({ success: true, status: 'accepted', message: `You and ${target.name} are now friends!` });
  }
  const existing = await Friend.findOne({ sender: req.user._id, receiver: target._id });
  if (existing && existing.status === 'pending') throw ApiError.conflict('Friend request already sent', 'ALREADY_REQUESTED');
  if (existing) { existing.status = 'pending'; await existing.save(); } else await Friend.create({ sender: req.user._id, receiver: target._id });
  await notify(target._id, { type: 'friend_request', title: 'New friend request', message: `${req.user.name} (@${req.user.username}) wants to be your friend`, data: { userId: String(req.user._id) } });
  return res.status(201).json({ success: true, status: 'pending', message: `Friend request sent to @${target.username}` });
});

export const accept = asyncHandler(async (req, res) => {
  const fr = await Friend.findOne({ _id: req.params.id, receiver: req.user._id, status: 'pending' });
  if (!fr) throw ApiError.notFound('Friend request not found', 'REQUEST_NOT_FOUND');
  fr.status = 'accepted';
  await fr.save();
  await makeFriends(fr.receiver, fr.sender);
  await notify(fr.sender, { type: 'friend_accepted', title: 'Friend request accepted', message: `${req.user.name} accepted your friend request`, data: { userId: String(req.user._id) } });
  res.json({ success: true, message: 'Friend request accepted' });
});

export const reject = asyncHandler(async (req, res) => {
  const fr = await Friend.findOne({ _id: req.params.id, receiver: req.user._id, status: 'pending' });
  if (!fr) throw ApiError.notFound('Friend request not found', 'REQUEST_NOT_FOUND');
  fr.status = 'rejected';
  await fr.save();
  res.json({ success: true, message: 'Friend request declined' });
});

export const cancel = asyncHandler(async (req, res) => {
  const fr = await Friend.findOneAndDelete({ _id: req.params.id, sender: req.user._id, status: 'pending' });
  if (!fr) throw ApiError.notFound('Friend request not found', 'REQUEST_NOT_FOUND');
  res.json({ success: true, message: 'Request cancelled' });
});

export const remove = asyncHandler(async (req, res) => {
  const other = req.params.userId;
  if (!req.user.friends.some((f) => String(f) === other)) throw ApiError.notFound('That user is not in your friends list', 'NOT_FRIENDS');
  await Promise.all([
    User.updateOne({ _id: req.user._id }, { $pull: { friends: other } }),
    User.updateOne({ _id: other }, { $pull: { friends: req.user._id } }),
    Friend.deleteMany({ $or: [{ sender: req.user._id, receiver: other }, { sender: other, receiver: req.user._id }] }),
  ]);
  res.json({ success: true, message: 'Friend removed' });
});

export const inviteLink = asyncHandler(async (req, res) => {
  res.json({ success: true, link: `${env.clientUrls[0]}/signup?ref=${req.user.username}` });
});
