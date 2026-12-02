import PracticeSession from '../models/PracticeSession.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { audioExt, baseMime, looksLikeAudio } from '../middleware/upload.js';
import { openAudio, readAudioBuffer, removeAudio, saveAudio } from '../services/storageService.js';
import { analyzeSpeech, assertAiAvailable } from '../services/analysisService.js';
import { awardActivity } from '../services/xpService.js';

const summary = (s) => ({
  id: String(s._id), topic: s.topic, category: s.category, durationSeconds: s.durationSeconds, status: s.status,
  scores: s.scores || null, isDemo: s.isDemo, hasAudio: Boolean(s.audio?.key), createdAt: s.createdAt,
});
const full = (s) => ({ ...summary(s), transcript: s.transcript, analysis: s.analysis, analysisError: s.analysisError, audioMimeType: s.audio?.mimeType || null });

async function ownedSession(req) {
  const s = await PracticeSession.findOne({ _id: req.params.id || req.body.sessionId, user: req.user._id });
  if (!s) throw ApiError.notFound('Practice session not found', 'SESSION_NOT_FOUND'); // 404 (not 403) so ids of other users are not revealed
  return s;
}

export const upload = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please attach your recording in the "audio" field', 'NO_FILE');
  if (!looksLikeAudio(req.file.buffer)) throw ApiError.badRequest('The uploaded file does not look like a valid audio recording', 'INVALID_AUDIO');
  const mime = baseMime(req.file.mimetype);
  const stored = await saveAudio(req.file.buffer, audioExt(mime));
  const session = await PracticeSession.create({
    user: req.user._id,
    topic: req.body.topic,
    category: req.body.category || 'General',
    durationSeconds: req.body.durationSeconds,
    audio: { key: stored.key, provider: stored.provider, mimeType: mime === 'video/webm' ? 'audio/webm' : mime, size: stored.size },
  });
  res.status(201).json({ success: true, session: summary(session) });
});

export const analyze = asyncHandler(async (req, res) => {
  assertAiAvailable();
  const session = await ownedSession(req);
  if (session.status === 'analyzed') return res.json({ success: true, session: full(session), reward: null, alreadyAnalyzed: true });
  // a session stuck in "analyzing" (e.g. the server restarted mid-request) can be retried after 3 minutes
  if (session.status === 'analyzing' && Date.now() - new Date(session.updatedAt).getTime() < 3 * 60 * 1000) throw ApiError.conflict('This recording is already being analysed. Please wait a moment.', 'ALREADY_ANALYZING');
  if (!session.audio?.key) throw ApiError.badRequest('This session has no audio to analyse', 'NO_AUDIO');
  session.status = 'analyzing';
  session.analysisError = null;
  await session.save();
  try {
    const buffer = await readAudioBuffer({ key: session.audio.key, provider: session.audio.provider, mimeType: session.audio.mimeType });
    const analysis = await analyzeSpeech({ audio: { buffer, mime: session.audio.mimeType }, topic: session.topic, durationSeconds: session.durationSeconds });
    session.analysis = analysis;
    session.transcript = analysis.transcript || '';
    session.scores = { overall: analysis.overallScore, fluency: analysis.fluency, grammar: analysis.grammar, pronunciation: analysis.pronunciation, vocabulary: analysis.vocabulary, confidence: analysis.confidence };
    session.isDemo = Boolean(analysis.meta?.isDemo);
    session.status = 'analyzed';
    await session.save();
    const reward = await awardActivity(req.user, { reason: 'spotlight', xp: 30 + Math.round(analysis.overallScore / 2), minutes: session.durationSeconds / 60, score: analysis.fluency });
    res.json({ success: true, session: full(session), reward });
  } catch (err) {
    session.status = 'failed';
    session.analysisError = err.message?.slice(0, 300) || 'Analysis failed';
    await session.save();
    throw err;
  }
});

export const history = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const [items, total] = await Promise.all([
    PracticeSession.find({ user: req.user._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    PracticeSession.countDocuments({ user: req.user._id }),
  ]);
  res.json({ success: true, sessions: items.map(summary), pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});

export const getOne = asyncHandler(async (req, res) => {
  const s = await ownedSession(req);
  const prev = s.status === 'analyzed' ? await PracticeSession.findOne({ user: req.user._id, status: 'analyzed', createdAt: { $lt: s.createdAt } }).sort({ createdAt: -1 }) : null;
  res.json({ success: true, session: full(s), previous: prev ? { id: String(prev._id), scores: prev.scores, createdAt: prev.createdAt } : null });
});

export const latestAnalysis = asyncHandler(async (req, res) => {
  const s = await PracticeSession.findOne({ user: req.user._id, status: 'analyzed' }).sort({ createdAt: -1 });
  const prev = s ? await PracticeSession.findOne({ user: req.user._id, status: 'analyzed', createdAt: { $lt: s.createdAt } }).sort({ createdAt: -1 }) : null;
  res.json({ success: true, session: s ? full(s) : null, previous: prev ? { id: String(prev._id), scores: prev.scores, createdAt: prev.createdAt } : null });
});

export const audio = asyncHandler(async (req, res) => {
  const s = await ownedSession(req);
  const { stream, contentType } = await openAudio({ key: s.audio?.key, provider: s.audio?.provider, mimeType: s.audio?.mimeType });
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});

export const remove = asyncHandler(async (req, res) => {
  const s = await ownedSession(req);
  await removeAudio({ key: s.audio?.key, provider: s.audio?.provider });
  await s.deleteOne();
  res.json({ success: true, message: 'Recording deleted' });
});
