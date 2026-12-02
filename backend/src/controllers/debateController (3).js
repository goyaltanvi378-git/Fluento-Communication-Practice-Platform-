import Debate from '../models/Debate.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { publicUser } from '../utils/helpers.js';
import { emitToRoom } from '../utils/io.js';
import { aiMode, evaluateDebate } from '../services/analysisService.js';
import { awardActivity } from '../services/xpService.js';
import { notify } from '../services/notificationService.js';

const idOf = (v) => String(v?._id || v);
const populate = (q) => q.populate('participants.user', 'name username profileImage level xp streak').populate('host', 'name username profileImage');

const shape = (d, me) => ({
  id: String(d._id),
  topic: d.topic,
  category: d.category,
  status: d.status,
  host: publicUser(d.host?._id ? d.host : { _id: d.host }),
  isHost: idOf(d.host) === String(me._id),
  participants: d.participants.map((p) => ({ ...(p.user?._id ? publicUser(p.user) : { id: String(p.user) }), side: p.side, speakingSeconds: p.speakingSeconds })),
  arguments: d.arguments.map((a) => ({ id: String(a._id), userId: idOf(a.user), side: a.side, text: a.text, durationSeconds: a.durationSeconds, createdAt: a.createdAt })),
  durationSeconds: d.durationSeconds,
  evaluation: d.evaluation,
  result: d.result,
  isDemo: d.isDemo,
  createdAt: d.createdAt,
  endedAt: d.endedAt,
});

async function loadForMember(req) {
  const d = await populate(Debate.findById(req.params.id));
  if (!d) throw ApiError.notFound('Debate not found', 'DEBATE_NOT_FOUND');
  if (!d.participants.some((p) => idOf(p.user) === String(req.user._id))) throw ApiError.forbidden('You are not part of this debate', 'NOT_PARTICIPANT');
  return d;
}

const broadcast = (d, me, event = 'debate:updated') => emitToRoom(`debate:${d._id}`, event, { debate: shape(d, me) });

export const create = asyncHandler(async (req, res) => {
  const d = await Debate.create({ topic: req.body.topic, category: req.body.category || 'Society', host: req.user._id, participants: [{ user: req.user._id, side: req.body.side }] });
  res.status(201).json({ success: true, debate: shape(await populate(Debate.findById(d._id)), req.user) });
});

export const open = asyncHandler(async (req, res) => {
  const list = await populate(Debate.find({ status: 'waiting', host: { $ne: req.user._id }, 'participants.1': { $exists: false } }).sort({ createdAt: -1 }).limit(10));
  res.json({ success: true, debates: list.map((d) => shape(d, req.user)) });
});

export const history = asyncHandler(async (req, res) => {
  const list = await populate(Debate.find({ 'participants.user': req.user._id }).sort({ createdAt: -1 }).limit(20));
  res.json({ success: true, debates: list.map((d) => shape(d, req.user)) });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ success: true, debate: shape(await loadForMember(req), req.user) });
});

export const join = asyncHandler(async (req, res) => {
  const d = await populate(Debate.findById(req.params.id));
  if (!d) throw ApiError.notFound('Debate not found', 'DEBATE_NOT_FOUND');
  if (d.participants.some((p) => idOf(p.user) === String(req.user._id))) return res.json({ success: true, debate: shape(d, req.user) });
  if (d.status !== 'waiting') throw ApiError.conflict('This debate has already started or ended', 'DEBATE_CLOSED');
  if (d.participants.length >= 2) throw ApiError.conflict('This debate is full', 'DEBATE_FULL');
  const taken = d.participants[0]?.side;
  const side = taken === 'for' ? 'against' : 'for';
  if (req.body.side && req.body.side === taken) throw ApiError.conflict(`The ${taken.toUpperCase()} side is already taken. You will argue ${side.toUpperCase()}.`, 'SIDE_TAKEN');
  d.participants.push({ user: req.user._id, side });
  await d.save();
  const fresh = await populate(Debate.findById(d._id));
  broadcast(fresh, req.user);
  return res.json({ success: true, debate: shape(fresh, req.user) });
});

