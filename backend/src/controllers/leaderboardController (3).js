import User from '../models/User.js';
import XpEvent from '../models/XpEvent.js';
import asyncHandler from '../utils/asyncHandler.js';
import { publicUser, startOfWeek } from '../utils/helpers.js';

export const leaderboard = asyncHandler(async (req, res) => {
  const { scope, limit } = req.query;
  const me = req.user;
  let rows; // [{ user, xp }]
  let myXp;
  let myRank;

  if (scope === 'weekly') {
    const sums = await XpEvent.aggregate([{ $match: { createdAt: { $gte: startOfWeek() } } }, { $group: { _id: '$user', xp: { $sum: '$amount' } } }, { $sort: { xp: -1 } }]);
    myXp = sums.find((s) => String(s._id) === String(me._id))?.xp || 0;
    myRank = myXp > 0 ? sums.findIndex((s) => String(s._id) === String(me._id)) + 1 : sums.length + 1;
    const top = sums.slice(0, limit);
    const users = await User.find({ _id: { $in: top.map((t) => t._id) } }).select('name username profileImage level xp streak');
    const map = new Map(users.map((u) => [String(u._id), u]));
    rows = top.filter((t) => map.has(String(t._id))).map((t) => ({ user: map.get(String(t._id)), xp: t.xp }));
  } else if (scope === 'friends') {
    const users = await User.find({ _id: { $in: [...me.friends, me._id] } }).select('name username profileImage level xp streak').sort({ xp: -1 });
    rows = users.slice(0, limit).map((u) => ({ user: u, xp: u.xp }));
    myXp = me.xp;
    myRank = users.findIndex((u) => String(u._id) === String(me._id)) + 1;
  } else {
    const users = await User.find().select('name username profileImage level xp streak').sort({ xp: -1 }).limit(limit);
    rows = users.map((u) => ({ user: u, xp: u.xp }));
    myXp = me.xp;
    myRank = (await User.countDocuments({ xp: { $gt: me.xp } })) + 1;
  }

  const entries = rows.map((r, i) => ({ rank: i + 1, user: publicUser(r.user), xp: r.xp, isMe: String(r.user._id) === String(me._id) }));
  res.json({ success: true, scope, entries, me: { rank: myRank, xp: myXp, streak: me.streak } });
});
