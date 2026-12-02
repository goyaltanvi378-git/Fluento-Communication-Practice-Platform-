import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { auth, boot, registerUser, request, shutdown } from './helpers.js';

let app;
let User;
beforeAll(async () => { ({ app } = await boot()); User = (await import('../src/models/User.js')).default; });
afterAll(shutdown);

describe('Friends', () => {
  test('search, request, accept, list and remove', async () => {
    const a = await registerUser(app, { username: 'alice_test' });
    const b = await registerUser(app, { username: 'bob_test' });
    const found = await request(app).get('/api/friends/search?q=bob_t').set(auth(a.token));
    expect(found.body.users[0].username).toBe('bob_test');
    expect(found.body.users[0].relation).toBe('none');
    expect((await request(app).post('/api/friends/request').set(auth(a.token)).send({ username: 'bob_test' })).status).toBe(201);
    expect((await request(app).post('/api/friends/request').set(auth(a.token)).send({ username: 'bob_test' })).status).toBe(409);
    const notif = await request(app).get('/api/notifications').set(auth(b.token));
    expect(notif.body.notifications[0].type).toBe('friend_request');
    expect(notif.body.unread).toBe(1);
    const reqs = await request(app).get('/api/friends/requests').set(auth(b.token));
    expect(reqs.body.incoming).toHaveLength(1);
    // the sender cannot accept their own request
    expect((await request(app).post(`/api/friends/requests/${reqs.body.incoming[0].id}/accept`).set(auth(a.token))).status).toBe(404);
    expect((await request(app).post(`/api/friends/requests/${reqs.body.incoming[0].id}/accept`).set(auth(b.token))).status).toBe(200);
    expect((await request(app).get('/api/friends').set(auth(a.token))).body.friends.map((f) => f.username)).toContain('bob_test');
    const accepted = await request(app).get('/api/notifications').set(auth(a.token));
    expect(accepted.body.notifications.some((n) => n.type === 'friend_accepted')).toBe(true);
    expect((await request(app).delete(`/api/friends/${b.user.id}`).set(auth(a.token))).status).toBe(200);
    expect((await request(app).get('/api/friends').set(auth(b.token))).body.friends).toHaveLength(0);
  });

  test('prevents self requests, unknown users and reject flow', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    expect((await request(app).post('/api/friends/request').set(auth(a.token)).send({ userId: a.user.id })).status).toBe(400);
    expect((await request(app).post('/api/friends/request').set(auth(a.token)).send({ username: 'nobody_here' })).status).toBe(404);
    await request(app).post('/api/friends/request').set(auth(a.token)).send({ userId: b.user.id });
    const reqs = await request(app).get('/api/friends/requests').set(auth(b.token));
    expect((await request(app).post(`/api/friends/requests/${reqs.body.incoming[0].id}/reject`).set(auth(b.token))).status).toBe(200);
    expect((await request(app).get('/api/friends').set(auth(a.token))).body.friends).toHaveLength(0);
  });

  test('mutual requests auto-accept', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await request(app).post('/api/friends/request').set(auth(a.token)).send({ userId: b.user.id });
    const res = await request(app).post('/api/friends/request').set(auth(b.token)).send({ userId: a.user.id });
    expect(res.body.status).toBe('accepted');
  });
});

