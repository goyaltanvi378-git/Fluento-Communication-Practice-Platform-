import GroupRoom from '../models/GroupRoom.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { makeRoomCode, publicUser } from '../utils/helpers.js';
import { env } from '../config/env.js';
import { emitToRoom } from '../utils/io.js';
import { notify } from '../services/notificationService.js';
import { finalizeRoom } from '../services/roomService.js';
import { getState, publicState } from '../sockets/roomState.js';

const idOf = (v) => String(v?._id || v);

const shape = (room, me) => ({
  id: String(room._id),
  code: room.code,
  name: room.name,
  topic: room.topic,
  type: room.type,
  status: room.status,
  maxParticipants: room.maxParticipants,
  host: room.host?._id ? publicUser(room.host) : { id: String(room.host) },
  participants: room.participants.map((p) => (p.user?._id ? publicUser(p.user) : { id: String(p.user) })),
  isHost: idOf(room.host) === String(me._id),
  isMember: room.participants.some((p) => idOf(p.user) === String(me._id)),
  createdAt: room.createdAt,
});

const populate = (q) => q.populate('host', 'name username profileImage level xp streak').populate('participants.user', 'name username profileImage level xp streak');

async function findByCode(code) {
  const room = await populate(GroupRoom.findOne({ code: code.toUpperCase() }));
  if (!room) throw ApiError.notFound('Room not found. Check the code and try again.', 'ROOM_NOT_FOUND');
  return room;
}

export const create = asyncHandler(async (req, res) => {
  let code;
  for (let i = 0; i < 8; i += 1) {
    code = makeRoomCode();
    // eslint-disable-next-line no-await-in-loop
    if (!(await GroupRoom.exists({ code }))) break;
  }
  const room = await GroupRoom.create({ ...req.body, code, host: req.user._id, participants: [{ user: req.user._id }] });
  res.status(201).json({ success: true, room: shape(await populate(GroupRoom.findById(room._id)), req.user) });
});

export const list = asyncHandler(async (req, res) => {
  const rooms = await populate(GroupRoom.find({
    status: { $ne: 'ended' },
    $or: [{ type: 'public' }, { 'participants.user': req.user._id }, { invited: req.user._id }],
  }).sort({ createdAt: -1 }).limit(40));
  res.json({ success: true, rooms: rooms.map((r) => shape(r, req.user)), invitedCodes: rooms.filter((r) => r.invited.some((i) => String(i) === String(req.user._id))).map((r) => r.code) });
});

export const iceConfig = asyncHandler(async (_req, res) => {
  const iceServers = [{ urls: env.webrtc.stunUrls }];
  if (env.webrtc.turnUrl) iceServers.push({ urls: env.webrtc.turnUrl.split(',').map((s) => s.trim()), username: env.webrtc.turnUsername, credential: env.webrtc.turnCredential });
  res.json({ success: true, iceServers, turnConfigured: Boolean(env.webrtc.turnUrl) });
});

export const get = asyncHandler(async (req, res) => {
  const room = await findByCode(req.params.code);
  const member = room.participants.some((p) => idOf(p.user) === String(req.user._id));
  if (room.type === 'private' && !member && !room.invited.some((i) => String(i) === String(req.user._id))) throw ApiError.forbidden('This is a private room. Join with the room code.', 'PRIVATE_ROOM');
  const state = getState(room._id);
  res.json({ success: true, room: shape(room, req.user), live: state ? publicState(state) : null });
});

export const join = asyncHandler(async (req, res) => {
  const room = await findByCode(req.body.code);
  if (room.status === 'ended') throw new ApiError(410, 'This room has ended', 'ROOM_ENDED');
  const already = room.participants.some((p) => idOf(p.user) === String(req.user._id));
  if (!already) {
    if (room.participants.length >= room.maxParticipants) throw ApiError.conflict('This room is full', 'ROOM_FULL');
    room.participants.push({ user: req.user._id });
    room.invited.pull(req.user._id);
    await room.save();
    await notify(room.host._id, { type: 'room_event', title: 'Someone joined your room', message: `${req.user.name} joined "${room.name}"`, data: { code: room.code } });
    emitToRoom(`room:${room._id}`, 'room:members-changed', { code: room.code });
  }
  res.json({ success: true, room: shape(await populate(GroupRoom.findById(room._id)), req.user) });
});

export const invite = asyncHandler(async (req, res) => {
  const room = await findByCode(req.params.code);
  if (!room.participants.some((p) => idOf(p.user) === String(req.user._id))) throw ApiError.forbidden('Only room members can invite friends', 'NOT_MEMBER');
  if (room.status === 'ended') throw new ApiError(410, 'This room has ended', 'ROOM_ENDED');
  const myFriends = new Set(req.user.friends.map(String));
  const ids = req.body.friendIds.filter((id) => myFriends.has(id));
  if (!ids.length) throw ApiError.badRequest('You can only invite people from your friends list', 'NOT_FRIENDS');
  const friends = await User.find({ _id: { $in: ids } }).select('_id');
  for (const f of friends) {
    if (!room.invited.some((i) => String(i) === String(f._id))) room.invited.push(f._id);
    // eslint-disable-next-line no-await-in-loop
    await notify(f._id, { type: 'room_invite', title: 'Room invitation', message: `${req.user.name} invited you to "${room.name}"`, data: { code: room.code, name: room.name } });
  }
  await room.save();
  res.json({ success: true, invited: friends.length, message: `Invitation sent to ${friends.length} friend${friends.length === 1 ? '' : 's'}` });
});

export const leave = asyncHandler(async (req, res) => {
  const room = await GroupRoom.findOne({ code: req.params.code.toUpperCase() });
  if (!room) throw ApiError.notFound('Room not found', 'ROOM_NOT_FOUND');
  room.participants = room.participants.filter((p) => String(p.user) !== String(req.user._id));
  if (!room.participants.length) { room.status = 'ended'; room.endedAt = new Date(); }
  else if (String(room.host) === String(req.user._id)) room.host = room.participants[0].user;
  await room.save();
  emitToRoom(`room:${room._id}`, 'room:members-changed', { code: room.code, hostId: String(room.host) });
  res.json({ success: true, message: 'You left the room' });
});

export const end = asyncHandler(async (req, res) => {
  const room = await GroupRoom.findOne({ code: req.params.code.toUpperCase() });
  if (!room) throw ApiError.notFound('Room not found', 'ROOM_NOT_FOUND');
  if (String(room.host) !== String(req.user._id)) throw ApiError.forbidden('Only the host can end the session', 'NOT_HOST');
  const summary = await finalizeRoom(room);
  res.json({ success: true, summary });
});
