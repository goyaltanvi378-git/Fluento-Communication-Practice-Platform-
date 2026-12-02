import User from '../models/User.js';
import { emitToRoom } from '../utils/io.js';
import { awardActivity } from './xpService.js';
import { closeTurn, dropState, getState, speakingSeconds } from '../sockets/roomState.js';

/** Ends a room: marks it ended, rewards participants who actually joined live, tells everyone. */
export async function finalizeRoom(room) {
  if (room.status === 'ended') return { alreadyEnded: true };
  const state = getState(room._id);
  let durationSeconds = 0;
  let times = {};
  let attendees = [];
  if (state) {
    closeTurn(state);
    times = speakingSeconds(state);
    attendees = [...state.peers.keys()];
    if (state.startedAt) durationSeconds = Math.round((Date.now() - state.startedAt) / 1000);
  }
  room.status = 'ended';
  room.endedAt = new Date();
  await room.save();

  const minutes = Math.round((durationSeconds / 60) * 10) / 10;
  if (durationSeconds >= 60 && attendees.length) {
    const users = await User.find({ _id: { $in: attendees } });
    await Promise.all(users.map((u) => awardActivity(u, { reason: 'room', xp: 20 + Math.min(40, Math.round(minutes * 2)), minutes: Math.min(minutes, (times[String(u._id)] || 0) / 60 + 0.5) })));
  }
  const summary = { code: room.code, durationSeconds, speakingSeconds: times, rewarded: durationSeconds >= 60 };
  emitToRoom(`room:${room._id}`, 'room:ended', summary);
  dropState(room._id);
  return summary;
}
