import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { auth, boot, registerUser, request, shutdown } from './helpers.js';

let app;
beforeAll(async () => { ({ app } = await boot()); });
afterAll(shutdown);

describe('Authentication', () => {
  test('registers a user, hashes the password and never returns secrets', async () => {
    const { user, body } = await registerUser(app);
    expect(user.email).toBe(body.email.toLowerCase());
    expect(user.passwordHash).toBeUndefined();
    expect(user.xp).toBe(0);
    const User = (await import('../src/models/User.js')).default;
    const stored = await User.findOne({ email: body.email.toLowerCase() }).select('+passwordHash');
    expect(stored.passwordHash).toBeTruthy();
    expect(stored.passwordHash).not.toBe(body.password);
  });

  test('rejects duplicate email and weak passwords', async () => {
    const { body } = await registerUser(app);
    const dup = await request(app).post('/api/auth/register').send(body);
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/api/auth/register').send({ name: 'Weak One', email: 'weak@example.com', password: 'short' });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('logs in with valid credentials and rejects invalid ones', async () => {
    const { body } = await registerUser(app);
    const ok = await request(app).post('/api/auth/login').send({ email: body.email, password: body.password });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    const bad = await request(app).post('/api/auth/login').send({ email: body.email, password: 'WrongPass123' });
    expect(bad.status).toBe(401);
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'Passw0rd123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(bad.body.error.message);
  });

  test('protects routes and accepts a valid token', async () => {
    const none = await request(app).get('/api/auth/me');
    expect(none.status).toBe(401);
    const garbage = await request(app).get('/api/auth/me').set(auth('not-a-token'));
    expect(garbage.status).toBe(401);
    const { token } = await registerUser(app);
    const me = await request(app).get('/api/auth/me').set(auth(token));
    expect(me.status).toBe(200);
  });

  test('logout invalidates the old token', async () => {
    const { token } = await registerUser(app);
    expect((await request(app).post('/api/auth/logout').set(auth(token))).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(401);
  });

  test('forgot/reset password flow with expiring single-use token', async () => {
    const { body } = await registerUser(app);
    const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(unknown.status).toBe(200);
    const User = (await import('../src/models/User.js')).default;
    const { sha256 } = await import('../src/utils/helpers.js');
    const known = await request(app).post('/api/auth/forgot-password').send({ email: body.email });
    expect(known.status).toBe(200);
    // tests cannot read the e-mailed token, so plant a known one the same way the controller stores it
    const raw = 'a'.repeat(48);
    await User.updateOne({ email: body.email.toLowerCase() }, { resetTokenHash: sha256(raw), resetTokenExpires: new Date(Date.now() + 60000) });
    const reset = await request(app).post('/api/auth/reset-password').send({ token: raw, password: 'NewPassw0rd9' });
    expect(reset.status).toBe(200);
    expect((await request(app).post('/api/auth/reset-password').send({ token: raw, password: 'Another1234' })).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ email: body.email, password: 'NewPassw0rd9' })).status).toBe(200);
    await User.updateOne({ email: body.email.toLowerCase() }, { resetTokenHash: sha256('b'.repeat(48)), resetTokenExpires: new Date(Date.now() - 1000) });
    expect((await request(app).post('/api/auth/reset-password').send({ token: 'b'.repeat(48), password: 'Another1234' })).status).toBe(400);
  });

  test('email verification and change password', async () => {
    const { token, body } = await registerUser(app);
    const User = (await import('../src/models/User.js')).default;
    const { sha256 } = await import('../src/utils/helpers.js');
    await User.updateOne({ email: body.email.toLowerCase() }, { verifyTokenHash: sha256('c'.repeat(48)), verifyTokenExpires: new Date(Date.now() + 60000) });
    expect((await request(app).post('/api/auth/verify-email').send({ token: 'c'.repeat(48) })).status).toBe(200);
    expect((await User.findOne({ email: body.email.toLowerCase() })).emailVerified).toBe(true);
    const wrong = await request(app).patch('/api/auth/password').set(auth(token)).send({ currentPassword: 'nope12345', newPassword: 'BrandNew123' });
    expect(wrong.status).toBe(400);
    const good = await request(app).patch('/api/auth/password').set(auth(token)).send({ currentPassword: body.password, newPassword: 'BrandNew123' });
    expect(good.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(401); // old token revoked
    expect((await request(app).get('/api/auth/me').set(auth(good.body.token))).status).toBe(200);
  });

  test('profile update validates and prevents duplicate usernames', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    const dup = await request(app).patch('/api/users/me').set(auth(b.token)).send({ username: a.user.username });
    expect(dup.status).toBe(409);
    const ok = await request(app).patch('/api/users/me').set(auth(b.token)).send({ bio: 'Hello there', level: 'Advanced' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.level).toBe('Advanced');
    const bad = await request(app).patch('/api/users/me').set(auth(b.token)).send({ role: 'admin' });
    expect(bad.status).toBe(400); // strict schema: cannot escalate role
  });

  test('rejects NoSQL operator injection in login', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: 'x' });
    expect(res.status).toBe(400);
  });
});
