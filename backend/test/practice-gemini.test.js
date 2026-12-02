import { afterAll, beforeAll, describe, expect, jest, test } from '@jest/globals';
import { auth, boot, registerUser, request, shutdown, wavBuffer } from './helpers.js';

/**
 * These tests exercise the REAL Gemini integration code path (request building, JSON parsing,
 * validation, measured metrics, XP). Only the HTTP call itself is mocked - no real Gemini request is made.
 */
let app;
const realFetch = global.fetch;
const geminiReply = (obj) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }) });

beforeAll(async () => { ({ app } = await boot({ GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'test-model' })); });
afterAll(async () => { global.fetch = realFetch; await shutdown(); });

async function uploaded(token) {
  const res = await request(app).post('/api/practice/upload').set(auth(token)).field('topic', 'My favourite hobby').field('durationSeconds', '30')
    .attach('audio', wavBuffer(), { filename: 's.wav', contentType: 'audio/wav' });
  return res.body.session.id;
}

describe('Gemini analysis pipeline (HTTP mocked)', () => {
  test('validates AI JSON, measures fillers/pace from transcript, awards XP and updates stats', async () => {
    const calls = [];
    global.fetch = jest.fn(async (url, opts) => { calls.push({ url, opts }); return geminiReply({
      speechDetected: true, audioQuality: 'good',
      transcript: 'Um I like playing football. Actually football is um very fun. I play football with friends every weekend.',
      scores: { fluency: 80, grammar: 75, pronunciation: 72, vocabulary: 70, confidence: 78 },
      mistakes: [{ original: 'I am agree', correction: 'I agree', explanation: 'No "am" with agree' }],
      strengths: ['Clear voice'], improvements: ['Fewer fillers'], suggestions: ['Practise linking words'],
    }); });
    const { token } = await registerUser(app);
    const id = await uploaded(token);
    const res = await request(app).post('/api/practice/analyze').set(auth(token)).send({ sessionId: id });
    expect(res.status).toBe(200);
    expect(calls[0].url).toContain('test-model:generateContent');
    expect(calls[0].opts.headers['x-goog-api-key']).toBe('test-key');
    const a = res.body.session.analysis;
    expect(a.fluency).toBe(80);
    expect(a.overallScore).toBe(Math.round(80 * 0.25 + 75 * 0.2 + 72 * 0.2 + 70 * 0.15 + 78 * 0.2));
    expect(a.fillerWords.find((f) => f.word === 'um').count).toBe(2);
    expect(a.fillerWords.find((f) => f.word === 'actually').count).toBe(1);
    expect(a.speakingSpeed.wordsPerMinute).toBe(Math.round(a.measured.wordCount / 0.5));
    expect(a.scoreBasis.estimated).toContain('pronunciation');
    expect(a.meta.isDemo).toBe(false);
    expect(res.body.reward.xpAwarded).toBeGreaterThan(0);
    const dash = await request(app).get('/api/dashboard').set(auth(token));
    expect(dash.body.stats.totalSessions).toBe(1);
    expect(dash.body.stats.fluencyScore).toBe(80);
    expect(dash.body.achievements.find((x) => x.badge === 'first_words').earned).toBe(true);
    // analysing again does not double-reward
    const again = await request(app).post('/api/practice/analyze').set(auth(token)).send({ sessionId: id });
    expect(again.body.alreadyAnalyzed).toBe(true);
  });

  test('rejects malformed AI output and marks the session failed (retryable)', async () => {
    global.fetch = jest.fn(async () => geminiReply({ nonsense: true }));
    const { token } = await registerUser(app);
    const id = await uploaded(token);
    const res = await request(app).post('/api/practice/analyze').set(auth(token)).send({ sessionId: id });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_INVALID_FORMAT');
    const s = await request(app).get(`/api/practice/${id}`).set(auth(token));
    expect(s.body.session.status).toBe('failed');
  });

  test('reports no-speech honestly and does not award XP', async () => {
    global.fetch = jest.fn(async () => geminiReply({ speechDetected: false, audioQuality: 'unintelligible', transcript: '', scores: { fluency: 0, grammar: 0, pronunciation: 0, vocabulary: 0, confidence: 0 } }));
    const { token } = await registerUser(app);
    const id = await uploaded(token);
    const res = await request(app).post('/api/practice/analyze').set(auth(token)).send({ sessionId: id });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_SPEECH');
    const me = await request(app).get('/api/auth/me').set(auth(token));
    expect(me.body.user.xp).toBe(0);
  });

  test('handles provider errors gracefully', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'quota' } }) }));
    const { token } = await registerUser(app);
    const id = await uploaded(token);
    const res = await request(app).post('/api/practice/analyze').set(auth(token)).send({ sessionId: id });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_RATE_LIMITED');
  });

  test("another user cannot analyse someone else's recording", async () => {
    global.fetch = jest.fn(async () => geminiReply({}));
    const owner = await registerUser(app);
    const other = await registerUser(app);
    const id = await uploaded(owner.token);
    const res = await request(app).post('/api/practice/analyze').set(auth(other.token)).send({ sessionId: id });
    expect(res.status).toBe(404);
  });
});
