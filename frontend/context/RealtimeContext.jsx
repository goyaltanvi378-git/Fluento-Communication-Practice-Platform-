import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { notificationApi } from '../services';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const RealtimeContext = createContext(null);

/** Keeps the Socket.IO connection alive while logged in and manages real-time notifications. */
export function RealtimeProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const uid = user?.id;

  const load = useCallback(async () => {
    try {
      const data = await notificationApi.list();
      setNotifications(data.notifications);
      setUnread(data.unread);
    } catch { /* offline - ignore */ }
  }, []);

  useEffect(() => {
    if (!uid) { disconnectSocket(); setNotifications([]); setUnread(0); setConnected(false); return undefined; }
    const s = connectSocket();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onNotification = (n) => {
      setNotifications((list) => [n, ...list].slice(0, 30));
      setUnread((c) => c + 1);
      toast.info(n.title);
    };
    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('notification', onNotification);
    if (s.connected) setConnected(true);
    load();
    return () => { s.off('connect', onConnect); s.off('disconnect', onDisconnect); s.off('notification', onNotification); };
  }, [uid, load, toast]);

  const markRead = useCallback(async (id) => {
    setNotifications((l) => l.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnread((c) => Math.max(0, c - 1));
    try { await notificationApi.read(id); } catch { /* ignore */ }
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((l) => l.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try { await notificationApi.readAll(); } catch { /* ignore */ }
  }, []);

  const value = useMemo(() => ({ notifications, unread, connected, markRead, markAllRead, reload: load, getSocket }), [notifications, unread, connected, markRead, markAllRead, load]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export const useRealtime = () => useContext(RealtimeContext);