export const start = asyncHandler(async (req, res) => {
  const d = await loadForMember(req);
  if (idOf(d.host) !== String(req.user._id)) throw ApiError.forbidden('Only the host can start the debate', 'NOT_HOST');
  if (d.status !== 'waiting') throw ApiError.conflict('Debate already started', 'ALREADY_STARTED');
  d.status = 'live';
  d.startedAt = new Date();
  await d.save();
  broadcast(d, req.user, 'debate:started');
  res.json({ success: true, debate: shape(d, req.user) });
});

export const submitArgument = asyncHandler(async (req, res) => {
  const d = await loadForMember(req);
  if (d.status !== 'live') throw ApiError.conflict('The debate is not live. Ask the host to start it.', 'NOT_LIVE');
  const me = d.participants.find((p) => idOf(p.user) === String(req.user._id));
  d.arguments.push({ user: req.user._id, side: me.side, text: req.body.text, durationSeconds: req.body.durationSeconds });
  me.speakingSeconds += req.body.durationSeconds;
  await d.save();
  const arg = d.arguments[d.arguments.length - 1];
  emitToRoom(`debate:${d._id}`, 'debate:argument', { argument: { id: String(arg._id), userId: String(req.user._id), side: me.side, text: arg.text, durationSeconds: arg.durationSeconds, createdAt: arg.createdAt } });
  res.status(201).json({ success: true, debate: shape(d, req.user) });
});

export const end = asyncHandler(async (req, res) => {
  const d = await loadForMember(req);
  if (d.status === 'ended') return res.json({ success: true, debate: shape(d, req.user), alreadyEnded: true });
  if (d.status === 'waiting') throw ApiError.conflict('Start the debate and submit at least one argument first', 'NOT_STARTED');
  if (!d.arguments.length) throw ApiError.badRequest('Submit at least one argument before ending the debate', 'NO_ARGUMENTS');

  let evaluation = null;
  let aiAvailable = true;
  if (aiMode() === 'off') aiAvailable = false;
  else evaluation = await evaluateDebate({ topic: d.topic, args: d.arguments.map((a) => ({ side: a.side, text: a.text })) }); // throws honest AI error; debate stays live so it can be retried

  d.evaluation = evaluation;
  d.isDemo = Boolean(evaluation?.meta?.isDemo);
  d.result = { winner: evaluation?.winner || null, winnerUser: null };
  if (evaluation && ['for', 'against'].includes(evaluation.winner)) d.result.winnerUser = d.participants.find((p) => p.side === evaluation.winner)?.user?._id || null;
  d.status = 'ended';
  d.endedAt = new Date();
  d.durationSeconds = d.startedAt ? Math.round((d.endedAt - d.startedAt) / 1000) : 0;
  await d.save();

  const users = await User.find({ _id: { $in: d.participants.map((p) => idOf(p.user)) } });
  await Promise.all(users.map((u) => {
    const side = d.participants.find((p) => idOf(p.user) === String(u._id)).side;
    const e = evaluation?.[side];
    const score = e ? Math.round((e.relevance + e.clarity + e.grammar + e.reasoning) / 4) : null;
    const won = evaluation?.winner === side;
    return awardActivity(u, { reason: 'debate', xp: 40 + (won ? 20 : 0), minutes: Math.max(1, d.durationSeconds / 60), score });
  }));
  const fresh = await populate(Debate.findById(d._id));
  broadcast(fresh, req.user, 'debate:ended');
  return res.json({ success: true, debate: shape(fresh, req.user), aiAvailable, ...(aiAvailable ? {} : { notice: 'AI evaluation is not configured on this server, so no judge result was produced.' }) });
});

export const invite = asyncHandler(async (req, res) => {
  const d = await loadForMember(req);
  if (d.status === 'ended') throw ApiError.conflict('This debate has ended', 'DEBATE_CLOSED');
  const mine = new Set(req.user.friends.map(String));
  const ids = req.body.friendIds.filter((id) => mine.has(id));
  if (!ids.length) throw ApiError.badRequest('You can only invite people from your friends list', 'NOT_FRIENDS');
  await Promise.all(ids.map((id) => notify(id, { type: 'room_invite', title: 'Debate invitation', message: `${req.user.name} invited you to debate: "${d.topic}"`, data: { debateId: String(d._id) } })));
  res.json({ success: true, invited: ids.length, message: `Invitation sent to ${ids.length} friend${ids.length === 1 ? '' : 's'}` });
});
