import User from '../models/User.js';
import XpEvent from '../models/XpEvent.js';
import Achievement from '../models/Achievement.js';
import PracticeSession from '../models/PracticeSession.js';
import Debate from '../models/Debate.js';
import { ACHIEVEMENTS, STREAK_MILESTONES } from '../utils/achievements.js';
import { daysBetween } from '../utils/helpers.js';
import { notify } from './notificationService.js';

async function checkAchievements(user) {
  const [debates, best, existing] = await Promise.all([
    Debate.countDocuments({ 'participants.user': user._id, status: 'ended' }),
    PracticeSession.findOne({ user: user._id, 'scores.fluency': { $ne: null } }).sort({ 'scores.fluency': -1 }).select('scores.fluency').lean(),
    Achievement.find({ user: user._id }).select('badge').lean(),
  ]);
  const have = new Set(existing.map((a) => a.badge));
  const counts = { debates, bestFluency: best?.scores?.fluency || 0 };
  const earned = [];
  for (const a of ACHIEVEMENTS) {
    if (have.has(a.badge) || !a.check({ user, counts })) continue;
    try {
      await Achievement.create({ user: user._id, badge: a.badge, name: a.name, description: a.description, icon: a.icon });
      earned.push(a);
      await notify(user._id, { type: 'achievement', title: `Achievement unlocked: ${a.name}`, message: a.description, data: { badge: a.badge } });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  return earned;
}

/**
 * Records a rewarded activity: XP, streak, totals, average fluency, achievements.
 * `user` must be a Mongoose User document.
 */
export async function awardActivity(user, { reason, xp, minutes = 0, score = null, countAsSession = true }) {
  const now = new Date();
  let streakChanged = false;
  if (!user.lastPracticeDate) { user.streak = 1; streakChanged = true; }
  else {
    const diff = daysBetween(now, user.lastPracticeDate);
    if (diff === 1) { user.streak += 1; streakChanged = true; }
    else if (diff > 1) { user.streak = 1; streakChanged = true; }
  }
  user.lastPracticeDate = now;
  user.xp += xp;
  if (countAsSession) user.totalSessions += 1;
  user.totalSpeakingMinutes = Math.round((user.totalSpeakingMinutes + minutes) * 10) / 10;
  if (score !== null && score !== undefined) {
    user.averageFluency = Math.round(((user.averageFluency * user.scoredSessions + score) / (user.scoredSessions + 1)) * 10) / 10;
    user.scoredSessions += 1;
  }
  await user.save();
  await XpEvent.create({ user: user._id, amount: xp, reason, minutes, score });
  if (streakChanged && STREAK_MILESTONES.includes(user.streak)) {
    await notify(user._id, { type: 'streak', title: `${user.streak}-day streak!`, message: 'Amazing consistency - keep it going!', data: { streak: user.streak } });
  }
  const newAchievements = await checkAchievements(user);
  return { xpAwarded: xp, streak: user.streak, totalXp: user.xp, newAchievements: newAchievements.map((a) => ({ badge: a.badge, name: a.name, description: a.description })) };
}

export { checkAchievements };
export const refreshUser = (id) => User.findById(id);
