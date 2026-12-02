import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitToUser } from '../utils/io.js';

const SETTING_FOR_TYPE = { friend_request: 'friends', friend_accepted: 'friends', room_invite: 'rooms', room_event: 'rooms' };

/** Creates a notification (respecting the user's notification settings) and pushes it over Socket.IO. */
export async function notify(userId, { type, title, message = '', data = {} }) {
  const key = SETTING_FOR_TYPE[type];
  if (key) {
    const u = await User.findById(userId).select('settings.notifications').lean();
    if (u && u.settings?.notifications && u.settings.notifications[key] === false) return null;
  }
  const doc = await Notification.create({ user: userId, type, title, message, data });
  emitToUser(String(userId), 'notification', { id: String(doc._id), type, title, message, data, read: false, createdAt: doc.createdAt });
  return doc;
}
