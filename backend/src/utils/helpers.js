import crypto from 'crypto';

export const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeRoomCode = (len = 6) => {
  let out = '';
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i += 1) out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  return out;
};

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const daysBetween = (a, b) => Math.round((startOfDay(a) - startOfDay(b)) / 86400000);
export const startOfWeek = (d = new Date()) => { const x = startOfDay(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return x; };

export const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  username: u.username,
  profileImage: u.profileImage || null,
  level: u.level,
  xp: u.xp,
  streak: u.streak,
});
