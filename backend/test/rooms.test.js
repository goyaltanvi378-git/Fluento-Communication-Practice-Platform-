import http from 'http';
import { io as ioClient } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { auth, boot, registerUser, request, shutdown } from './helpers.js';

let app;
beforeAll(async () => { ({ app } = await boot()); });
afterAll(shutdown);

const makeRoom = (token, extra = {}) => request(app).post('/api/rooms').set(auth(token)).send({ name: 'English Club', topic: 'Talk about your day', type: 'public', maxParticipants: 3, ...extra });

describe('Group rooms (REST)', () => {
  test('creates public and private rooms and lists them correctly', async () => {
    const host = await registerUser(app);
    const other = await registerUser(app);
    const pub = await makeRoom(host.token);
    const priv = await makeRoom(host.token, { name: 'Secret Club', type: 'private' });
    expect(pub.status).toBe(201);
    expect(pub.body.room.code).toMatch(/^[A-Z0-9]{6}$/);
    expect(pub.body.room.isHost).toBe(true);
    const list = await request(app).get('/api/rooms').set(auth(other.token));
    const codes = list.body.rooms.map((r) => r.code);
    expect(codes).toContain(pub.body.room.code);
    expect(codes).not.toContain(priv.body.room.code);
  });

  test('joins by code (case-insensitive), enforces capacity and private visibility', async () => {
    const host = await registerUser(app);
    const u2 = await registerUser(app);
    const u3 = await registerUser(app);
    const u4 = await registerUser(app);
    const room = (await makeRoom(host.token, { type: 'private', maxParticipants: 2 })).body.room;
    expect((await request(app).get(`/api/rooms/${room.code}`).set(auth(u2.token))).status).toBe(403);
    const joined = await request(app).post('/api/rooms/join').set(auth(u2.token)).send({ code: room.code.toLowerCase() });
    expect(joined.status).toBe(200);
    expect(joined.body.room.participants).toHaveLength(2);
    expect((await request(app).post('/api/rooms/join').set(auth(u3.token)).send({ code: room.code })).status).toBe(409);
    expect((await request(app).post('/api/rooms/join').set(auth(u4.token)).send({ code: 'ZZZZZZ' })).status).toBe(404);
  });

  test('only the host can end a session; ended rooms cannot be joined', async () => {
    const host = await registerUser(app);
    const guest = await registerUser(app);
    const room = (await makeRoom(host.token)).body.room;
    await request(app).post('/api/rooms/join').set(auth(guest.token)).send({ code: room.code });
    expect((await request(app).post(`/api/rooms/${room.code}/end`).set(auth(guest.token))).status).toBe(403);
    expect((await request(app).post(`/api/rooms/${room.code}/end`).set(auth(host.token))).status).toBe(200);
    const late = await registerUser(app);
    expect((await request(app).post('/api/rooms/join').set(auth(late.token)).send({ code: room.code })).status).toBe(410);
  });

  test('invites only friends and notifies them; leaving transfers host', async () => {
    const host = await registerUser(app);
    const friend = await registerUser(app);
    const stranger = await registerUser(app);
    const room = (await makeRoom(host.token)).body.room;
    const notFriend = await request(app).post(`/api/rooms/${room.code}/invite`).set(auth(host.token)).send({ friendIds: [stranger.user.id] });
    expect(notFriend.status).toBe(400);
    await request(app).post('/api/friends/request').set(auth(host.token)).send({ userId: friend.user.id });
    const reqs = await request(app).get('/api/friends/requests').set(auth(friend.token));
    await request(app).post(`/api/friends/requests/${reqs.body.incoming[0].id}/accept`).set(auth(friend.token));
    const ok = await request(app).post(`/api/rooms/${room.code}/invite`).set(auth(host.token)).send({ friendIds: [friend.user.id] });
    expect(ok.status).toBe(200);
    const n = await request(app).get('/api/notifications').set(auth(friend.token));
    expect(n.body.notifications.some((x) => x.type === 'room_invite')).toBe(true);
    await request(app).post('/api/rooms/join').set(auth(friend.token)).send({ code: room.code });
    await request(app).post(`/api/rooms/${room.code}/leave`).set(auth(host.token));
    const after = await request(app).get(`/api/rooms/${room.code}`).set(auth(friend.token));
    expect(after.body.room.host.id).toBe(friend.user.id);
  });

  test('exposes ICE server configuration', async () => {
    const u = await registerUser(app);
    const res = await request(app).get('/api/rooms/ice-config').set(auth(u.token));
    expect(res.body.iceServers[0].urls.length).toBeGreaterThan(0);
    expect(res.body.turnConfigured).toBe(false);
  });
});

