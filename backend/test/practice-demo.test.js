import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { auth, boot, registerUser, request, shutdown, wavBuffer } from './helpers.js';

let app;
beforeAll(async () => { ({ app } = await boot({ AI_DEMO_MODE: 'true' })); });
afterAll(shutdown);

describe('AI demo mode (explicitly enabled)', () => {
  test('returns clearly labelled demo analysis, never presented as real', async () => {
    const { token } = await registerUser(app);
    const up = await request(app).post('/api/practice/upload').set(auth(token)).field('topic', 'Demo topic here').field('durationSeconds', '20')
      .attach('audio', wavBuffer(), { filename: 's.wav', contentType: 'audio/wav' });
    const res = await request(app).post('/api/practice/analyze').set(auth(token)).send({ sessionId: up.body.session.id });
    expect(res.status).toBe(200);
    expect(res.body.session.isDemo).toBe(true);
    expect(res.body.session.analysis.meta.isDemo).toBe(true);
    expect((await request(app).get('/api/health')).body.ai).toBe('demo');
  });
});