describe('Leaderboard and dashboard', () => {
  test('global leaderboard is sorted by XP and returns my rank', async () => {
    const hi = await registerUser(app);
    const lo = await registerUser(app);
    await User.updateOne({ _id: hi.user.id }, { xp: 999999 });
    await User.updateOne({ _id: lo.user.id }, { xp: 10 });
    const res = await request(app).get('/api/leaderboard?scope=global').set(auth(lo.token));
    expect(res.status).toBe(200);
    expect(res.body.entries[0].user.id).toBe(hi.user.id);
    expect(res.body.entries[0].rank).toBe(1);
    const xps = res.body.entries.map((e) => e.xp);
    expect([...xps].sort((x, y) => y - x)).toEqual(xps);
    expect(res.body.me.rank).toBeGreaterThan(1);
  });

  test('weekly and friends scopes are computed from the database', async () => {
    const XpEvent = (await import('../src/models/XpEvent.js')).default;
    const a = await registerUser(app);
    const b = await registerUser(app);
    await request(app).post('/api/friends/request').set(auth(a.token)).send({ userId: b.user.id });
    await request(app).post('/api/friends/request').set(auth(b.token)).send({ userId: a.user.id });
    await XpEvent.create({ user: a.user.id, amount: 500, reason: 'spotlight', minutes: 1, score: 80 });
    await XpEvent.create({ user: b.user.id, amount: 100, reason: 'spotlight', minutes: 1, score: 70 });
    await User.updateOne({ _id: a.user.id }, { xp: 500 });
    await User.updateOne({ _id: b.user.id }, { xp: 100 });
    const weekly = await request(app).get('/api/leaderboard?scope=weekly').set(auth(b.token));
    const ids = weekly.body.entries.map((e) => e.user.id);
    expect(ids.indexOf(a.user.id)).toBeLessThan(ids.indexOf(b.user.id));
    const friends = await request(app).get('/api/leaderboard?scope=friends').set(auth(b.token));
    expect(friends.body.entries).toHaveLength(2);
    expect(friends.body.entries[0].user.id).toBe(a.user.id);
    expect(friends.body.me.rank).toBe(2);
  });

  test('dashboard and progress values come from MongoDB', async () => {
    const XpEvent = (await import('../src/models/XpEvent.js')).default;
    const PracticeSession = (await import('../src/models/PracticeSession.js')).default;
    const u = await registerUser(app);
    await User.updateOne({ _id: u.user.id }, { totalSessions: 3, totalSpeakingMinutes: 12, streak: 2, averageFluency: 77, xp: 150 });
    await XpEvent.create({ user: u.user.id, amount: 50, reason: 'spotlight', minutes: 4, score: 80 });
    await PracticeSession.create({ user: u.user.id, topic: 'A topic', status: 'analyzed', durationSeconds: 60, scores: { overall: 82, fluency: 80, grammar: 75, pronunciation: 70, vocabulary: 72, confidence: 77 }, analysis: { improvements: ['Reduce fillers'], suggestions: ['Practise linking'] } });
    const d = await request(app).get('/api/dashboard').set(auth(u.token));
    expect(d.status).toBe(200);
    expect(d.body.stats).toMatchObject({ totalSessions: 3, totalSpeakingMinutes: 12, streak: 2, fluencyScore: 77, xp: 150, bestScore: 82 });
    expect(d.body.weekly).toHaveLength(7);
    expect(d.body.weekly[6].minutes).toBe(4);
    expect(d.body.suggestions).toContain('Reduce fillers');
    expect(d.body.recent[0].title).toBe('A topic');
    const p = await request(app).get('/api/dashboard/progress').set(auth(u.token));
    expect(p.status).toBe(200);
    expect(p.body.calendar).toHaveLength(35);
    expect(p.body.calendar[34].level).toBeGreaterThan(0);
    expect(p.body.cards.personalBest).toBe(82);
    expect((await request(app).get('/api/dashboard')).status).toBe(401);
  });

  test('role-based access: only admins can create topics', async () => {
    const u = await registerUser(app);
    const body = { kind: 'speaking', category: 'Travel', text: 'Describe a place you want to visit.' };
    expect((await request(app).post('/api/topics').set(auth(u.token)).send(body)).status).toBe(403);
    await User.updateOne({ _id: u.user.id }, { role: 'admin' });
    expect((await request(app).post('/api/topics').set(auth(u.token)).send(body)).status).toBe(201);
  });
});

describe('Debate and interview', () => {
  test('debate lifecycle without AI ends honestly with no fake judge result', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    const created = await request(app).post('/api/debates').set(auth(a.token)).send({ topic: 'AI will replace human jobs.', category: 'Technology', side: 'for' });
    const id = created.body.debate.id;
    const joined = await request(app).post(`/api/debates/${id}/join`).set(auth(b.token)).send({});
    expect(joined.body.debate.participants.find((p) => p.id === b.user.id).side).toBe('against');
    expect((await request(app).post(`/api/debates/${id}/arguments`).set(auth(a.token)).send({ text: 'Automation will change many jobs.' })).status).toBe(409);
    expect((await request(app).post(`/api/debates/${id}/start`).set(auth(b.token))).status).toBe(403);
    expect((await request(app).post(`/api/debates/${id}/start`).set(auth(a.token))).status).toBe(200);
    expect((await request(app).post(`/api/debates/${id}/arguments`).set(auth(a.token)).send({ text: 'Automation will change many jobs.', durationSeconds: 30 })).status).toBe(201);
    const outsider = await registerUser(app);
    expect((await request(app).get(`/api/debates/${id}`).set(auth(outsider.token))).status).toBe(403);
    const ended = await request(app).post(`/api/debates/${id}/end`).set(auth(a.token));
    expect(ended.status).toBe(200);
    expect(ended.body.aiAvailable).toBe(false);
    expect(ended.body.debate.evaluation).toBeNull();
    expect((await request(app).get('/api/debates').set(auth(a.token))).body.debates).toHaveLength(1);
  });

  test('interview: bank questions, text answer, report without AI scoring', async () => {
    const u = await registerUser(app);
    const q = await request(app).post('/api/interviews/questions').set(auth(u.token)).send({ type: 'hr', difficulty: 'easy', count: 3 });
    expect(q.body.questions).toHaveLength(3);
    expect(q.body.source).toBe('bank');
    const started = await request(app).post('/api/interviews').set(auth(u.token)).send({ type: 'hr', difficulty: 'easy', questions: q.body.questions, questionSource: 'bank' });
    const id = started.body.interview.id;
    const ans = await request(app).post(`/api/interviews/${id}/answer`).set(auth(u.token)).send({ questionIndex: 0, text: 'I am a motivated student.', durationSeconds: 20 });
    expect(ans.status).toBe(201);
    expect(ans.body.aiAvailable).toBe(false);
    expect((await request(app).post(`/api/interviews/${id}/answer`).set(auth(u.token)).send({ questionIndex: 0, text: 'again' })).status).toBe(409);
    const fin = await request(app).post(`/api/interviews/${id}/finish`).set(auth(u.token));
    expect(fin.body.interview.report.overallScore).toBeNull();
    expect(fin.body.interview.report.aiAvailable).toBe(false);
    const other = await registerUser(app);
    expect((await request(app).get(`/api/interviews/${id}`).set(auth(other.token))).status).toBe(404);
  });
});
