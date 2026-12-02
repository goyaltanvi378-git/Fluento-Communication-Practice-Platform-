import InterviewSession from '../models/InterviewSession.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { audioExt, baseMime, looksLikeAudio } from '../middleware/upload.js';
import { openAudio, removeAudio, saveAudio } from '../services/storageService.js';
import { aiMode, evaluateInterviewAnswer, generateInterviewQuestions } from '../services/analysisService.js';
import { awardActivity } from '../services/xpService.js';

const shape = (s) => ({
  id: String(s._id), type: s.type, difficulty: s.difficulty, questions: s.questions.map((q) => q.text), questionSource: s.questionSource,
  answers: s.answers.map((a) => ({ questionIndex: a.questionIndex, text: a.text, hasAudio: Boolean(a.audioKey), durationSeconds: a.durationSeconds, evaluation: a.evaluation })),
  status: s.status, report: s.report, isDemo: s.isDemo, createdAt: s.createdAt, completedAt: s.completedAt,
});

async function owned(req) {
  const s = await InterviewSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!s) throw ApiError.notFound('Interview not found', 'INTERVIEW_NOT_FOUND');
  return s;
}

export const questions = asyncHandler(async (req, res) => {
  const out = await generateInterviewQuestions(req.body);
  res.json({ success: true, ...out, aiMode: aiMode() });
});

export const start = asyncHandler(async (req, res) => {
  const s = await InterviewSession.create({ user: req.user._id, type: req.body.type, difficulty: req.body.difficulty, questions: req.body.questions.map((text) => ({ text })), questionSource: req.body.questionSource });
  res.status(201).json({ success: true, interview: shape(s) });
});

export const answer = asyncHandler(async (req, res) => {
  const s = await owned(req);
  if (s.status === 'completed') throw ApiError.conflict('This interview is already completed', 'ALREADY_COMPLETED');
  const { questionIndex, text, durationSeconds } = req.body;
  if (questionIndex >= s.questions.length) throw ApiError.badRequest('Invalid question number', 'INVALID_QUESTION');
  if (!req.file && !text) throw ApiError.badRequest('Provide a written answer or an audio recording', 'EMPTY_ANSWER');
  if (s.answers.some((a) => a.questionIndex === questionIndex)) throw ApiError.conflict('You already answered this question', 'ALREADY_ANSWERED');

  let stored = null;
  let audio = null;
  if (req.file) {
    if (!looksLikeAudio(req.file.buffer)) throw ApiError.badRequest('The uploaded file does not look like valid audio', 'INVALID_AUDIO');
    const mime = baseMime(req.file.mimetype);
    stored = await saveAudio(req.file.buffer, audioExt(mime));
    audio = { buffer: req.file.buffer, mime };
  }

  let evaluation = null;
  let evalError = null;
  if (aiMode() !== 'off') {
    try {
      evaluation = await evaluateInterviewAnswer({ question: s.questions[questionIndex].text, type: s.type, difficulty: s.difficulty, text, audio });
      if (evaluation.meta?.isDemo) s.isDemo = true;
    } catch (err) {
      evalError = err.message;
    }
  }
  s.answers.push({ questionIndex, text: text || evaluation?.transcript || '', audioKey: stored?.key || null, audioProvider: stored?.provider || null, audioMime: audio?.mime || null, durationSeconds, evaluation });
  await s.save();
  res.status(201).json({ success: true, evaluation, aiAvailable: aiMode() !== 'off', evaluationError: evalError, interview: shape(s) });
});

export const finish = asyncHandler(async (req, res) => {
  const s = await owned(req);
  if (s.status === 'completed') return res.json({ success: true, interview: shape(s), alreadyCompleted: true });
  const evaluated = s.answers.filter((a) => a.evaluation);
  const avg = (k) => (evaluated.length ? Math.round(evaluated.reduce((a, e) => a + e.evaluation[k], 0) / evaluated.length) : null);
  const parts = { clarity: avg('clarity'), grammar: avg('grammar'), relevance: avg('relevance'), structure: avg('structure'), communication: avg('communication') };
  const overallScore = evaluated.length ? Math.round(Object.values(parts).reduce((a, b) => a + b, 0) / 5) : null;
  const totalSeconds = s.answers.reduce((a, b) => a + (b.durationSeconds || 0), 0);
  s.report = {
    overallScore,
    parts,
    answered: s.answers.length,
    totalQuestions: s.questions.length,
    evaluatedAnswers: evaluated.length,
    totalSeconds,
    strengths: [...new Set(evaluated.flatMap((e) => e.evaluation.strengths || []))].slice(0, 5),
    improvements: [...new Set(evaluated.flatMap((e) => e.evaluation.improvements || []))].slice(0, 5),
    aiAvailable: aiMode() !== 'off',
    note: evaluated.length ? 'Scores are AI-model estimates averaged across your evaluated answers.' : 'No AI evaluation was available, so no score was generated.',
  };
  s.status = 'completed';
  s.completedAt = new Date();
  await s.save();
  let reward = null;
  if (s.answers.length) reward = await awardActivity(req.user, { reason: 'interview', xp: 25 + s.answers.length * 10, minutes: Math.max(1, totalSeconds / 60), score: overallScore });
  res.json({ success: true, interview: shape(s), reward });
});

export const history = asyncHandler(async (req, res) => {
  const list = await InterviewSession.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20);
  res.json({ success: true, interviews: list.map(shape) });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ success: true, interview: shape(await owned(req)) });
});

export const answerAudio = asyncHandler(async (req, res) => {
  const s = await owned(req);
  const a = s.answers.find((x) => x.questionIndex === Number(req.params.index));
  if (!a?.audioKey) throw ApiError.notFound('No audio for this answer', 'NO_AUDIO');
  const { stream, contentType } = await openAudio({ key: a.audioKey, provider: a.audioProvider, mimeType: a.audioMime });
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'private, no-store');
  stream.pipe(res);
});

export const remove = asyncHandler(async (req, res) => {
  const s = await owned(req);
  await Promise.all(s.answers.filter((a) => a.audioKey).map((a) => removeAudio({ key: a.audioKey, provider: a.audioProvider })));
  await s.deleteOne();
  res.json({ success: true, message: 'Interview deleted' });
});
