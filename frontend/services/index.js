import api from './api';

const AI_TIMEOUT = 120000;
const d = (p) => p.then((r) => r.data);

export const authApi = {
  register: (body) => d(api.post('/auth/register', body)),
  login: (body) => d(api.post('/auth/login', body)),
  logout: () => d(api.post('/auth/logout')),
  me: () => d(api.get('/auth/me')),
  forgot: (email) => d(api.post('/auth/forgot-password', { email })),
  reset: (token, password) => d(api.post('/auth/reset-password', { token, password })),
  verify: (token) => d(api.post('/auth/verify-email', { token })),
  resend: () => d(api.post('/auth/resend-verification')),
  changePassword: (body) => d(api.patch('/auth/password', body)),
  google: (idToken) => d(api.post('/auth/google', { idToken })),
};

export const userApi = {
  update: (body) => d(api.patch('/users/me', body)),
  settings: (body) => d(api.patch('/users/me/settings', body)),
  avatar: (file) => { const f = new FormData(); f.append('image', file); return d(api.post('/users/me/avatar', f)); },
  removeAvatar: () => d(api.delete('/users/me/avatar')),
};

export const topicApi = {
  random: (params) => d(api.get('/topics/random', { params })),
  list: (params) => d(api.get('/topics', { params })),
};

export const practiceApi = {
  upload: ({ blob, topic, category, durationSeconds }) => {
    const f = new FormData();
    f.append('topic', topic);
    f.append('category', category || 'General');
    f.append('durationSeconds', String(Math.max(1, Math.round(durationSeconds))));
    const ext = (blob.type || '').includes('mp4') ? 'm4a' : (blob.type || '').includes('wav') ? 'wav' : (blob.type || '').includes('ogg') ? 'ogg' : 'webm';
    f.append('audio', blob, `speech.${ext}`);
    return d(api.post('/practice/upload', f, { timeout: 90000 }));
  },
  analyze: (sessionId) => d(api.post('/practice/analyze', { sessionId }, { timeout: AI_TIMEOUT })),
  history: (params) => d(api.get('/practice/history', { params })),
  get: (id) => d(api.get(`/practice/${id}`)),
  latestAnalysis: () => d(api.get('/practice/latest-analysis')),
  remove: (id) => d(api.delete(`/practice/${id}`)),
  audioUrl: async (id) => {
    const res = await api.get(`/practice/${id}/audio`, { responseType: 'blob' });
    return URL.createObjectURL(res.data);
  },
};

export const dashboardApi = {
  summary: () => d(api.get('/dashboard')),
  progress: () => d(api.get('/dashboard/progress')),
};

export const roomApi = {
  list: () => d(api.get('/rooms')),
  create: (body) => d(api.post('/rooms', body)),
  join: (code) => d(api.post('/rooms/join', { code })),
  get: (code) => d(api.get(`/rooms/${code}`)),
  invite: (code, friendIds) => d(api.post(`/rooms/${code}/invite`, { friendIds })),
  leave: (code) => d(api.post(`/rooms/${code}/leave`)),
  end: (code) => d(api.post(`/rooms/${code}/end`)),
  iceConfig: () => d(api.get('/rooms/ice-config')),
};

export const debateApi = {
  randomTopic: (category) => topicApi.random({ kind: 'debate', category }),
  history: () => d(api.get('/debates')),
  open: () => d(api.get('/debates/open')),
  create: (body) => d(api.post('/debates', body)),
  get: (id) => d(api.get(`/debates/${id}`)),
  join: (id, side) => d(api.post(`/debates/${id}/join`, side ? { side } : {})),
  invite: (id, friendIds) => d(api.post(`/debates/${id}/invite`, { friendIds })),
  start: (id) => d(api.post(`/debates/${id}/start`)),
  argue: (id, body) => d(api.post(`/debates/${id}/arguments`, body)),
  end: (id) => d(api.post(`/debates/${id}/end`, {}, { timeout: AI_TIMEOUT })),
};

export const interviewApi = {
  questions: (body) => d(api.post('/interviews/questions', body, { timeout: AI_TIMEOUT })),
  start: (body) => d(api.post('/interviews', body)),
  answer: ({ id, questionIndex, text, durationSeconds, blob }) => {
    const f = new FormData();
    f.append('questionIndex', String(questionIndex));
    f.append('durationSeconds', String(Math.round(durationSeconds || 0)));
    if (text) f.append('text', text);
    if (blob) f.append('audio', blob, `answer.${(blob.type || '').includes('mp4') ? 'm4a' : 'webm'}`);
    return d(api.post(`/interviews/${id}/answer`, f, { timeout: AI_TIMEOUT }));
  },
  finish: (id) => d(api.post(`/interviews/${id}/finish`)),
  history: () => d(api.get('/interviews')),
};

export const friendApi = {
  list: () => d(api.get('/friends')),
  requests: () => d(api.get('/friends/requests')),
  search: (q) => d(api.get('/friends/search', { params: { q } })),
  request: (body) => d(api.post('/friends/request', body)),
  accept: (id) => d(api.post(`/friends/requests/${id}/accept`)),
  reject: (id) => d(api.post(`/friends/requests/${id}/reject`)),
  cancel: (id) => d(api.delete(`/friends/requests/${id}`)),
  remove: (userId) => d(api.delete(`/friends/${userId}`)),
  inviteLink: () => d(api.get('/friends/invite-link')),
};

export const leaderboardApi = { get: (scope) => d(api.get('/leaderboard', { params: { scope } })) };

export const notificationApi = {
  list: () => d(api.get('/notifications')),
  read: (id) => d(api.patch(`/notifications/${id}/read`)),
  readAll: () => d(api.post('/notifications/read-all')),
};
