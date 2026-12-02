import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services';
import { tokenStore } from '../services/api';
import { disconnectSocket } from '../services/socket';

const AuthContext = createContext(null);

/** Real authentication against the Fluento backend (JWT stored in localStorage). */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const refreshUser = useCallback(async () => {
    try {
      const { user: u } = await authApi.me();
      setUser(u);
      return u;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!tokenStore.get()) { setLoading(false); return; }
      try {
        const { user: u } = await authApi.me();
        if (alive) setUser(u);
      } catch (err) {
        // only drop the session if the server said the token is bad; keep it if the server is merely offline
        if (err.apiStatus === 401) tokenStore.clear();
      } finally {
        if (alive) setLoading(false);
      }
    })();
    const onUnauthorized = () => { setUser(null); disconnectSocket(); };
    window.addEventListener('fluento:unauthorized', onUnauthorized);
    return () => { alive = false; window.removeEventListener('fluento:unauthorized', onUnauthorized); };
  }, []);

  const applySession = useCallback((data) => {
    tokenStore.set(data.token);
    setUser(data.user);
    return data;
  }, []);

  const login = useCallback(async (email, password) => applySession(await authApi.login({ email, password })), [applySession]);
  const signup = useCallback(async (body) => applySession(await authApi.register(body)), [applySession]);
  const googleLogin = useCallback(async (idToken) => applySession(await authApi.google(idToken)), [applySession]);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch { /* token may already be invalid */ }
    tokenStore.clear();
    disconnectSocket();
    setUser(null);
  }, []);

  const updateUser = useCallback((patch) => setUser((u) => (u ? { ...u, ...patch } : u)), []);
  const replaceUser = useCallback((u) => setUser(u), []);

  const value = useMemo(
    () => ({ user, loading, isAuthenticated: Boolean(user), login, signup, googleLogin, logout, updateUser, replaceUser, refreshUser, applySession }),
    [user, loading, login, signup, googleLogin, logout, updateUser, replaceUser, refreshUser, applySession]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
