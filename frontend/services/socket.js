import { io } from 'socket.io-client';
import { SERVER_URL, tokenStore } from './api';

let socket = null;

/** One shared, authenticated Socket.IO connection (rooms, debates, notifications). */
export function getSocket() {
  if (!socket) {
    socket = io(SERVER_URL, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      auth: (cb) => cb({ token: tokenStore.get() }),
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected && !s.active) s.connect();
  else if (!s.connected) s.connect();
  return s;
}

export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket.removeAllListeners(); socket = null; }
}

/** Emit with an acknowledgement and a timeout so the UI never hangs. */
export const emitAck = (event, payload, timeoutMs = 8000) =>
  new Promise((resolve, reject) => {
    const s = getSocket();
    if (!s.connected) { reject(new Error('Not connected to the server')); return; }
    const timer = setTimeout(() => reject(new Error('The server did not respond in time')), timeoutMs);
    s.emit(event, payload, (res) => {
      clearTimeout(timer);
      if (res && res.ok === false) reject(new Error(res.error?.message || 'Request failed'));
      else resolve(res);
    });
  });
