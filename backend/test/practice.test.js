import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { auth, boot, registerUser, request, shutdown, wavBuffer } from './helpers.js';

let app;
beforeAll(async () => { ({ app } = await boot({ AI_DEMO_MODE: 'false' })); });
afterAll(shutdown);

const upload = (token, extra = {}) =>
  request(app).post('/api/practice/upload').set(auth(token))
    .field('topic', extra.topic || 'Describe your morning routine').field('category', 'Daily Life').field('durationSeconds', '30')
    .attach('audio', extra.buffer || wavBuffer(), { filename: 'speech.wav', contentType: extra.contentType || 'audio/wav' });

describe('Practice recordings (no AI configured)', () => {
  test('requires authentication', async () => {
    const res = await request(app).post('/api/practice/upload').attach('audio', wavBuffer(), { filename: 'a.wav', contentType: 'audio/wav' });
    expect(res.status).toBe(401);
  });

  test('uploads valid audio and lists it in history', async () => {
    const { token } = await registerUser(app);
    const res = await upload(token);
    expect(res.status).toBe(201);
    expect(res.body.session.status).toBe('uploaded');
    const hist = await request(app).get('/api/practice/history').set(auth(token));
    expect(hist.status).toBe(200);
    expect(hist.body.sessions).toHaveLength(1);
  });

  test('rejects unsupported types and files that are not really audio', async () => {
    const { token } = await registerUser(app);
    const wrongType = await request(app).post('/api/practice/upload').set(auth(token)).field('topic', 'Some topic here').field('durationSeconds', '10')
      .attach('audio', Buffer.from('hello world'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(wrongType.status).toBe(400);
    const spoofed = await upload(token, { buffer: Buffer.from('this is definitely not audio data at all'), contentType: 'audio/wav' });
    expect(spoofed.status).toBe(400);
    expect(spoofed.body.error.code).toBe('INVALID_AUDIO');
    const noFile = await request(app).post('/api/practice/upload').set(auth(token)).field('topic', 'Some topic here').field('durationSeconds', '10');
    expect(noFile.status).toBe(400);
  });

  test('enforces ownership on read, playback and delete', async () => {
    const owner = await registerUser(app);
    const other = await registerUser(app);
    const id = (await upload(owner.token)).body.session.id;
    expect((await request(app).get(`/api/practice/${id}`).set(auth(other.token))).status).toBe(404);
    expect((await request(app).get(`/api/practice/${id}/audio`).set(auth(other.token))).status).toBe(404);
    expect((await request(app).delete(`/api/practice/${id}`).set(auth(other.token))).status).toBe(404);
    const audio = await request(app).get(`/api/practice/${id}/audio`).set(auth(owner.token));
    expect(audio.status).toBe(200);
    expect(audio.headers['content-type']).toContain('audio/wav');
    expect((await request(app).get(`/api/practice/${id}/audio`)).status).toBe(401);
    expect((await request(app).delete(`/api/practice/${id}`).set(auth(owner.token))).status).toBe(200);
    expect((await request(app).get(`/api/practice/${id}`).set(auth(owner.token))).status).toBe(404);
  });

  test('analysis returns an honest error when no AI is configured', async () => {
    const { token } = await registerUser(app);
    const id = (await upload(token)).body.session.id;
    const res = await request(app).post('/api/practice/analyze').set(auth(token)).send({ sessionId: id });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_NOT_CONFIGURED');
  });

  test('random topics endpoint works with and without category', async () => {
    const { token } = await registerUser(app);
    const any = await request(app).get('/api/topics/random').set(auth(token));
    expect(any.status).toBe(200);
    const tech = await request(app).get('/api/topics/random?category=Technology').set(auth(token));
    expect(tech.body.topic.category).toBe('Technology');
    const debate = await request(app).get('/api/topics/random?kind=debate').set(auth(token));
    expect(debate.body.topic.kind).toBe('debate');
  });
});
