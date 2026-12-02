import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
export const SERVER_URL = (import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api$/, '')).replace(/\/$/, '');

const TOKEN_KEY = 'fluento:token';
export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* ignore */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

/** Central Axios client. The JWT is attached automatically; secrets never live in the frontend. */
const api = axios.create({ baseURL: API_URL, timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const data = err.response?.data;
    err.apiCode = data?.error?.code || (err.code === 'ECONNABORTED' ? 'TIMEOUT' : err.response ? 'ERROR' : 'NETWORK');
    err.apiMessage = data?.error?.message
      || (err.code === 'ECONNABORTED' ? 'The request took too long. Please try again.'
        : err.response ? 'Something went wrong. Please try again.'
          : 'Cannot reach the Fluento server. Make sure the backend is running.');
    err.apiStatus = err.response?.status;
    const authFailure = err.response?.status === 401 && ['TOKEN_EXPIRED', 'INVALID_TOKEN', 'TOKEN_REVOKED', 'UNAUTHORIZED'].includes(err.apiCode);
    if (authFailure && tokenStore.get()) {
      tokenStore.clear();
      window.dispatchEvent(new Event('fluento:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') => err?.apiMessage || err?.message || fallback;
export const assetUrl = (u) => (!u ? null : /^https?:/i.test(u) ? u : `${SERVER_URL}${u}`);

export default api;