describe('Group rooms (Socket.IO + WebRTC signalling)', () => {
  let server; let port;
  beforeAll(async () => {
    const { initSockets } = await import('../src/sockets/index.js');
    server = http.createServer(app);
    initSockets(server);
    await new Promise((r) => server.listen(0, r));
    port = server.address().port;
  });
  afterAll(async () => { const { getIO } = await import('../src/utils/io.js'); getIO()?.close(); await new Promise((r) => server.close(r)); });

  const connect = (token) => new Promise((resolve, reject) => {
    const s = ioClient(`http://localhost:${port}`, { auth: { token }, transports: ['websocket'], reconnection: false });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
  const emitAck = (s, ev, payload) => new Promise((r) => s.emit(ev, payload, r));
  const once = (s, ev) => new Promise((r) => s.once(ev, r));

  test('rejects unauthenticated sockets', async () => {
    await expect(connect('bad-token')).rejects.toBeTruthy();
  });

  test('two users join, see each other, relay offer/answer/ICE, and host controls turns', async () => {
    const host = await registerUser(app);
    const guest = await registerUser(app);
    const room = (await makeRoom(host.token)).body.room;
    await request(app).post('/api/rooms/join').set(auth(guest.token)).send({ code: room.code });
    const s1 = await connect(host.token);
    const s2 = await connect(guest.token);

    const a1 = await emitAck(s1, 'room:join', { code: room.code });
    expect(a1.ok).toBe(true);
    expect(a1.isHost).toBe(true);
    const joinedEvt = once(s1, 'room:user-joined');
    const a2 = await emitAck(s2, 'room:join', { code: room.code });
    expect(a2.ok).toBe(true);
    expect(a2.peers.map((p) => p.userId)).toContain(host.user.id);
    expect((await joinedEvt).userId).toBe(guest.user.id);

    const offerP = once(s1, 'webrtc:offer');
    s2.emit('webrtc:offer', { to: host.user.id, sdp: { type: 'offer', sdp: 'fake-sdp' } });
    const offer = await offerP;
    expect(offer.from).toBe(guest.user.id);
    expect(offer.sdp.sdp).toBe('fake-sdp');
    const ansP = once(s2, 'webrtc:answer');
    s1.emit('webrtc:answer', { to: guest.user.id, sdp: { type: 'answer', sdp: 'fake-answer' } });
    expect((await ansP).from).toBe(host.user.id);
    const iceP = once(s1, 'webrtc:ice');
    s2.emit('webrtc:ice', { to: host.user.id, candidate: { candidate: 'x' } });
    expect((await iceP).candidate.candidate).toBe('x');

    const muteP = once(s1, 'room:peer-muted');
    s2.emit('room:mute', { muted: true });
    expect(await muteP).toEqual({ userId: guest.user.id, muted: true });

    expect((await emitAck(s2, 'room:next-turn', {})).ok).toBe(false); // guest is not host
    const turnP = once(s2, 'room:turn');
    expect((await emitAck(s1, 'room:next-turn', { userId: guest.user.id })).ok).toBe(true);
    expect((await turnP).speakerId).toBe(guest.user.id);

    const leftP = once(s1, 'room:user-left');
    s2.disconnect();
    expect((await leftP).userId).toBe(guest.user.id);
    s1.disconnect();
  });

  test('a user who has not joined the room via REST cannot connect to it', async () => {
    const host = await registerUser(app);
    const intruder = await registerUser(app);
    const room = (await makeRoom(host.token)).body.room;
    const s = await connect(intruder.token);
    const res = await emitAck(s, 'room:join', { code: room.code });
    expect(res.ok).toBe(false);
    expect(res.error.code).toBe('JOIN_FIRST');
    s.disconnect();
  });
});
