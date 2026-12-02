import XpEvent from '../models/XpEvent.js';
import PracticeSession from '../models/PracticeSession.js';
import InterviewSession from '../models/InterviewSession.js';
import Debate from '../models/Debate.js';
import Achievement from '../models/Achievement.js';
import GroupRoom from '../models/GroupRoom.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ACHIEVEMENTS } from '../utils/achievements.js';
import { publicUser, startOfDay } from '../utils/helpers.js';

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

async function recentHistory(userId, limit = 8) {
  const [practice, interviews, debates] = await Promise.all([
    PracticeSession.find({ user: userId, status: 'analyzed' }).sort({ createdAt: -1 }).limit(limit).select('topic scores durationSeconds createdAt isDemo').lean(),
    InterviewSession.find({ user: userId, status: 'completed' }).sort({ createdAt: -1 }).limit(limit).select('type report createdAt').lean(),
    Debate.find({ 'participants.user': userId, status: 'ended' }).sort({ createdAt: -1 }).limit(limit).select('topic evaluation durationSeconds createdAt').lean(),
  ]);
  return [
    ...practice.map((p) => ({ id: String(p._id), title: p.topic, type: 'One-Minute Spotlight', score: p.scores?.overall ?? null, minutes: Math.max(1, Math.round((p.durationSeconds || 60) / 60)), createdAt: p.createdAt, isDemo: p.isDemo })),
    ...interviews.map((i) => ({ id: String(i._id), title: `${i.type.toUpperCase()} interview`, type: 'AI Interview', score: i.report?.overallScore ?? null, minutes: Math.max(1, Math.round((i.report?.totalSeconds || 60) / 60)), createdAt: i.createdAt })),
    ...debates.map((d) => ({ id: String(d._id), title: d.topic, type: 'Debate Arena', score: null, minutes: Math.max(1, Math.round((d.durationSeconds || 60) / 60)), createdAt: d.createdAt })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, limit);
}

export const summary = asyncHandler(async (req, res) => {
  const user = req.user;
  const since = startOfDay(new Date(Date.now() - 6 * 86400000));
  const [events, analyzed, history, rooms, friendUsers, earned, bestAgg] = await Promise.all([
    XpEvent.find({ user: user._id, createdAt: { $gte: since } }).lean(),
    PracticeSession.find({ user: user._id, status: 'analyzed' }).sort({ createdAt: -1 }).limit(5).select('analysis.improvements analysis.suggestions').lean(),
    recentHistory(user._id, 6),
    GroupRoom.find({ type: 'public', status: { $ne: 'ended' } }).sort({ createdAt: -1 }).limit(4).select('code name topic status participants maxParticipants').lean(),
    User.find({ _id: { $in: user.friends } }).select('name username profileImage level xp streak').lean(),
    Achievement.find({ user: user._id }).lean(),
    PracticeSession.aggregate([{ $match: { user: user._id, status: 'analyzed' } }, { $group: { _id: null, best: { $max: '$scores.overall' }, avg: { $avg: '$scores.overall' } } }]),
  ]);

  const weekly = Array.from({ length: 7 }, (_, i) => {
    const d = startOfDay(new Date(Date.now() - (6 - i) * 86400000));
    const key = dayKey(d);
    const dayEvents = events.filter((e) => dayKey(e.createdAt) === key);
    const scored = dayEvents.filter((e) => e.score !== null && e.score !== undefined);
    return { day: WD[d.getDay()], date: key, minutes: Math.round(dayEvents.reduce((a, e) => a + (e.minutes || 0), 0) * 10) / 10, sessions: dayEvents.length, score: scored.length ? Math.round(scored.reduce((a, e) => a + e.score, 0) / scored.length) : null };
  });

  const suggestions = [...new Set(analyzed.flatMap((s) => [...(s.analysis?.suggestions || []), ...(s.analysis?.improvements || [])]))].slice(0, 4);
  const board = [...friendUsers, user].sort((a, b) => b.xp - a.xp).slice(0, 5).map((u, i) => ({ rank: i + 1, ...publicUser(u), isMe: String(u._id) === String(user._id) }));
  const earnedSet = new Map(earned.map((a) => [a.badge, a]));

  res.json({
    success: true,
    stats: {
      fluencyScore: Math.round(user.averageFluency || 0),
      streak: user.streak,
      totalSessions: user.totalSessions,
      totalSpeakingMinutes: Math.round(user.totalSpeakingMinutes),
      xp: user.xp,
      practicedToday: Boolean(user.lastPracticeDate && dayKey(user.lastPracticeDate) === dayKey(new Date())),
      bestScore: Math.round(bestAgg[0]?.best || 0),
      averageScore: Math.round(bestAgg[0]?.avg || 0),
    },
    weekly,
    suggestions,
    recent: history,
    upcomingRooms: rooms.map((r) => ({ code: r.code, name: r.name, topic: r.topic, status: r.status, participants: r.participants.length, max: r.maxParticipants })),
    friendsLeaderboard: board,
    achievements: ACHIEVEMENTS.map((a) => ({ badge: a.badge, name: a.name, description: a.description, icon: a.icon, earned: earnedSet.has(a.badge), earnedAt: earnedSet.get(a.badge)?.earnedAt || null })),
  });
});

export const progress = asyncHandler(async (req, res) => {
  const user = req.user;
  const sixMonths = new Date(); sixMonths.setMonth(sixMonths.getMonth() - 5, 1); sixMonths.setHours(0, 0, 0, 0);
  const calendarFrom = startOfDay(new Date(Date.now() - 34 * 86400000));
  const monthlyFrom = startOfDay(new Date(Date.now() - 27 * 86400000));
  const weekFrom = startOfDay(new Date(Date.now() - 6 * 86400000));

  const [trendAgg, calEvents, activityEvents, history, achievements, best] = await Promise.all([
    PracticeSession.aggregate([
      { $match: { user: user._id, status: 'analyzed', createdAt: { $gte: sixMonths } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, fluency: { $avg: '$scores.fluency' }, grammar: { $avg: '$scores.grammar' }, vocabulary: { $avg: '$scores.vocabulary' }, sessions: { $sum: 1 } } },
      { $sort: { '_id.y': 1, '_id.m': 1 } },
    ]),
    XpEvent.find({ user: user._id, createdAt: { $gte: calendarFrom } }).select('createdAt').lean(),
    XpEvent.find({ user: user._id, createdAt: { $gte: monthlyFrom } }).select('createdAt minutes').lean(),
    recentHistory(user._id, 12),
    Achievement.find({ user: user._id }).lean(),
    PracticeSession.aggregate([{ $match: { user: user._id, status: 'analyzed' } }, { $group: { _id: null, best: { $max: '$scores.overall' }, avg: { $avg: '$scores.overall' } } }]),
  ]);

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const trend = trendAgg.map((t) => ({ month: MONTHS[t._id.m - 1], fluency: Math.round(t.fluency), grammar: Math.round(t.grammar), vocabulary: Math.round(t.vocabulary), sessions: t.sessions }));

  const calCounts = new Map();
  calEvents.forEach((e) => calCounts.set(dayKey(e.createdAt), (calCounts.get(dayKey(e.createdAt)) || 0) + 1));
  const calendar = Array.from({ length: 35 }, (_, i) => {
    const d = startOfDay(new Date(Date.now() - (34 - i) * 86400000));
    const c = calCounts.get(dayKey(d)) || 0;
    return { date: dayKey(d), day: d.getDate(), level: c === 0 ? 0 : c === 1 ? 1 : c === 2 ? 2 : 3 };
  });

  const weeklyActivity = Array.from({ length: 7 }, (_, i) => {
    const d = startOfDay(new Date(Date.now() - (6 - i) * 86400000));
    const mins = activityEvents.filter((e) => e.createdAt >= weekFrom && dayKey(e.createdAt) === dayKey(d)).reduce((a, e) => a + (e.minutes || 0), 0);
    return { label: WD[d.getDay()], minutes: Math.round(mins * 10) / 10 };
  });
  const monthlyActivity = Array.from({ length: 4 }, (_, w) => {
    const from = startOfDay(new Date(Date.now() - (27 - w * 7) * 86400000));
    const to = new Date(from.getTime() + 7 * 86400000);
    const inWeek = activityEvents.filter((e) => e.createdAt >= from && e.createdAt < to);
    return { label: `Week ${w + 1}`, minutes: Math.round(inWeek.reduce((a, e) => a + (e.minutes || 0), 0) * 10) / 10, sessions: inWeek.length };
  });

  const first = trend[0];
  const last = trend[trend.length - 1];
  const earnedSet = new Map(achievements.map((a) => [a.badge, a]));
  res.json({
    success: true,
    cards: {
      totalHours: Math.round((user.totalSpeakingMinutes / 60) * 10) / 10,
      averageScore: Math.round(best[0]?.avg || 0),
      personalBest: Math.round(best[0]?.best || 0),
      grammarImprovement: first && last && first !== last ? last.grammar - first.grammar : null,
      vocabularyGrowth: first && last && first !== last ? last.vocabulary - first.vocabulary : null,
      streak: user.streak,
    },
    weeklyActivity,
    monthlyActivity,
    trend,
    calendar,
    history,
    achievements: ACHIEVEMENTS.map((a) => ({ badge: a.badge, name: a.name, description: a.description, icon: a.icon, earned: earnedSet.has(a.badge) })),
  });
});
