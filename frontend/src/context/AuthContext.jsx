import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import * as authApi from '../api/authApi.js';
import { getToken, setRole } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Set the user AND persist their role, so demo-data mode can scope the
  // in-memory engine to the matching persona on every subsequent call.
  const applyUser = useCallback((u) => {
    setUser(u || null);
    setRole(u?.role || null);
  }, []);

  // Restore session from an existing token on first load.
  useEffect(() => {
    let cancelled = false;
    if (!getToken()) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then((data) => {
        if (!cancelled) applyUser(data?.user || null);
      })
      .catch(() => {
        if (!cancelled) {
          authApi.logout();
          applyUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyUser]);

  const login = useCallback(async (email, password) => {
    const data = await authApi.login(email, password);
    applyUser(data?.user || null);
    return data;
  }, [applyUser]);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    applyUser(data?.user || null);
    return data;
  }, [applyUser]);

  const logout = useCallback(() => {
    authApi.logout();
    applyUser(null);
  }, [applyUser]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

export default AuthContext;
